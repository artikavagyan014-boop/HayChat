import React, { useState } from 'react';
import { FileText, Globe, Loader2, Lock, MessageCircle, X } from 'lucide-react';
import { GALLERY_PRESETS, GROUP_CATEGORY_LABELS, LIMITS } from '../lib/constants';
import { createGroup } from '../lib/dataService';
import type { GroupCategory, GroupType, UserProfile } from '../types';
import { PhotoPicker } from './PhotoPicker';

interface CreateGroupModalProps {
  user: UserProfile;
  defaultType?: GroupType;
  onClose: () => void;
  onCreated: (groupId: string, groupType: GroupType) => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  user,
  defaultType = 'posts',
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GroupCategory>('community');
  const [groupType, setGroupType] = useState<GroupType>(defaultType);
  const [coverImageUrl, setCoverImageUrl] = useState<string>(
    () => GALLERY_PRESETS.find((p) => p.id === 'community')?.url || GALLERY_PRESETS[0].url,
  );
  const [isPrivate, setIsPrivate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Խմբի անունը պետք է ունենա առնվազն 2 նիշ');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const groupId = await createGroup(user, {
        name,
        description,
        category,
        coverImageUrl,
        isPrivate,
        groupType,
      });
      onCreated(groupId, groupType);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց ստեղծել խումբը');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto haychat-scroll">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 id="create-group-title" className="text-lg font-semibold text-[#111827]">
            Ստեղծել նոր խումբ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Փակել"
            className="p-2 rounded-lg text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <span className="block text-sm font-medium text-[#111827] mb-2">Խմբի տեսակը</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setGroupType('posts')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  groupType === 'posts'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                  <FileText className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Հրապարակումների</span>
                </div>
                <p className="text-xs text-[#5B6472] mt-1">
                  Առանձին էջ՝ գրառումներ ու լուսանկարներ կիսվելու համար։
                </p>
              </button>

              <button
                type="button"
                onClick={() => setGroupType('chat')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  groupType === 'chat'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                  <MessageCircle className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Չատային</span>
                </div>
                <p className="text-xs text-[#5B6472] mt-1">
                  Իրական ժամանակի խմբային չատ և արագ նամակագրություն։
                </p>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="group-name" className="block text-sm font-medium text-[#111827] mb-1.5">
              Խմբի անվանում
            </label>
            <input
              id="group-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, LIMITS.GROUP_NAME_MAX))}
              placeholder="Օր․ Երևանի լուսանկարիչներ"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="group-desc" className="block text-sm font-medium text-[#111827] mb-1.5">
              Նկարագրություն
            </label>
            <textarea
              id="group-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, LIMITS.GROUP_DESC_MAX))}
              placeholder="Ինչի՞ մասին է այս խումբն ու չատը..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="group-cat" className="block text-sm font-medium text-[#111827] mb-1.5">
                Թեմա
              </label>
              <select
                id="group-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as GroupCategory)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
              >
                {(Object.keys(GROUP_CATEGORY_LABELS) as GroupCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {GROUP_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#111827] mb-1.5">Տեսանելիություն</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F5F7] rounded-lg">
                <button
                  type="button"
                  onClick={() => setIsPrivate(false)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    !isPrivate ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Բաց</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrivate(true)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    isPrivate ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Փակ</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#111827] mb-2">Շապիկի նկար</span>
            <PhotoPicker value={coverImageUrl} onChange={setCoverImageUrl} compact onError={setError} />
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
            >
              Չեղարկել
            </button>
            <button
              type="submit"
              disabled={submitting || name.trim().length < 2}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{groupType === 'posts' ? 'Ստեղծել և բացել էջը' : 'Ստեղծել և բացել չատը'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
