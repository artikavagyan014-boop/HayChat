import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  hasFullName,
  isValidImageUrlInput,
  LIMITS,
  makeSafeHandle,
  SPECIAL_OWNER_AVATAR,
  SPECIAL_OWNER_COVER,
  SPECIAL_OWNER_EMAIL,
} from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  DirectChat,
  DirectMessage,
  FriendRequest,
  Group,
  GroupCategory,
  GroupMember,
  GroupMessage,
  GroupType,
  Post,
  PostCategory,
  PostComment,
  UserGroupRef,
  UserProfile,
  UserRole,
} from '../types';

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function sanitizeSafeUrl(url: string, maxLen: number): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.length <= maxLen && isValidImageUrlInput(trimmed)) {
    return trimmed;
  }
  return '';
}

function sortByTimestampDesc<T extends { createdAt: Timestamp | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt ? a.createdAt.toMillis() : Date.now();
    const tb = b.createdAt ? b.createdAt.toMillis() : Date.now();
    return tb - ta;
  });
}

function isFounderFirebaseUser(firebaseUser: User): boolean {
  return (
    firebaseUser.emailVerified &&
    (firebaseUser.email || '').toLowerCase() === SPECIAL_OWNER_EMAIL.toLowerCase()
  );
}

export type EnsureProfileResult =
  | { status: 'ready'; profile: UserProfile }
  | { status: 'needs_full_name'; existingProfile: UserProfile | null };

