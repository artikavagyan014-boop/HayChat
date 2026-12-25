import React, { useState } from 'react';
import { Heart, Loader2, MessageCircle, MessageSquare, Pencil, Send, Trash2, UserPlus, X } from 'lucide-react';
import { formatRelativeTime, LIMITS, POST_CATEGORY_LABELS } from '../lib/constants';
import {
  addPostComment,
  deletePost,
  deletePostComment,
  fetchPostComments,
  togglePostLike,
  updatePost,
} from '../lib/dataService';
import type { Post, PostCategory, PostComment, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { PhotoPicker } from './PhotoPicker';
import { SafeImage } from './SafeImage';

interface PostCardProps {
  post: Post;
  currentUser: UserProfile;
  isLiked: boolean;
  onLikeToggled: (postId: string, nextLiked: boolean) => void;
  onOpenGroup?: (groupId: string) => void;
  onOpenLightbox?: (url: string, caption: string) => void;
  onMessageAuthor?: (target: { uid: string; displayName: string; photoURL: string }) => void;
  isAuthorFounder?: boolean;
  isFriend?: boolean;
  friendPending?: boolean;
  onAddFriend?: (target: { uid: string; displayName: string; photoURL: string }) => void;
  onDeleted?: (postId: string) => void;
  onUpdated?: (updated: Post) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  currentUser,
  isLiked,
  onLikeToggled,
  onOpenGroup,
  onOpenLightbox,
  onMessageAuthor,
  isAuthorFounder = false,
  isFriend = false,
  friendPending = false,
  onAddFriend,
  onDeleted,
  onUpdated,
}) => {
  const isAuthor = post.authorId === currentUser.uid;
  const isFounder = currentUser.role === 'founder';
  const canDeletePost = isAuthor || isFounder;
  const [likePending, setLikePending] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editImageUrl, setEditImageUrl] = useState(post.imageUrl);
  const [editCategory, setEditCategory] = useState<PostCategory>(post.category);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggleLike = async () => {
    if (likePending) return;
    setLikePending(true);
    setError(null);
    const nextLiked = !isLiked;
    onLikeToggled(post.id, nextLiked);
    try {
      await togglePostLike(post.id, currentUser.uid, isLiked);
    } catch {
      onLikeToggled(post.id, isLiked);
      setError('Չհաջողվեց պահպանել հավանումը');
    } finally {
      setLikePending(false);
    }
  };

  const handleToggleComments = async () => {
    const nextOpen = !showComments;
    setShowComments(nextOpen);
    if (nextOpen) {
      setLoadingComments(true);
      setError(null);
      try {
        const list = await fetchPostComments(post.id);
        setComments(list);
      } catch {
        setError('Չհաջողվեց բեռնել մեկնաբանությունները');
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean || sendingComment) return;
    setSendingComment(true);
    setError(null);
    try {
      await addPostComment(post.id, currentUser, clean);
      setCommentText('');
      const refreshed = await fetchPostComments(post.id);
      setComments(refreshed);
    } catch {
      setError('Չհաջողվեց ուղարկել մեկնաբանությունը');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deletePostComment(post.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch {
      setError('Չհաջողվեց ջնջել մեկնաբանությունը');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingEdit) return;
    setSavingEdit(true);
    setError(null);
    try {
      await updatePost(post.id, {
        content: editContent,
        imageUrl: editImageUrl,
        category: editCategory,
      });
      onUpdated?.({
        ...post,
        content: editContent.trim().slice(0, LIMITS.POST_CONTENT_MAX),
        imageUrl: editImageUrl.trim(),
        category: editCategory,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել փոփոխությունը');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deletePost(post.id);
      onDeleted?.(post.id);
    } catch {
      setError('Չհաջողվեց ջնջել գրառումը');
      setDeleting(false);
    }
  };

  return (
    <article className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar src={post.authorPhotoURL} name={post.authorName} size="md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111827] truncate">{post.authorName}</span>
              {isAuthorFounder && <FounderBadge />}
              {post.groupId && post.groupName && (
                <>
                  <span className="text-xs text-[#9CA3AF]" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenGroup?.(post.groupId)}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline truncate max-w-[200px] cursor-pointer"
                  >
                    {post.groupName}
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#5B6472] mt-0.5">
              <span className="tabular-nums">{formatRelativeTime(post.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>{POST_CATEGORY_LABELS[post.category]}</span>
            </div>
          </div>
        </div>

        {canDeletePost && !editing && (
          <div className="flex items-center gap-1 shrink-0">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDeletePost}
                  disabled={deleting}
                  className="px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors cursor-pointer"
                >
                  {deleting ? '...' : 'Ջնջել'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 rounded-md text-xs text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                >
                  Չեղարկել
                </button>
              </div>
            ) : (
              <>
                {isAuthor && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditContent(post.content);
                      setEditImageUrl(post.imageUrl);
                      setEditCategory(post.category);
                      setEditing(true);
                    }}
                    aria-label="Խմբագրել գրառումը"
                    className="p-2 rounded-lg text-[#5B6472] hover:text-[#111827] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Ջնջել գրառումը"
                  className="p-2 rounded-lg text-[#5B6472] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Body or inline editor */}
      {editing ? (
        <form onSubmit={handleSaveEdit} className="px-4 sm:px-5 pb-4 space-y-3">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value.slice(0, LIMITS.POST_CONTENT_MAX))}
            rows={3}
            className="w-full rounded-lg border border-[#E5E7EB] p-3 text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8] resize-none"
          />
          <PhotoPicker value={editImageUrl} onChange={setEditImageUrl} compact onError={setError} />
          <div className="flex items-center justify-between gap-2 pt-1">
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as PostCategory)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151]"
            >
              {(Object.keys(POST_CATEGORY_LABELS) as PostCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {POST_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
              >
                Չեղարկել
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {savingEdit ? 'Պահպանվում է...' : 'Պահպանել'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          {post.content && (
            <p className="px-4 sm:px-5 pb-3 text-[15px] leading-relaxed text-[#111827] whitespace-pre-wrap break-words">
              {post.content}
            </p>
          )}
          {post.imageUrl && (
            <div className="w-full bg-[#F4F5F7] border-y border-[#F0F2F5]">
              <SafeImage
                src={post.imageUrl}
                alt={post.content ? post.content.slice(0, 80) : `${post.authorName}-ի լուսանկար`}
                onClick={() => onOpenLightbox?.(post.imageUrl, post.content || post.authorName)}
                className="w-full max-h-[540px] object-cover cursor-zoom-in"
              />
            </div>
          )}
        </>
      )}

      {error && <p className="px-4 sm:px-5 pt-2 text-xs text-red-600">{error}</p>}

      {/* Footer Actions */}
      <div className="px-4 sm:px-5 py-3 flex items-center justify-between border-t border-[#F0F2F5]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={likePending}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              isLiked ? 'text-rose-600 bg-rose-50' : 'text-[#5B6472] hover:text-[#111827] hover:bg-[#F4F5F7]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            <span>Հավանել</span>
            <span className="tabular-nums text-xs opacity-90">{post.likesCount}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleComments}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              showComments
                ? 'text-[#1D4ED8] bg-[#EFF6FF]'
                : 'text-[#5B6472] hover:text-[#111827] hover:bg-[#F4F5F7]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Մեկնաբանել</span>
            <span className="tabular-nums text-xs opacity-90">{post.commentsCount}</span>
          </button>
        </div>

        {!isAuthor && (onAddFriend || onMessageAuthor) && (
          <div className="flex items-center gap-1 shrink-0">
            {onAddFriend && !isFriend && !friendPending && (
              <button
                type="button"
                onClick={() =>
                  onAddFriend({
                    uid: post.authorId,
                    displayName: post.authorName,
                    photoURL: post.authorPhotoURL,
                  })
                }
                aria-label="Ավելացնել ընկեր"
                title="Ավելացնել ընկեր"
                className="inline-flex items-center justify-center p-1.5 rounded-lg text-[#5B6472] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            )}
            {onMessageAuthor && (
              <button
                type="button"
                onClick={() =>
                  onMessageAuthor({
                    uid: post.authorId,
                    displayName: post.authorName,
                    photoURL: post.authorPhotoURL,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Գրել</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Expandable Comments */}
      {showComments && (
        <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[#F0F2F5] bg-[#FAFBFC] space-y-3">
          {loadingComments ? (
            <div className="flex items-center gap-2 text-xs text-[#5B6472] py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Բեռնվում են մեկնաբանությունները...</span>
            </div>
          ) : comments.length === 0 ? (
            <p className="text-xs text-[#5B6472] py-1">Դեռ մեկնաբանություններ չկան։ Եղիր առաջինը։</p>
          ) : (
            <ul className="space-y-2.5">
              {comments.map((comment) => {
                const canDelete =
                  comment.authorId === currentUser.uid || post.authorId === currentUser.uid || isFounder;
                return (
                  <li key={comment.id} className="flex items-start gap-2.5 group">
                    <Avatar src={comment.authorPhotoURL} name={comment.authorName} size="xs" className="mt-0.5" />
                    <div className="flex-1 min-w-0 bg-white border border-[#E5E7EB] rounded-xl px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-[#111827] truncate">
                            {comment.authorName}
                          </span>
                          <span className="text-[11px] text-[#9CA3AF] tabular-nums shrink-0">
                            {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(comment.id)}
                            aria-label="Ջնջել մեկնաբանությունը"
                            className="text-[#9CA3AF] hover:text-red-600 opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-[#1F2937] mt-0.5 whitespace-pre-wrap break-words">
                        {comment.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-1">
            <Avatar src={currentUser.photoURL} name={currentUser.displayName} size="xs" />
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value.slice(0, LIMITS.COMMENT_TEXT_MAX))}
              placeholder="Գրիր մեկնաբանություն..."
              className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827] placeholder:text-[#8A94A6] focus:outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={!commentText.trim() || sendingComment}
              aria-label="Ուղարկել մեկնաբանությունը"
              className="p-2 rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors disabled:opacity-45 shrink-0 cursor-pointer"
            >
              {sendingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </div>
      )}
    </article>
  );
};
