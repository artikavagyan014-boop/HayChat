import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { FileText, Loader2, MessageCircle, Plus, Shield, Sparkles, UserPlus, Users } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthLanding } from './components/AuthLanding';
import { Avatar } from './components/Avatar';
import { ChatView, type ChatSelection } from './components/ChatView';
import { CompleteProfileModal } from './components/CompleteProfileModal';
import { CreateGroupModal } from './components/CreateGroupModal';
import { FounderBadge } from './components/FounderBadge';
import { FriendsView } from './components/FriendsView';
import { GroupPostsView } from './components/GroupPostsView';
import { GroupsView } from './components/GroupsView';
import { HayChatLogo } from './components/HayChatLogo';
import { Header } from './components/Header';
import { Lightbox } from './components/Lightbox';
import { NewDirectChatModal } from './components/NewDirectChatModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PostCard } from './components/PostCard';
import { PostComposer } from './components/PostComposer';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SafeImage } from './components/SafeImage';
import { formatRelativeTime, GROUP_CATEGORY_LABELS, GROUP_TYPE_LABELS } from './lib/constants';
import {
  cleanupStarterSamples,
  completeMemberFullName,
  ensureUserProfile,
  fetchAllMembers,
  fetchGroupById,
  fetchUserLikeStatus,
  fetchUserProfileById,
  joinGroup,
  openOrCreateDirectChat,
  removeUserGroupRef,
  sendFriendRequest,
  sortDirectChatsByActivity,
  sortGroupsByActivity,
} from './lib/dataService';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './lib/firebase';
import type {
  AppTab,
  DirectChat,
  FriendRequest,
  Group,
  GroupType,
  Post,
  PostCategory,
  UserFriend,
  UserGroupRef,
  UserProfile,
  UserRole,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [pendingAuth, setPendingAuth] = useState<{
    fbUser: FirebaseUser;
    existingProfile: UserProfile | null;
  } | null>(null);
  const [founderUids, setFounderUids] = useState<Set<string>>(new Set());
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('feed');
  const [feedFilter, setFeedFilter] = useState<'all' | PostCategory>('all');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());

  const [publicGroups, setPublicGroups] = useState<Group[]>([]);
  const [joinedRefs, setJoinedRefs] = useState<UserGroupRef[]>([]);
  const [privateJoinedGroups, setPrivateJoinedGroups] = useState<Group[]>([]);
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);

  const [friends, setFriends] = useState<UserFriend[]>([]);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<FriendRequest[]>([]);
  const [outgoingFriendRequests, setOutgoingFriendRequests] = useState<FriendRequest[]>([]);

  const [activePostGroupId, setActivePostGroupId] = useState<string | null>(null);
  const [createGroupDefaultType, setCreateGroupDefaultType] = useState<GroupType>('posts');

  const [chatTab, setChatTab] = useState<'direct' | 'groups'>('groups');
  const [chatSelection, setChatSelection] = useState<ChatSelection>(null);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showNewDirectModal, setShowNewDirectModal] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; caption: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const cleanedStarterForUidRef = useRef<string | null>(null);
  const prunedRefsRef = useRef<Set<string>>(new Set());
  const uid = currentUser?.uid ?? null;

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setPendingAuth(null);
        setFounderUids(new Set());
        setPosts([]);
        setPublicGroups([]);
        setJoinedRefs([]);
        setPrivateJoinedGroups([]);
        setDirectChats([]);
        setFriends([]);
        setIncomingFriendRequests([]);
        setOutgoingFriendRequests([]);
        setActivePostGroupId(null);
        setLikedPostIds(new Set());
        setAuthReady(true);
        return;
      }

      try {
        const result = await ensureUserProfile(fbUser);
        if (result.status === 'needs_full_name') {
          setPendingAuth({ fbUser, existingProfile: result.existingProfile });
          setCurrentUser(null);
        } else {
          setPendingAuth(null);
          setCurrentUser(result.profile);
          if (result.profile.role === 'founder') {
            setFounderUids((prev) => new Set(prev).add(result.profile.uid));
          }
        }
        setAuthError(null);
      } catch (err) {
        console.error('Profile sync error:', err);
        setAuthError('Չհաջողվեց բեռնել օգտատիրոջ պրոֆիլը։ Փորձիր կրկին։');
        setCurrentUser(null);
        setPendingAuth(null);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  // Load founder account IDs once so the unique badge renders accurately across posts
  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    fetchAllMembers()
      .then((members) => {
        if (!active) return;
        const ids = new Set<string>();
        for (const m of members) {
          if (m.role === 'founder') ids.add(m.uid);
        }
        setFounderUids(ids);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authReady, uid]);

  // Automatically remove any previously auto-created starter posts/groups once per founder session
  useEffect(() => {
    if (!authReady || !currentUser || currentUser.role !== 'founder') return;
    if (cleanedStarterForUidRef.current === currentUser.uid) return;
    cleanedStarterForUidRef.current = currentUser.uid;
    cleanupStarterSamples(currentUser)
      .then((res) => {
        if (res.deletedPosts > 0 || res.deletedGroups > 0) {
          setCleanupNotice(
            `Ավտոմատ ստեղծած օրինակները մաքրվեցին (${res.deletedPosts} գրառում, ${res.deletedGroups} խումբ)։`,
          );
        }
      })
      .catch(() => {});
  }, [authReady, currentUser]);

  // Keep non-founder users off the admin tab if state ever shifts
  useEffect(() => {
    if (activeTab === 'admin' && currentUser && currentUser.role !== 'founder') {
      setActiveTab('feed');
    }
  }, [activeTab, currentUser]);

  // Real-time feed subscription (bounded, public posts only)
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingPosts(true);
    const q = query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(40));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Post, 'id'>),
        }));
        list.sort((a, b) => {
          const ta = a.createdAt ? a.createdAt.toMillis() : Date.now();
          const tb = b.createdAt ? b.createdAt.toMillis() : Date.now();
          return tb - ta;
        });
        setPosts(list);
        setLoadingPosts(false);
      },
      (err) => {
        setLoadingPosts(false);
        handleFirestoreError(err, OperationType.LIST, 'posts');
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Fetch user's like status for currently loaded posts
  const postIdsKey = useMemo(() => posts.map((p) => p.id).join(','), [posts]);
  useEffect(() => {
    if (!authReady || !uid || !postIdsKey) return;
    const ids = postIdsKey.split(',').filter(Boolean);
    let cancelled = false;
    fetchUserLikeStatus(ids, uid)
      .then((likedSet) => {
        if (!cancelled) setLikedPostIds(likedSet);
      })
      .catch((err) => console.error('Like status fetch error:', err));
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, postIdsKey]);

  // Real-time public groups subscription
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingGroups(true);
    const q = query(collection(db, 'groups'), where('isPrivate', '==', false), limit(40));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Group, 'id'>),
        }));
        setPublicGroups(sortGroupsByActivity(list));
        setLoadingGroups(false);
      },
      (err) => {
        setLoadingGroups(false);
        handleFirestoreError(err, OperationType.LIST, 'groups');
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Real-time user's joined group refs subscription
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(collection(db, 'users', uid, 'groupRefs'), where('userId', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const refs = snapshot.docs.map((d) => d.data() as UserGroupRef);
        setJoinedRefs(refs);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/groupRefs`);
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Real-time direct 1-on-1 conversations subscription (strictly gated by array-contains uid)
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(collection(db, 'directChats'), where('participantIds', 'array-contains', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DirectChat, 'id'>),
        }));
        setDirectChats(sortDirectChatsByActivity(list));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'directChats');
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Real-time friends list subscription
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(collection(db, 'users', uid, 'friends'), where('userId', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as UserFriend);
        list.sort((a, b) => {
          const ta = a.createdAt ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
        setFriends(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/friends`);
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Real-time incoming friend requests subscription
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(collection(db, 'friendRequests'), where('receiverId', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FriendRequest, 'id'>),
        }));
        setIncomingFriendRequests(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'friendRequests');
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Real-time outgoing friend requests subscription
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(collection(db, 'friendRequests'), where('senderId', '==', uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FriendRequest, 'id'>),
        }));
        setOutgoingFriendRequests(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'friendRequests');
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Hydrate private joined groups by ID using single-doc GET (no insecure list query)
  const privateRefIdsKey = useMemo(
    () =>
      joinedRefs
        .filter((r) => r.isPrivate)
        .map((r) => r.groupId)
        .join(','),
    [joinedRefs],
  );

  useEffect(() => {
    if (!authReady || !uid || !privateRefIdsKey) {
      setPrivateJoinedGroups([]);
      return;
    }
    const ids = privateRefIdsKey.split(',').filter(Boolean);
    let cancelled = false;
    Promise.all(ids.map((id) => fetchGroupById(id)))
      .then((results) => {
        if (!cancelled) {
          setPrivateJoinedGroups(results.filter((g): g is Group => g !== null));
        }
      })
      .catch((err) => console.error('Private groups hydration error:', err));
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, privateRefIdsKey]);

  // Safely prune orphaned groupRefs whose backing group was deleted
  useEffect(() => {
    if (!authReady || !uid || loadingGroups || joinedRefs.length === 0) return;
    const publicIdSet = new Set(publicGroups.map((g) => g.id));
    const now = Date.now();
    const candidates = joinedRefs.filter((ref) => {
      if (prunedRefsRef.current.has(ref.groupId)) return false;
      if (publicIdSet.has(ref.groupId)) return false;
      const joinedMs = ref.joinedAt ? ref.joinedAt.toMillis() : now;
      return now - joinedMs > 10_000;
    });
    if (candidates.length === 0) return;

    let cancelled = false;
    candidates.forEach((ref) => {
      prunedRefsRef.current.add(ref.groupId);
      fetchGroupById(ref.groupId)
        .then((group) => {
          if (!cancelled && group === null) {
            return removeUserGroupRef(uid, ref.groupId);
          }
          return undefined;
        })
        .catch(() => {});
    });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, loadingGroups, joinedRefs, publicGroups]);

  const joinedGroups = useMemo(() => {
    const refIdSet = new Set(joinedRefs.map((r) => r.groupId));
    const map = new Map<string, Group>();
    for (const g of publicGroups) {
      if (refIdSet.has(g.id)) map.set(g.id, g);
    }
    for (const g of privateJoinedGroups) {
      map.set(g.id, g);
    }
    return sortGroupsByActivity(Array.from(map.values()));
  }, [publicGroups, privateJoinedGroups, joinedRefs]);

  const joinedIdSet = useMemo(() => new Set(joinedRefs.map((r) => r.groupId)), [joinedRefs]);

  const chatJoinedGroups = useMemo(
    () => joinedGroups.filter((g) => (g.groupType || 'chat') !== 'posts'),
    [joinedGroups],
  );

  const activePostGroup = useMemo(() => {
    if (!activePostGroupId) return null;
    return (
      joinedGroups.find((g) => g.id === activePostGroupId) ||
      publicGroups.find((g) => g.id === activePostGroupId) ||
      null
    );
  }, [activePostGroupId, joinedGroups, publicGroups]);

  const friendIdSet = useMemo(() => new Set(friends.map((f) => f.friendId)), [friends]);
  const pendingIncomingCount = useMemo(
    () => incomingFriendRequests.filter((r) => r.status === 'pending').length,
    [incomingFriendRequests],
  );
  const pendingFriendIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const r of incomingFriendRequests) {
      if (r.status === 'pending') set.add(r.senderId);
    }
    for (const r of outgoingFriendRequests) {
      if (r.status === 'pending') set.add(r.receiverId);
    }
    return set;
  }, [incomingFriendRequests, outgoingFriendRequests]);

  const filteredPosts = useMemo(() => {
    if (feedFilter === 'all') return posts;
    return posts.filter((p) => p.category === feedFilter);
  }, [posts, feedFilter]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Չհաջողվեց մուտք գործել Google հաշվով։ Փորձիր կրկին։');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('feed');
    setActivePostGroupId(null);
    setChatSelection(null);
  };

  const handleSelectTab = useCallback((tab: AppTab) => {
    if (tab === 'groups') {
      setActivePostGroupId(null);
    }
    setActiveTab(tab);
  }, []);

  const handleOpenCreateGroup = useCallback((defaultType: GroupType = 'posts') => {
    setCreateGroupDefaultType(defaultType);
    setShowCreateGroupModal(true);
  }, []);

  const handleLikeToggled = useCallback((postId: string, nextLiked: boolean) => {
    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (nextLiked) next.add(postId);
      else next.delete(postId);
      return next;
    });
  }, []);

  const handleOpenGroupChat = useCallback((groupId: string) => {
    setActivePostGroupId(null);
    setChatTab('groups');
    setChatSelection({ type: 'group', id: groupId });
    setActiveTab('chat');
  }, []);

  const handleOpenPostsGroup = useCallback((groupId: string) => {
    setActivePostGroupId(groupId);
    setActiveTab('groups');
  }, []);

  const handleOpenGroup = useCallback(
    (groupId: string) => {
      const group =
        joinedGroups.find((g) => g.id === groupId) ||
        publicGroups.find((g) => g.id === groupId) ||
        null;
      if (group?.groupType === 'posts') {
        handleOpenPostsGroup(groupId);
      } else {
        handleOpenGroupChat(groupId);
      }
    },
    [joinedGroups, publicGroups, handleOpenPostsGroup, handleOpenGroupChat],
  );

  const handleAddFriend = useCallback(
    async (target: { uid: string; displayName: string; photoURL: string }) => {
      if (!currentUser || target.uid === currentUser.uid) return;
      setActionError(null);
      try {
        await sendFriendRequest(currentUser, target);
        setCleanupNotice(`Ընկերության հարցումը ուղարկվեց ${target.displayName}-ին։`);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Չհաջողվեց ուղարկել ընկերության հարցումը');
      }
    },
    [currentUser],
  );

  const handleMessageUser = useCallback(
    async (target: { uid: string; displayName: string; photoURL: string; role?: UserRole }) => {
      if (!currentUser || target.uid === currentUser.uid) return;
      setActionError(null);
      try {
        let resolvedRole = target.role;
        let resolvedName = target.displayName;
        let resolvedPhoto = target.photoURL;
        if (!resolvedRole) {
          const fresh = await fetchUserProfileById(target.uid);
          if (fresh) {
            resolvedRole = fresh.role;
            resolvedName = fresh.displayName;
            resolvedPhoto = fresh.photoURL;
          }
        }
        const chatId = await openOrCreateDirectChat(currentUser, {
          uid: target.uid,
          displayName: resolvedName,
          photoURL: resolvedPhoto,
          role: resolvedRole,
        });
        setShowNewDirectModal(false);
        setChatTab('direct');
        setChatSelection({ type: 'direct', id: chatId });
        setActiveTab('chat');
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Չհաջողվեց բացել անձնական չատը');
      }
    },
    [currentUser],
  );

  const handleNewPostClick = () => {
    setActiveTab('feed');
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      composerRef.current?.focus();
    });
  };

  const handleQuickJoin = async (group: Group) => {
    if (!currentUser) return;
    setActionError(null);
    try {
      await joinGroup(currentUser, group);
      if ((group.groupType || 'chat') === 'posts') {
        handleOpenPostsGroup(group.id);
      } else {
        handleOpenGroupChat(group.id);
      }
    } catch {
      setActionError('Չհաջողվեց միանալ խմբին');
    }
  };

  const handleCompleteFullName = async (firstName: string, lastName: string) => {
    if (!pendingAuth) return;
    const completed = await completeMemberFullName(
      pendingAuth.fbUser,
      firstName,
      lastName,
      pendingAuth.existingProfile,
    );
    setPendingAuth(null);
    setCurrentUser(completed);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#F4F5F7]">
        <HayChatLogo size={48} textClassName="text-2xl font-extrabold tracking-tight text-[#111827]" />
        <div className="flex items-center gap-2 text-sm font-medium text-[#5B6472]">
          <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
          <span>Բեռնվում է...</span>
        </div>
      </div>
    );
  }

  if (pendingAuth) {
    return (
      <CompleteProfileModal
        suggestedName={pendingAuth.existingProfile?.displayName || pendingAuth.fbUser.displayName || ''}
        onSubmit={handleCompleteFullName}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthLanding onSignIn={handleSignIn} signingIn={signingIn} error={authError} />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] pb-20 md:pb-8">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewPost={handleNewPostClick}
        isFounder={currentUser.role === 'founder'}
        pendingFriendRequests={pendingIncomingCount}
      />

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6">
        {actionError && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-medium underline cursor-pointer"
            >
              Փակել
            </button>
          </div>
        )}

        {cleanupNotice && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 flex items-center justify-between gap-3">
            <span>{cleanupNotice}</span>
            <button
              type="button"
              onClick={() => setCleanupNotice(null)}
              className="text-xs font-medium underline shrink-0 cursor-pointer"
            >
              Փակել
            </button>
          </div>
        )}

        {activeTab === 'feed' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar */}
            <aside className="hidden lg:block lg:col-span-3 space-y-5 sticky top-22">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
                <div className="h-16 w-full bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#334155]">
                  {currentUser.coverPhotoURL && (
                    <SafeImage
                      src={currentUser.coverPhotoURL}
                      alt={`${currentUser.displayName}-ի ետնանկար`}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-4 pt-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="w-full flex flex-col items-start text-left -mt-6 group cursor-pointer"
                  >
                    <div className="rounded-full ring-3 ring-white bg-white mb-2">
                      <Avatar src={currentUser.photoURL} name={currentUser.displayName} size="lg" />
                    </div>
                    <div className="flex items-center gap-1 max-w-full">
                      <p className="text-sm font-semibold text-[#111827] truncate group-hover:text-[#1D4ED8] transition-colors">
                        {currentUser.displayName}
                      </p>
                      {currentUser.role === 'founder' && <FounderBadge />}
                    </div>
                    <p className="text-xs text-[#5B6472] truncate max-w-full">
                      @{currentUser.handle}
                      {currentUser.role === 'founder' ? ' · Հիմնադիր' : ''}
                    </p>
                  </button>

                  <div className="mt-4 pt-3 border-t border-[#F0F2F5] flex items-center justify-between text-xs text-[#5B6472]">
                    <span>Ընկերներ</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('friends')}
                      className="font-semibold text-[#111827] hover:text-[#1D4ED8] tabular-nums cursor-pointer"
                    >
                      {friends.length}
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#5B6472]">
                    <span>Խմբեր</span>
                    <span className="font-semibold text-[#111827] tabular-nums">{joinedGroups.length}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#5B6472]">
                    <span>Անձնական չատեր</span>
                    <span className="font-semibold text-[#111827] tabular-nums">{directChats.length}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNewDirectModal(true)}
                    className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-medium hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Գրել անձնական նամակ</span>
                  </button>

                  {currentUser.role === 'founder' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('admin')}
                      className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] text-[#111827] text-xs font-medium hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Կառավարման վահանակ</span>
                    </button>
                  )}

                  <PWAInstallButton compact className="mt-2 w-full" />
                </div>
              </div>

              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111827]">Իմ խմբային չատերը</h2>
                  <button
                    type="button"
                    onClick={() => handleOpenCreateGroup('chat')}
                    aria-label="Ստեղծել նոր չատային խումբ"
                    className="p-1.5 rounded-lg text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {chatJoinedGroups.length === 0 ? (
                  <p className="text-xs text-[#5B6472] leading-relaxed">
                    Ստեղծիր չատային խումբ կամ միացիր համայնքին՝ չատով շփվելու համար։
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {chatJoinedGroups.slice(0, 6).map((group) => (
                      <li key={group.id}>
                        <button
                          type="button"
                          onClick={() => handleOpenGroupChat(group.id)}
                          className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-[#F4F5F7] transition-colors text-left cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#EEF0F4] border border-[#E5E7EB] shrink-0">
                            <SafeImage src={group.coverImageUrl} alt={group.name} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#111827] truncate">{group.name}</p>
                            <p className="text-[11px] text-[#5B6472] truncate">
                              {group.lastMessageText || `${group.memberCount} անդամ`}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenCreateGroup('chat')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#111827] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Բացել խումբ չատով</span>
                </button>
              </div>
            </aside>

            {/* Center Feed */}
            <section className="lg:col-span-6 space-y-5">
              <PostComposer
                user={currentUser}
                joinedGroups={joinedRefs}
                inputRef={composerRef}
              />

              {/* Feed Filter Controls */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 haychat-scroll">
                {(
                  [
                    { id: 'all', label: 'Բոլորը' },
                    { id: 'photo', label: 'Լուսանկարներ' },
                    { id: 'story', label: 'Պատմություններ' },
                    { id: 'event', label: 'Իրադարձություններ' },
                    { id: 'question', label: 'Հարցեր' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFeedFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      feedFilter === tab.id
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-white border border-[#E5E7EB] text-[#5B6472] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Feed Posts */}
              {loadingPosts ? (
                <div className="space-y-4">
                  {[1, 2].map((i) => (
                    <div key={i} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3 animate-pulse">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#E5E7EB]" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-32 bg-[#E5E7EB] rounded" />
                          <div className="h-2.5 w-20 bg-[#F0F2F5] rounded" />
                        </div>
                      </div>
                      <div className="h-4 w-5/6 bg-[#F0F2F5] rounded" />
                      <div className="h-56 w-full bg-[#E5E7EB] rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 sm:p-10 text-center space-y-4">
                  <Sparkles className="w-7 h-7 text-[#1D4ED8] mx-auto" />
                  <div>
                    <h2 className="text-base font-semibold text-[#111827]">Լրահոսը դեռ դատարկ է</h2>
                    <p className="text-sm text-[#5B6472] mt-1 max-w-sm mx-auto">
                      Հրապարակիր քո առաջին լուսանկարն ու գրառումը՝ համայնքը սկսելու համար։
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleNewPostClick}
                      className="px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
                    >
                      Գրել առաջին գրառումը
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      isLiked={likedPostIds.has(post.id)}
                      onLikeToggled={handleLikeToggled}
                      onOpenGroup={handleOpenGroup}
                      onOpenLightbox={(url, caption) => setLightbox({ url, caption })}
                      onMessageAuthor={handleMessageUser}
                      isAuthorFounder={founderUids.has(post.authorId)}
                      isFriend={friendIdSet.has(post.authorId)}
                      friendPending={pendingFriendIdSet.has(post.authorId)}
                      onAddFriend={handleAddFriend}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Right Sidebar: Community Groups */}
            <aside className="lg:col-span-3 space-y-5 sticky top-22">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111827]">Բաց խմբեր</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('groups')}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Բոլորը
                  </button>
                </div>

                {loadingGroups ? (
                  <p className="text-xs text-[#5B6472]">Բեռնվում են խմբերը...</p>
                ) : publicGroups.length === 0 ? (
                  <div className="text-center py-3 space-y-2.5">
                    <Users className="w-6 h-6 text-[#9CA3AF] mx-auto" />
                    <p className="text-xs text-[#5B6472]">Դեռ բաց խմբեր չկան։</p>
                    <button
                      type="button"
                      onClick={() => handleOpenCreateGroup('posts')}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Ստեղծել առաջին խումբը
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-3.5">
                    {publicGroups.slice(0, 5).map((group) => {
                      const isMember = joinedIdSet.has(group.id) || group.creatorId === currentUser.uid;
                      const isPostsGroup = (group.groupType || 'chat') === 'posts';
                      return (
                        <li key={group.id} className="space-y-2 pb-3.5 border-b border-[#F0F2F5] last:border-b-0 last:pb-0">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#EEF0F4] border border-[#E5E7EB] shrink-0">
                              <SafeImage src={group.coverImageUrl} alt={group.name} className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#111827] truncate">{group.name}</p>
                              <p className="text-[11px] text-[#5B6472] truncate">
                                {GROUP_TYPE_LABELS[group.groupType || 'chat']} · {GROUP_CATEGORY_LABELS[group.category]} · {group.memberCount}
                              </p>
                            </div>
                          </div>
                          {isMember ? (
                            <button
                              type="button"
                              onClick={() => handleOpenGroup(group.id)}
                              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-medium hover:bg-blue-100 transition-colors cursor-pointer"
                            >
                              {isPostsGroup ? <FileText className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
                              <span>{isPostsGroup ? 'Բացել էջը' : 'Բացել չատը'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickJoin(group)}
                              className="w-full py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#111827] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                            >
                              Միանալ
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {joinedGroups.length > 0 && (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5">
                  <h2 className="text-sm font-semibold text-[#111827]">Վերջին ակտիվությունը</h2>
                  <ul className="space-y-2">
                    {joinedGroups.slice(0, 3).map((group) => (
                      <li key={group.id}>
                        <button
                          type="button"
                          onClick={() => handleOpenGroup(group.id)}
                          className="w-full text-left text-xs text-[#5B6472] hover:text-[#111827] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#111827] truncate">{group.name}</span>
                            <span className="text-[11px] tabular-nums shrink-0">
                              {formatRelativeTime(group.lastMessageAt)}
                            </span>
                          </div>
                          {group.lastMessageText && (
                            <p className="truncate mt-0.5">{group.lastMessageText}</p>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        )}

        {activeTab === 'friends' && (
          <FriendsView
            currentUser={currentUser}
            friends={friends}
            incomingRequests={incomingFriendRequests}
            outgoingRequests={outgoingFriendRequests}
            onMessageUser={handleMessageUser}
          />
        )}

        {activeTab === 'groups' && (
          activePostGroup ? (
            <GroupPostsView
              group={activePostGroup}
              currentUser={currentUser}
              isMember={joinedIdSet.has(activePostGroup.id) || activePostGroup.creatorId === currentUser.uid}
              joinedRefs={joinedRefs}
              likedPostIds={likedPostIds}
              founderUids={founderUids}
              onLikeToggled={handleLikeToggled}
              onBack={() => setActivePostGroupId(null)}
              onOpenLightbox={(url, caption) => setLightbox({ url, caption })}
              onMessageUser={handleMessageUser}
              onAddFriend={handleAddFriend}
            />
          ) : (
            <GroupsView
              currentUser={currentUser}
              publicGroups={publicGroups}
              joinedGroups={joinedGroups}
              joinedRefs={joinedRefs}
              loading={loadingGroups}
              onCreateGroup={(type) => handleOpenCreateGroup(type || 'posts')}
              onOpenChat={handleOpenGroupChat}
              onOpenPostsGroup={handleOpenPostsGroup}
            />
          )
        )}

        {activeTab === 'chat' && (
          <ChatView
            currentUser={currentUser}
            joinedGroups={joinedGroups}
            directChats={directChats}
            chatTab={chatTab}
            onChangeChatTab={setChatTab}
            selection={chatSelection}
            onSelect={setChatSelection}
            onCreateGroup={() => handleOpenCreateGroup('chat')}
            onNewDirectChat={() => setShowNewDirectModal(true)}
            onOpenLightbox={(url, caption) => setLightbox({ url, caption })}
            onMessageMember={handleMessageUser}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={currentUser}
            joinedGroups={joinedGroups}
            friendsCount={friends.length}
            likedPostIds={likedPostIds}
            onLikeToggled={handleLikeToggled}
            onProfileUpdated={setCurrentUser}
            onSignOut={handleSignOut}
            onOpenGroup={handleOpenGroup}
            onOpenLightbox={(url, caption) => setLightbox({ url, caption })}
            onOpenAdmin={currentUser.role === 'founder' ? () => setActiveTab('admin') : undefined}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanel
            currentUser={currentUser}
            posts={posts}
            publicGroups={publicGroups}
            onMessageUser={handleMessageUser}
            onOpenGroup={handleOpenGroup}
            onCreateGroup={() => handleOpenCreateGroup('posts')}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenLightbox={(url, caption) => setLightbox({ url, caption })}
          />
        )}
      </main>

      {showCreateGroupModal && (
        <CreateGroupModal
          user={currentUser}
          defaultType={createGroupDefaultType}
          onClose={() => setShowCreateGroupModal(false)}
          onCreated={(groupId, groupType) => {
            setShowCreateGroupModal(false);
            if (groupType === 'posts') {
              handleOpenPostsGroup(groupId);
            } else {
              handleOpenGroupChat(groupId);
            }
          }}
        />
      )}

      {showNewDirectModal && (
        <NewDirectChatModal
          currentUser={currentUser}
          onClose={() => setShowNewDirectModal(false)}
          onSelectUser={handleMessageUser}
        />
      )}

      {lightbox && (
        <Lightbox url={lightbox.url} caption={lightbox.caption} onClose={() => setLightbox(null)} />
      )}

      <OfflineIndicator />
    </div>
  );
}
