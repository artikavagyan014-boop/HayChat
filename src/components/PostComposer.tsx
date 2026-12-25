import React, { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { LIMITS, POST_CATEGORY_LABELS } from '../lib/constants';
import { createPost } from '../lib/dataService';
import type { PostCategory, UserGroupRef, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { PhotoPicker } from './PhotoPicker';

interface PostComposerProps {
  user: UserProfile;
  joinedGroups: UserGroupRef[];
  defaultGroupId?: string;
  defaultGroupName?: string;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onCreated?: () => void;
}

export const PostComposer: React.FC<PostComposerProps> = ({
  user,
  joinedGroups,
  defaultGroupId = '',
  defaultGroupName = '',
  inputRef,
  onCreated,
}) => {
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [category, setCategory] = useState<PostCategory>('general');
  const [selectedGroupId, setSelectedGroupId] = useState(defaultGroupId);
  const [showPhotoTools, setShowPhotoTools] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publicJoinedGroups = joinedGroups.filter((g) => !g.isPrivate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !imageUrl.trim()) {
      setError('Գրիր տեքստ կամ կցիր լուսանկար');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const targetGroup = publicJoinedGroups.find((g) => g.groupId === selectedGroupId);
      const finalGroupId = defaultGroupId || targetGroup?.groupId || '';
      const finalGroupName = defaultGroupId
        ? defaultGroupName || targetGroup?.groupName || ''
        : targetGroup?.groupName || '';
      await createPost(user, {
        content,
        imageUrl,
        category: imageUrl && category === 'general' ? 'photo' : category,
        groupId: finalGroupId,
        groupName: finalGroupName,
      });
      setContent('');
      setImageUrl('');
      setCategory('general');
      setShowPhotoTools(false);
      onCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց հրապարակել գրառումը');
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = (content.trim().length > 0 || imageUrl.trim().length > 0) && !submitting;

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-start gap-3">
        <Avatar src={user.photoURL} name={user.displayName} size="md" />
        <div className="flex-1 min-w-0">
          <textarea
            ref={inputRef}
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, LIMITS.POST_CONTENT_MAX))}
            placeholder={`Ի՞նչ նորություն կա, ${user.displayName.split(' ')[0]}։`}
            rows={content.length > 100 || showPhotoTools ? 3 : 2}
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#111827] placeholder:text-[#8A94A6] focus:outline-none"
          />
        </div>
      </div>

      {(showPhotoTools || imageUrl) && (
        <div className="pt-2 border-t border-[#F0F2F5]">
          <PhotoPicker
            value={imageUrl}
            onChange={(url) => {
              setImageUrl(url);
              if (url && category === 'general') setCategory('photo');
            }}
            onError={(msg) => setError(msg)}
          />
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPhotoTools((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showPhotoTools || imageUrl
                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                : 'bg-[#F4F5F7] text-[#374151] hover:bg-[#E5E7EB]'
            }`}
          >
            {showPhotoTools || imageUrl ? 'Լուսանկար կցված է' : '+ Լուսանկար'}
          </button>

          <select
            aria-label="Կատեգորիա"
            value={category}
            onChange={(e) => setCategory(e.target.value as PostCategory)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
          >
            {(Object.keys(POST_CATEGORY_LABELS) as PostCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {POST_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          {!defaultGroupId && publicJoinedGroups.length > 0 && (
            <select
              aria-label="Խումբ"
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151] focus:outline-none focus:border-[#1D4ED8] max-w-[160px] truncate cursor-pointer"
            >
              <option value="">Ընդհանուր լրահոս</option>
              {publicJoinedGroups.map((g) => (
                <option key={g.groupId} value={g.groupId}>
                  {g.groupName}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {content.length > 0 && (
            <span className="text-xs text-[#5B6472] tabular-nums">
              {content.length}/{LIMITS.POST_CONTENT_MAX}
            </span>
          )}
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>Հրապարակել</span>
          </button>
        </div>
      </div>
    </form>
  );
};
