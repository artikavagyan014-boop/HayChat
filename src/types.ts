import type { Timestamp } from 'firebase/firestore';

export type PostCategory = 'general' | 'photo' | 'story' | 'event' | 'question';
export type PostVisibility = 'public' | 'group';
export type GroupCategory = 'community' | 'tech' | 'travel' | 'culture' | 'sports' | 'study' | 'other';
export type GroupType = 'chat' | 'posts';
export type MemberRole = 'admin' | 'member';
export type UserRole = 'founder' | 'member';
export type AppTab = 'feed' | 'friends' | 'groups' | 'chat' | 'profile' | 'admin';
export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  photoURL: string;
  coverPhotoURL?: string;
  bio: string;
  city: string;
  role?: UserRole;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserGroupRef {
  userId: string;
  groupId: string;
  groupName: string;
  coverImageUrl: string;
  isPrivate: boolean;
  groupType?: GroupType;
  role: MemberRole;
  joinedAt: Timestamp | null;
}

export interface UserFriend {
  userId: string;
  friendId: string;
  displayName: string;
  handle: string;
  photoURL: string;
  city: string;
  role: UserRole;
  requestId: string;
  createdAt: Timestamp | null;
}

export interface FriendRequest {
  id: string;
  senderId: string;
  senderName: string;
  senderPhotoURL: string;
  receiverId: string;
  receiverName: string;
  receiverPhotoURL: string;
  status: FriendRequestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoURL: string;
  content: string;
  imageUrl: string;
  category: PostCategory;
  visibility: PostVisibility;
  groupId: string;
  groupName: string;
  likesCount: number;
  commentsCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhotoURL: string;
  text: string;
  createdAt: Timestamp | null;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  category: GroupCategory;
  coverImageUrl: string;
  creatorId: string;
  creatorName: string;
  isPrivate: boolean;
  groupType?: GroupType;
  memberCount: number;
  lastMessageText: string;
  lastMessageSenderName: string;
  lastMessageAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GroupMember {
  userId: string;
  groupId: string;
  displayName: string;
  photoURL: string;
  role: MemberRole;
  joinedAt: Timestamp | null;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderPhotoURL: string;
  text: string;
  imageUrl: string;
  createdAt: Timestamp | null;
}

export interface DirectChat {
  id: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  participantPhotos: Record<string, string>;
  participantRoles: Record<string, UserRole>;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DirectMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderPhotoURL: string;
  text: string;
  imageUrl: string;
  createdAt: Timestamp | null;
}