export async function ensureUserProfile(firebaseUser: User): Promise<EnsureProfileResult> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const isFounder = isFounderFirebaseUser(firebaseUser);
  const targetRole: UserRole = isFounder ? 'founder' : 'member';

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as UserProfile;

      // Preserve user's manually set displayName for the founder account
      if (!isFounder && !hasFullName(data.displayName)) {
        return { status: 'needs_full_name', existingProfile: data };
      }

      const needsFounderCover = isFounder && !data.coverPhotoURL;
      const needsFounderAvatar =
        isFounder && (!data.photoURL || data.photoURL.includes('googleusercontent.com'));
      const needsFounderUpgrade =
        isFounder && (data.role !== 'founder' || needsFounderAvatar || needsFounderCover);
      const needsMemberRole = !isFounder && data.role !== 'member';

      if (needsFounderUpgrade || needsMemberRole) {
        const nextBio =
          isFounder && !data.bio.trim() ? 'HayChat-ի հիմնադիր և հատուկ անդամ' : data.bio;
        const updatePayload: Record<string, unknown> = {
          role: targetRole,
          bio: nextBio,
          updatedAt: serverTimestamp(),
        };
        if (needsFounderAvatar) {
          updatePayload.photoURL = SPECIAL_OWNER_AVATAR;
        }
        if (needsFounderCover) {
          updatePayload.coverPhotoURL = SPECIAL_OWNER_COVER;
        }
        await updateDoc(userRef, updatePayload);
      }

      // Keep private email doc synchronized if missing
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const privateSnap = await getDoc(privateRef);
      if (!privateSnap.exists() && firebaseUser.email) {
        await setDoc(privateRef, {
          uid,
          email: clampStr(firebaseUser.email, 160),
          updatedAt: serverTimestamp(),
        });
      }

      const refreshed = await getDoc(userRef);
      return { status: 'ready', profile: refreshed.data() as UserProfile };
    }

    // For brand-new non-founder users, enforce First + Last name before creating profile
    const googleName = clampStr(firebaseUser.displayName || '', LIMITS.DISPLAY_NAME_MAX);
    if (!isFounder && !hasFullName(googleName)) {
      return { status: 'needs_full_name', existingProfile: null };
    }

    const displayName = googleName || (isFounder ? 'Niki' : 'HayChat անդամ');
    const photoURL = isFounder
      ? SPECIAL_OWNER_AVATAR
      : sanitizeSafeUrl(firebaseUser.photoURL || '', LIMITS.PHOTO_URL_MAX);
    const handle = makeSafeHandle(displayName, uid);
    const bio = isFounder ? 'HayChat-ի հիմնադիր և հատուկ անդամ' : '';

    const batch = writeBatch(db);
    batch.set(userRef, {
      uid,
      displayName,
      handle,
      photoURL,
      coverPhotoURL: isFounder ? SPECIAL_OWNER_COVER : '',
      bio,
      city: 'Երևան',
      role: targetRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (firebaseUser.email) {
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      batch.set(privateRef, {
        uid,
        email: clampStr(firebaseUser.email, 160),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const createdSnap = await getDoc(userRef);
    return { status: 'ready', profile: createdSnap.data() as UserProfile };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export async function completeMemberFullName(
  firebaseUser: User,
  firstName: string,
  lastName: string,
  existingProfile: UserProfile | null,
): Promise<UserProfile> {
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();
  if (cleanFirst.length < 2 || cleanLast.length < 2) {
    throw new Error('Խնդրում ենք մուտքագրել և՛ անունը, և՛ ազգանունը (յուրաքանչյուրը առնվազն 2 տառ)');
  }
  const fullName = clampStr(`${cleanFirst} ${cleanLast}`, LIMITS.DISPLAY_NAME_MAX);
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);

  try {
    if (existingProfile) {
      await updateDoc(userRef, {
        displayName: fullName,
        role: 'member',
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid,
        displayName: fullName,
        handle: makeSafeHandle(fullName, uid),
        photoURL: sanitizeSafeUrl(firebaseUser.photoURL || '', LIMITS.PHOTO_URL_MAX),
        coverPhotoURL: '',
        bio: '',
        city: 'Երևան',
        role: 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (firebaseUser.email) {
        batch.set(doc(db, 'users', uid, 'private', 'info'), {
          uid,
          email: clampStr(firebaseUser.email, 160),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const snap = await getDoc(userRef);
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    city: string;
    photoURL: string;
    coverPhotoURL?: string;
    role?: UserRole;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const isFounder = updates.role === 'founder';
  const cleanName = clampStr(updates.displayName, LIMITS.DISPLAY_NAME_MAX);
  if (!cleanName) throw new Error('Անունը պարտադիր է');
  if (!isFounder && !hasFullName(cleanName)) {
    throw new Error('Խնդրում ենք մուտքագրել և՛ անունը, և՛ ազգանունը (օր․՝ Արամ Պետրոսյան)');
  }

  try {
    const rawHandle = updates.handle.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const cleanHandle = rawHandle.length >= 2 ? rawHandle.slice(0, LIMITS.HANDLE_MAX) : makeSafeHandle(cleanName, uid);

    const cleanPhoto = sanitizeSafeUrl(updates.photoURL, LIMITS.PHOTO_URL_MAX);
    const payload: Record<string, unknown> = {
      displayName: cleanName,
      handle: cleanHandle,
      bio: clampStr(updates.bio, LIMITS.BIO_MAX),
      city: clampStr(updates.city, LIMITS.CITY_MAX),
      photoURL: cleanPhoto,
      role: isFounder ? 'founder' : 'member',
      updatedAt: serverTimestamp(),
    };
    if (updates.coverPhotoURL !== undefined) {
      payload.coverPhotoURL = sanitizeSafeUrl(updates.coverPhotoURL, LIMITS.URL_MAX);
    }

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserCoverPhoto(uid: string, coverPhotoURL: string): Promise<string> {
  const path = `users/${uid}`;
  const cleanCover = sanitizeSafeUrl(coverPhotoURL, LIMITS.URL_MAX);
  try {
    await updateDoc(doc(db, 'users', uid), {
      coverPhotoURL: cleanCover,
      updatedAt: serverTimestamp(),
    });
    return cleanCover;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPost(
  author: UserProfile,
  input: {
    content: string;
    imageUrl: string;
    category: PostCategory;
    groupId?: string;
    groupName?: string;
  },
): Promise<string> {
  const content = clampStr(input.content, LIMITS.POST_CONTENT_MAX);
  const imageUrl = sanitizeSafeUrl(input.imageUrl, LIMITS.URL_MAX);
  if (!content && !imageUrl) {
    throw new Error('Ավելացրու տեքստ կամ լուսանկար');
  }
  const groupId = input.groupId ? clampStr(input.groupId, 128) : '';
  const groupName = groupId && input.groupName ? clampStr(input.groupName, LIMITS.GROUP_NAME_MAX) : '';

  const postRef = doc(collection(db, 'posts'));
  try {
    await setDoc(postRef, {
      authorId: author.uid,
      authorName: clampStr(author.displayName, LIMITS.DISPLAY_NAME_MAX),
      authorPhotoURL: sanitizeSafeUrl(author.photoURL, LIMITS.PHOTO_URL_MAX),
      content,
      imageUrl,
      category: input.category,
      visibility: 'public',
      groupId,
      groupName,
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return postRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postRef.id}`);
  }
}

export async function updatePost(
  postId: string,
  input: { content: string; imageUrl: string; category: PostCategory },
): Promise<void> {
  const content = clampStr(input.content, LIMITS.POST_CONTENT_MAX);
  const imageUrl = sanitizeSafeUrl(input.imageUrl, LIMITS.URL_MAX);
  if (!content && !imageUrl) {
    throw new Error('Ավելացրու տեքստ կամ լուսանկար');
  }
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      content,
      imageUrl,
      category: input.category,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserLikeStatus(postIds: string[], userId: string): Promise<Set<string>> {
  const liked = new Set<string>();
  const checks = postIds.slice(0, 40).map(async (postId) => {
    try {
      const snap = await getDoc(doc(db, 'posts', postId, 'likes', userId));
      if (snap.exists()) liked.add(postId);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `posts/${postId}/likes/${userId}`);
    }
  });
  await Promise.all(checks);
  return liked;
}

export async function togglePostLike(postId: string, userId: string, isCurrentlyLiked: boolean): Promise<void> {
  const path = `posts/${postId}/likes/${userId}`;
  try {
    const batch = writeBatch(db);
    const postRef = doc(db, 'posts', postId);
    const likeRef = doc(db, 'posts', postId, 'likes', userId);

    if (isCurrentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        userId,
        postId,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPostComments(postId: string): Promise<PostComment[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(collection(db, 'posts', postId, 'comments'), where('postId', '==', postId), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PostComment, 'id'>) }));
    return items.sort((a, b) => {
      const ta = a.createdAt ? a.createdAt.toMillis() : Date.now();
      const tb = b.createdAt ? b.createdAt.toMillis() : Date.now();
      return ta - tb;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPostComment(postId: string, author: UserProfile, text: string): Promise<void> {
  const cleanText = clampStr(text, LIMITS.COMMENT_TEXT_MAX);
  if (!cleanText) return;
  const commentRef = doc(collection(db, 'posts', postId, 'comments'));
  try {
    const batch = writeBatch(db);
    batch.set(commentRef, {
      postId,
      authorId: author.uid,
      authorName: clampStr(author.displayName, LIMITS.DISPLAY_NAME_MAX),
      authorPhotoURL: sanitizeSafeUrl(author.photoURL, LIMITS.PHOTO_URL_MAX),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', postId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}/comments/${commentRef.id}`);
  }
}

export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', postId, 'comments', commentId));
    batch.update(doc(db, 'posts', postId), {
      commentsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createGroup(
  creator: UserProfile,
  input: {
    name: string;
    description: string;
    category: GroupCategory;
    coverImageUrl: string;
    isPrivate: boolean;
    groupType?: GroupType;
  },
): Promise<string> {
  const name = clampStr(input.name, LIMITS.GROUP_NAME_MAX);
  if (name.length < 2) {
    throw new Error('Խմբի անունը պետք է ունենա առնվազն 2 նիշ');
  }
  const coverImageUrl = sanitizeSafeUrl(input.coverImageUrl, LIMITS.URL_MAX);
  const groupType: GroupType = input.groupType === 'posts' ? 'posts' : 'chat';
  const groupRef = doc(collection(db, 'groups'));
  const groupId = groupRef.id;

  try {
    const batch = writeBatch(db);
    batch.set(groupRef, {
      name,
      description: clampStr(input.description, LIMITS.GROUP_DESC_MAX),
      category: input.category,
      coverImageUrl,
      creatorId: creator.uid,
      creatorName: clampStr(creator.displayName, LIMITS.DISPLAY_NAME_MAX),
      isPrivate: input.isPrivate,
      groupType,
      memberCount: 1,
      lastMessageText: '',
      lastMessageSenderName: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'groups', groupId, 'members', creator.uid), {
      userId: creator.uid,
      groupId,
      displayName: clampStr(creator.displayName, LIMITS.DISPLAY_NAME_MAX),
      photoURL: sanitizeSafeUrl(creator.photoURL, LIMITS.PHOTO_URL_MAX),
      role: 'admin',
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', creator.uid, 'groupRefs', groupId), {
      userId: creator.uid,
      groupId,
      groupName: name,
      coverImageUrl,
      isPrivate: input.isPrivate,
      groupType,
      role: 'admin',
      joinedAt: serverTimestamp(),
    });

    await batch.commit();
    return groupId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}`);
  }
}

export async function joinGroup(user: UserProfile, group: Group): Promise<void> {
  const path = `groups/${group.id}/members/${user.uid}`;
  const groupType: GroupType = group.groupType === 'posts' ? 'posts' : 'chat';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'groups', group.id, 'members', user.uid), {
      userId: user.uid,
      groupId: group.id,
      displayName: clampStr(user.displayName, LIMITS.DISPLAY_NAME_MAX),
      photoURL: sanitizeSafeUrl(user.photoURL, LIMITS.PHOTO_URL_MAX),
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'groupRefs', group.id), {
      userId: user.uid,
      groupId: group.id,
      groupName: clampStr(group.name, LIMITS.GROUP_NAME_MAX),
      coverImageUrl: sanitizeSafeUrl(group.coverImageUrl, LIMITS.URL_MAX),
      isPrivate: group.isPrivate,
      groupType,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'groups', group.id), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function leaveGroup(userId: string, groupId: string): Promise<void> {
  const path = `groups/${groupId}/members/${userId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', groupId, 'members', userId));
    batch.delete(doc(db, 'users', userId, 'groupRefs', groupId));
    batch.update(doc(db, 'groups', groupId), {
      memberCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeUserGroupRef(userId: string, groupId: string): Promise<void> {
  const path = `users/${userId}/groupRefs/${groupId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'groupRefs', groupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteGroupByFounder(groupId: string, callerUid?: string): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    await deleteDoc(doc(db, 'groups', groupId));
    if (callerUid) {
      await deleteDoc(doc(db, 'users', callerUid, 'groupRefs', groupId)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  const path = `groups/${groupId}/members`;
  try {
    const q = query(collection(db, 'groups', groupId, 'members'), where('groupId', '==', groupId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GroupMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchGroupById(groupId: string): Promise<Group | null> {
  const path = `groups/${groupId}`;
  try {
    const snap = await getDoc(doc(db, 'groups', groupId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Group, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function sendGroupMessage(
  groupId: string,
  sender: UserProfile,
  text: string,
  imageUrl = '',
): Promise<void> {
  const cleanText = clampStr(text, LIMITS.MESSAGE_TEXT_MAX);
  const cleanImage = sanitizeSafeUrl(imageUrl, LIMITS.URL_MAX);
  if (!cleanText && !cleanImage) return;

  const messageRef = doc(collection(db, 'groups', groupId, 'messages'));
  const preview = cleanText
    ? cleanText.slice(0, LIMITS.MESSAGE_PREVIEW_MAX)
    : 'Ուղարկեց լուսանկար';

  try {
    const batch = writeBatch(db);
    batch.set(messageRef, {
      groupId,
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, LIMITS.DISPLAY_NAME_MAX),
      senderPhotoURL: sanitizeSafeUrl(sender.photoURL, LIMITS.PHOTO_URL_MAX),
      text: cleanText,
      imageUrl: cleanImage,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'groups', groupId), {
      lastMessageText: preview,
      lastMessageSenderName: clampStr(sender.displayName, LIMITS.DISPLAY_NAME_MAX),
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/messages/${messageRef.id}`);
  }
}

export async function deleteGroupMessage(groupId: string, messageId: string): Promise<void> {
  const path = `groups/${groupId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserPosts(userId: string): Promise<Post[]> {
  const path = 'posts';
  try {
    const q = query(collection(db, 'posts'), where('authorId', '==', userId), limit(40));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) }));
    return sortByTimestampDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

const STARTER_POST_CONTENTS = new Set([
  'Առավոտյան լույսը Կասկադից և մաքուր Արարատը։ Ի՞նչ պլաններ ունեք այս շաբաթվա համար։',
  'Ավանդական սուրճ ու թարմ ծիրան՝ օրվա լավագույն մեկնարկը։ Որ սրճարանն է ձեր սիրելին քաղաքում։',
]);

const STARTER_GROUP_SIGNATURES: Array<{ name: string; descPrefix: string }> = [
  {
    name: 'Երևանի ստեղծարարներ և IT',
    descPrefix: 'Քննարկում ենք դիզայն, ծրագրավորում',
  },
  {
    name: 'Հայաստանի լեռներ և ճամփորդություն',
    descPrefix: 'Կիսվում ենք Սևանի, Դիլիջանի',
  },
];

export function isStarterPostContent(content: string): boolean {
  return STARTER_POST_CONTENTS.has(content.trim());
}

export function isStarterGroup(group: { name: string; description: string }): boolean {
  return STARTER_GROUP_SIGNATURES.some(
    (sig) => group.name.trim() === sig.name && group.description.trim().startsWith(sig.descPrefix),
  );
}

export async function cleanupStarterSamples(
  user: UserProfile,
): Promise<{ deletedPosts: number; deletedGroups: number }> {
  if (user.role !== 'founder') {
    return { deletedPosts: 0, deletedGroups: 0 };
  }

  let deletedPosts = 0;
  let deletedGroups = 0;

  try {
    const postsSnap = await getDocs(
      query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(100)),
    );
    const postDeletions: Promise<void>[] = [];
    for (const d of postsSnap.docs) {
      const data = d.data() as Omit<Post, 'id'>;
      if (isStarterPostContent(data.content || '')) {
        postDeletions.push(deleteDoc(doc(db, 'posts', d.id)));
        deletedPosts += 1;
      }
    }
    if (postDeletions.length > 0) {
      await Promise.all(postDeletions);
    }

    const groupsSnap = await getDocs(
      query(collection(db, 'groups'), where('isPrivate', '==', false), limit(100)),
    );
    const groupDeletions: Promise<void>[] = [];
    for (const d of groupsSnap.docs) {
      const data = d.data() as Omit<Group, 'id'>;
      if (isStarterGroup({ name: data.name || '', description: data.description || '' })) {
        groupDeletions.push(deleteDoc(doc(db, 'groups', d.id)));
        groupDeletions.push(deleteDoc(doc(db, 'users', user.uid, 'groupRefs', d.id)).catch(() => {}));
        deletedGroups += 1;
      }
    }
    if (groupDeletions.length > 0) {
      await Promise.all(groupDeletions);
    }

    return { deletedPosts, deletedGroups };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'posts / groups');
  }
}

export function sortMessagesAsc(messages: GroupMessage[]): GroupMessage[] {
  return [...messages].sort((a, b) => {
    const ta = a.createdAt ? a.createdAt.toMillis() : Date.now();
    const tb = b.createdAt ? b.createdAt.toMillis() : Date.now();
    return ta - tb;
  });
}

export function sortGroupsByActivity(groups: Group[]): Group[] {
  return [...groups].sort((a, b) => {
    const ta = a.lastMessageAt ? a.lastMessageAt.toMillis() : 0;
    const tb = b.lastMessageAt ? b.lastMessageAt.toMillis() : 0;
    return tb - ta;
  });
}

export function buildGroupRefMap(refs: UserGroupRef[]): Map<string, UserGroupRef> {
  const map = new Map<string, UserGroupRef>();
  for (const r of refs) {
    map.set(r.groupId, r);
  }
  return map;
}

// -------------------------------------------------------------------------
// Direct 1-on-1 Private Messaging & Member Directory
// -------------------------------------------------------------------------
export function makeDirectChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export async function fetchAllMembers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserProfileById(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function openOrCreateDirectChat(
  currentUser: UserProfile,
  targetUser: { uid: string; displayName: string; photoURL: string; role?: UserRole },
): Promise<string> {
  if (currentUser.uid === targetUser.uid) {
    throw new Error('Չես կարող անձնական նամակ գրել ինքդ քեզ');
  }
  const chatId = makeDirectChatId(currentUser.uid, targetUser.uid);
  const chatRef = doc(db, 'directChats', chatId);

  try {
    const existingSnap = await getDoc(chatRef);
    const currentRole: UserRole = currentUser.role === 'founder' ? 'founder' : 'member';
    const targetRole: UserRole = targetUser.role === 'founder' ? 'founder' : 'member';

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as DirectChat;
      // Keep sender's own display details synced cleanly
      if (
        existingData.participantNames[currentUser.uid] !== currentUser.displayName ||
        existingData.participantPhotos[currentUser.uid] !== currentUser.photoURL ||
        existingData.participantRoles[currentUser.uid] !== currentRole
      ) {
        await updateDoc(chatRef, {
          participantNames: {
            ...existingData.participantNames,
            [currentUser.uid]: clampStr(currentUser.displayName, LIMITS.DISPLAY_NAME_MAX),
          },
          participantPhotos: {
            ...existingData.participantPhotos,
            [currentUser.uid]: sanitizeSafeUrl(currentUser.photoURL, LIMITS.PHOTO_URL_MAX),
          },
          participantRoles: {
            ...existingData.participantRoles,
            [currentUser.uid]: currentRole,
          },
          updatedAt: serverTimestamp(),
        });
      }
      return chatId;
    }

    const sortedIds = [currentUser.uid, targetUser.uid].sort();
    await setDoc(chatRef, {
      participantIds: sortedIds,
      participantNames: {
        [currentUser.uid]: clampStr(currentUser.displayName, LIMITS.DISPLAY_NAME_MAX),
        [targetUser.uid]: clampStr(targetUser.displayName, LIMITS.DISPLAY_NAME_MAX),
      },
      participantPhotos: {
        [currentUser.uid]: sanitizeSafeUrl(currentUser.photoURL, LIMITS.PHOTO_URL_MAX),
        [targetUser.uid]: sanitizeSafeUrl(targetUser.photoURL, LIMITS.PHOTO_URL_MAX),
      },
      participantRoles: {
        [currentUser.uid]: currentRole,
        [targetUser.uid]: targetRole,
      },
      lastMessageText: '',
      lastMessageSenderId: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `directChats/${chatId}`);
  }
}

export async function sendDirectMessage(
  chatId: string,
  sender: UserProfile,
  text: string,
  imageUrl = '',
): Promise<void> {
  const cleanText = clampStr(text, LIMITS.MESSAGE_TEXT_MAX);
  const cleanImage = sanitizeSafeUrl(imageUrl, LIMITS.URL_MAX);
  if (!cleanText && !cleanImage) return;

  const messageRef = doc(collection(db, 'directChats', chatId, 'messages'));
  const preview = cleanText
    ? cleanText.slice(0, LIMITS.MESSAGE_PREVIEW_MAX)
    : 'Ուղարկեց լուսանկար';

  try {
    const batch = writeBatch(db);
    batch.set(messageRef, {
      chatId,
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, LIMITS.DISPLAY_NAME_MAX),
      senderPhotoURL: sanitizeSafeUrl(sender.photoURL, LIMITS.PHOTO_URL_MAX),
      text: cleanText,
      imageUrl: cleanImage,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'directChats', chatId), {
      lastMessageText: preview,
      lastMessageSenderId: sender.uid,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `directChats/${chatId}/messages/${messageRef.id}`);
  }
}

export async function deleteDirectMessage(chatId: string, messageId: string): Promise<void> {
  const path = `directChats/${chatId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'directChats', chatId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function sortDirectMessagesAsc(messages: DirectMessage[]): DirectMessage[] {
  return [...messages].sort((a, b) => {
    const ta = a.createdAt ? a.createdAt.toMillis() : Date.now();
    const tb = b.createdAt ? b.createdAt.toMillis() : Date.now();
    return ta - tb;
  });
}

export function sortDirectChatsByActivity(chats: DirectChat[]): DirectChat[] {
  return [...chats].sort((a, b) => {
    const ta = a.lastMessageAt ? a.lastMessageAt.toMillis() : 0;
    const tb = b.lastMessageAt ? b.lastMessageAt.toMillis() : 0;
    return tb - ta;
  });
}

// -------------------------------------------------------------------------
// Friends & Mutual Friend Requests
// -------------------------------------------------------------------------
export function makeFriendRequestId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export async function sendFriendRequest(
  sender: UserProfile,
  receiver: { uid: string; displayName: string; photoURL: string },
): Promise<string> {
  if (sender.uid === receiver.uid) {
    throw new Error('Չես կարող քեզ ընկեր ավելացնել');
  }
  const requestId = makeFriendRequestId(sender.uid, receiver.uid);
  const reqRef = doc(db, 'friendRequests', requestId);

  try {
    const existing = await getDoc(reqRef);
    if (existing.exists()) {
      const data = existing.data() as Omit<FriendRequest, 'id'>;
      if (data.status === 'accepted') return requestId;
      if (data.status === 'pending') return requestId;
      if (data.status === 'declined' && data.senderId === sender.uid) {
        await updateDoc(reqRef, {
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        return requestId;
      }
      // If previously declined when receiver was sender, remove old doc and recreate cleanly
      await deleteDoc(reqRef);
    }

    await setDoc(reqRef, {
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, LIMITS.DISPLAY_NAME_MAX),
      senderPhotoURL: sanitizeSafeUrl(sender.photoURL, LIMITS.PHOTO_URL_MAX),
      receiverId: receiver.uid,
      receiverName: clampStr(receiver.displayName, LIMITS.DISPLAY_NAME_MAX),
      receiverPhotoURL: sanitizeSafeUrl(receiver.photoURL, LIMITS.PHOTO_URL_MAX),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `friendRequests/${requestId}`);
  }
}

export async function acceptFriendRequest(
  request: FriendRequest,
  currentUser: UserProfile,
): Promise<void> {
  const path = `friendRequests/${request.id}`;
  try {
    const senderProfile = await fetchUserProfileById(request.senderId);
    const senderHandle = senderProfile?.handle || makeSafeHandle(request.senderName, request.senderId);
    const senderCity = senderProfile?.city || '';
    const senderRole: UserRole = senderProfile?.role === 'founder' ? 'founder' : 'member';
    const currentRole: UserRole = currentUser.role === 'founder' ? 'founder' : 'member';

    const batch = writeBatch(db);
    batch.update(doc(db, 'friendRequests', request.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });

    // Current user's friends entry (points to sender)
    batch.set(doc(db, 'users', currentUser.uid, 'friends', request.senderId), {
      userId: currentUser.uid,
      friendId: request.senderId,
      displayName: clampStr(senderProfile?.displayName || request.senderName, LIMITS.DISPLAY_NAME_MAX),
      handle: senderHandle,
      photoURL: sanitizeSafeUrl(senderProfile?.photoURL || request.senderPhotoURL, LIMITS.PHOTO_URL_MAX),
      city: clampStr(senderCity, LIMITS.CITY_MAX),
      role: senderRole,
      requestId: request.id,
      createdAt: serverTimestamp(),
    });

    // Sender's friends entry (points to current user)
    batch.set(doc(db, 'users', request.senderId, 'friends', currentUser.uid), {
      userId: request.senderId,
      friendId: currentUser.uid,
      displayName: clampStr(currentUser.displayName, LIMITS.DISPLAY_NAME_MAX),
      handle: currentUser.handle,
      photoURL: sanitizeSafeUrl(currentUser.photoURL, LIMITS.PHOTO_URL_MAX),
      city: clampStr(currentUser.city, LIMITS.CITY_MAX),
      role: currentRole,
      requestId: request.id,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function declineFriendRequest(requestId: string): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'friendRequests', requestId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelFriendRequest(requestId: string): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeFriend(currentUserId: string, friendId: string): Promise<void> {
  const requestId = makeFriendRequestId(currentUserId, friendId);
  const path = `users/${currentUserId}/friends/${friendId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', currentUserId, 'friends', friendId));
    batch.delete(doc(db, 'users', friendId, 'friends', currentUserId));
    batch.delete(doc(db, 'friendRequests', requestId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
