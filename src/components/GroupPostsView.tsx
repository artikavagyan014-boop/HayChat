import React, { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowLeft,
  FileText,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  UserPlus,
  Users,
} from 'lucide-react';
import { GROUP_CATEGORY_LABELS, GROUP_TYPE_LABELS } from '../lib/constants';
import { fetchGroupMembers, joinGroup, leaveGroup } from '../lib/dataService';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Group, GroupMember, Post, UserGroupRef, UserProfile, UserRole } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { PostCard } from './PostCard';
import { PostComposer } from './PostComposer';
import { SafeImage } from './SafeImage';

interface GroupPostsViewProps {
  group: Group;
  currentUser: UserProfile;
  isMember: boolean;
  joinedRefs: UserGroupRef[];
  likedPostIds: Set<string>;
  founderUids: Set<string>;
  onLikeToggled: (postId: string, nextLiked: boolean) => void;
  onBack: () => void;
  onOpenLightbox: (url: string, caption: string) => void;
  onMessageUser: (target: { uid: string; displayName: string; photoURL: string; role?: UserRole }) => void;
  onAddFriend?: (target: { uid: string; displayName: string; photoURL: string }) => void;
}

export const GroupPostsView: React.FC<GroupPostsViewProps> = ({
  group,
  currentUser,
  isMember,
  joinedRefs,
  likedPostIds,
  founderUids,
  onLikeToggled,
  onBack,
  onOpenLightbox,
  onMessageUser,
  onAddFriend,
}) => {
  const [subTab, setSubTab] = useState<'posts' | 'members'>('posts');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [joining, setJoining] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCreator = group.creatorId === currentUser.uid;
  const groupId = group.id;

  useEffect(() => {
    setLoadingPosts(true);
    const q = query(collection(db, 'posts'), where('groupId', '==', groupId), limit(50));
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
  }, [groupId]);

  useEffect(() => {
    if (subTab !== 'members') return;
    let active = true;
    setLoadingMembers(true);
    fetchGroupMembers(groupId)
      .then((list) => {
        if (active) setMembers(list);
      })
      .catch(() => {
        if (active) setError('Չհաջողվեց բեռնել անդամների ցանկը');
      })
      .finally(() => {
        if (active) setLoadingMembers(false);
      });
    return () => {
      active = false;
    };
  }, [groupId, subTab]);

  const handleJoin = async () => {
    setJoining(true);
    setError(null);
    try {
      await joinGroup(currentUser, group);
    } catch {
      setError('Չհաջողվեց միանալ խմբին');
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async () => {
    setJoining(true);
    setError(null);
    try {
      await leaveGroup(currentUser.uid, group.id);
      setConfirmLeave(false);
    } catch {
      setError('Չհաջողվեց դուրս գալ խմբից');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B6472] hover:text-[#111827] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Վերադառնալ խմբեր</span>
      </button>

      {/* Group Hero Card */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        <div className="relative h-44 sm:h-52 w-full bg-[#1E3A8A]">
          <SafeImage
            src={group.coverImageUrl}
            alt={group.name}
            onClick={() => group.coverImageUrl && onOpenLightbox(group.coverImageUrl, group.name)}
            className={`w-full h-full object-cover ${group.coverImageUrl ? 'cursor-zoom-in' : ''}`}
            fallbackTitle={group.name}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/60 to-transparent" />
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6472] mb-1">
                <span className="font-medium text-[#1D4ED8]">{GROUP_TYPE_LABELS[group.groupType || 'posts']}</span>
                <span aria-hidden="true">·</span>
                <span>{GROUP_CATEGORY_LABELS[group.category]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{group.memberCount} անդամ</span>
                {group.isPrivate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Փակ
                    </span>
                  </>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#111827]">{group.name}</h1>
              {group.description && (
                <p className="text-sm text-[#374151] mt-2 leading-relaxed max-w-2xl">{group.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isMember ? (
                <button
                  type="button"
                  onClick={() => void handleJoin()}
                  disabled={joining || group.isPrivate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {joining ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>Միանալ խմբին</span>
                </button>
              ) : !isCreator ? (
                confirmLeave ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleLeave()}
                      disabled={joining}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                    >
                      Դուրս գալ
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmLeave(false)}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-[#5B6472] hover:bg-[#F4F5F7] cursor-pointer"
                    >
                      Չեղարկել
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmLeave(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#5B6472] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Դուրս գալ</span>
                  </button>
                )
              ) : (
                <span className="text-xs font-medium text-[#5B6472]">Խմբի հիմնադիր</span>
              )}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[#F0F2F5] flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('posts')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                subTab === 'posts' ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#5B6472] hover:bg-[#F4F5F7]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Գրառումներ ({posts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('members')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                subTab === 'members' ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#5B6472] hover:bg-[#F4F5F7]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Անդամներ ({group.memberCount})</span>
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      {subTab === 'posts' ? (
        <div className="space-y-5">
          {isMember ? (
            <PostComposer
              user={currentUser}
              joinedGroups={joinedRefs}
              defaultGroupId={group.id}
              defaultGroupName={group.name}
            />
          ) : (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-[#5B6472]">Միացիր խմբին՝ այստեղ գրառումներ ու լուսանկարներ կիսվելու համար։</p>
              {!group.isPrivate && (
                <button
                  type="button"
                  onClick={() => void handleJoin()}
                  disabled={joining}
                  className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] shrink-0 cursor-pointer"
                >
                  Միանալ
                </button>
              )}
            </div>
          )}

          {loadingPosts ? (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-sm text-[#5B6472]">
              Բեռնվում են խմբի գրառումները...
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center space-y-2">
              <FileText className="w-7 h-7 text-[#9CA3AF] mx-auto" />
              <p className="text-sm font-medium text-[#111827]">Այս խմբում դեռ գրառումներ չկան</p>
              <p className="text-xs text-[#5B6472]">Եղիր առաջինը՝ կիսվելով գրառումով կամ լուսանկարով։</p>
            </div>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                isLiked={likedPostIds.has(post.id)}
                onLikeToggled={onLikeToggled}
                onOpenLightbox={onOpenLightbox}
                onMessageAuthor={onMessageUser}
                isAuthorFounder={founderUids.has(post.authorId)}
              />
            ))
          )}
        </div>
      ) : (
        <section className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
          {loadingMembers ? (
            <div className="p-8 text-center text-sm text-[#5B6472]">Բեռնվում են անդամները...</div>
          ) : members.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5B6472]">Անդամներ չկան։</div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {members.map((m) => (
                <li key={m.userId} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={m.photoURL} name={m.displayName} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-[#111827] truncate">{m.displayName}</p>
                        {founderUids.has(m.userId) && <FounderBadge />}
                      </div>
                      <p className="text-xs text-[#5B6472]">{m.role === 'admin' ? 'Ստեղծող' : 'Անդամ'}</p>
                    </div>
                  </div>
                  {m.userId !== currentUser.uid && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onAddFriend && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddFriend({ uid: m.userId, displayName: m.displayName, photoURL: m.photoURL })
                          }
                          aria-label={`Ավելացնել ${m.displayName}-ին`}
                          className="p-2 rounded-lg text-[#5B6472] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onMessageUser({ uid: m.userId, displayName: m.displayName, photoURL: m.photoURL })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-medium hover:bg-blue-100 transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Գրել</span>
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};
