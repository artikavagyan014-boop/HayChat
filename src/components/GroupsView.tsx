import React, { useMemo, useState } from 'react';
import { FileText, Lock, MessageCircle, Plus, Search, Users } from 'lucide-react';
import { GROUP_CATEGORY_LABELS, GROUP_TYPE_LABELS } from '../lib/constants';
import { joinGroup } from '../lib/dataService';
import type { Group, GroupCategory, GroupType, UserGroupRef, UserProfile } from '../types';
import { SafeImage } from './SafeImage';

interface GroupsViewProps {
  currentUser: UserProfile;
  publicGroups: Group[];
  joinedGroups: Group[];
  joinedRefs: UserGroupRef[];
  loading: boolean;
  onCreateGroup: (defaultType?: GroupType) => void;
  onOpenChat: (groupId: string) => void;
  onOpenPostsGroup: (groupId: string) => void;
  onRefreshGroupRefs?: () => void;
}

export const GroupsView: React.FC<GroupsViewProps> = ({
  currentUser,
  publicGroups,
  joinedGroups,
  joinedRefs,
  loading,
  onCreateGroup,
  onOpenChat,
  onOpenPostsGroup,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'joined'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | GroupType>('all');
  const [categoryFilter, setCategoryFilter] = useState<GroupCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const joinedIdSet = useMemo(() => new Set(joinedRefs.map((r) => r.groupId)), [joinedRefs]);

  const list = useMemo(() => {
    const source = filterMode === 'joined' ? joinedGroups : publicGroups;
    const term = search.trim().toLowerCase();
    return source.filter((g) => {
      const gType: GroupType = g.groupType || 'chat';
      if (typeFilter !== 'all' && gType !== typeFilter) return false;
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (!term) return true;
      return g.name.toLowerCase().includes(term) || g.description.toLowerCase().includes(term);
    });
  }, [filterMode, joinedGroups, publicGroups, typeFilter, categoryFilter, search]);

  const openGroupTarget = (group: Group) => {
    if ((group.groupType || 'chat') === 'posts') {
      onOpenPostsGroup(group.id);
    } else {
      onOpenChat(group.id);
    }
  };

  const handleJoin = async (group: Group) => {
    setJoiningId(group.id);
    setError(null);
    try {
      await joinGroup(currentUser, group);
      openGroupTarget(group);
    } catch {
      setError('Չհաջողվեց միանալ խմբին');
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Խմբեր և համայնքներ</h1>
          <p className="text-sm text-[#5B6472] mt-1">
            Միացիր հրապարակումների համայնքներին կամ բացիր չատային խմբեր՝ իրական ժամանակում շփվելու համար։
          </p>
        </div>

        <button
          type="button"
          onClick={() => onCreateGroup(typeFilter === 'chat' ? 'chat' : 'posts')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Ստեղծել խումբ</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#E8EBEF] rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterMode === 'all' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
                }`}
              >
                Բոլոր խմբերը
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('joined')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterMode === 'joined' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
                }`}
              >
                Իմ խմբերը ({joinedGroups.length})
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#E8EBEF] rounded-lg w-fit">
              {(
                [
                  { id: 'all', label: 'Բոլոր տեսակները' },
                  { id: 'posts', label: 'Հրապարակումների' },
                  { id: 'chat', label: 'Չատային' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTypeFilter(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === item.id ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Փնտրել խումբ..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <select
              aria-label="Խմբի թեմա"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as GroupCategory | 'all')}
              className="px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#374151] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
            >
              <option value="all">Բոլոր թեմաները</option>
              {(Object.keys(GROUP_CATEGORY_LABELS) as GroupCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {GROUP_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden animate-pulse">
              <div className="aspect-[16/9] bg-[#E5E7EB]" />
              <div className="p-5 space-y-2.5">
                <div className="h-4 w-2/3 bg-[#E5E7EB] rounded" />
                <div className="h-3 w-full bg-[#F0F2F5] rounded" />
                <div className="h-9 w-full bg-[#E5E7EB] rounded-lg mt-4" />
              </div>
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center">
          <Users className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#111827] mb-1">
            {filterMode === 'joined' ? 'Դեռ ոչ մի խմբի անդամ չես' : 'Խմբեր չգտնվեցին'}
          </h3>
          <p className="text-sm text-[#5B6472] max-w-sm mx-auto mb-5">
            Ստեղծիր հրապարակումների համայնք կամ չատային խումբ՝ ընկերներիդ հետ կիսվելու համար։
          </p>
          <button
            type="button"
            onClick={() => onCreateGroup(typeFilter === 'chat' ? 'chat' : 'posts')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ստեղծել առաջին խումբը</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.map((group) => {
            const isMember = joinedIdSet.has(group.id) || group.creatorId === currentUser.uid;
            const gType: GroupType = group.groupType || 'chat';
            const isPostsGroup = gType === 'posts';
            return (
              <div
                key={group.id}
                className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isMember || !group.isPrivate) openGroupTarget(group);
                  }}
                  className="aspect-[16/9] w-full bg-[#EEF0F4] border-b border-[#F0F2F5] block overflow-hidden cursor-pointer"
                >
                  <SafeImage
                    src={group.coverImageUrl}
                    alt={group.name}
                    className="w-full h-full object-cover"
                    fallbackTitle={group.name}
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5B6472] mb-1.5">
                    <span className={isPostsGroup ? 'text-[#1D4ED8] font-medium' : 'text-[#374151] font-medium'}>
                      {GROUP_TYPE_LABELS[gType]}
                    </span>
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

                  <h3 className="text-base font-semibold text-[#111827] mb-1.5 line-clamp-1">
                    {group.name}
                  </h3>
                  <p className="text-sm text-[#5B6472] line-clamp-2 mb-5 flex-1">
                    {group.description ||
                      (isPostsGroup
                        ? 'Համայնքային էջ՝ գրառումներ ու լուսանկարներ կիսվելու համար։'
                        : 'Բաց քննարկում և խմբային չատ HayChat համայնքում։')}
                  </p>

                  {isMember ? (
                    <button
                      type="button"
                      onClick={() => openGroupTarget(group)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#1D4ED8] text-[#1D4ED8] bg-[#EFF6FF] text-sm font-medium hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      {isPostsGroup ? <FileText className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
                      <span>{isPostsGroup ? 'Բացել էջը' : 'Բացել չատը'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJoin(group)}
                      disabled={joiningId === group.id}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <span>{joiningId === group.id ? 'Միանում է...' : 'Միանալ խմբին'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
