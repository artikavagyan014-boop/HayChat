import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Heart,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import {
  formatRelativeTime,
  GROUP_CATEGORY_LABELS,
  GROUP_TYPE_LABELS,
  POST_CATEGORY_LABELS,
  SPECIAL_OWNER_COVER,
} from '../lib/constants';
import {
  cleanupStarterSamples,
  deleteGroupByFounder,
  deletePost,
  fetchAllMembers,
  isStarterGroup,
  isStarterPostContent,
} from '../lib/dataService';
import type { Group, Post, UserProfile, UserRole } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { SafeImage } from './SafeImage';

type AdminTab = 'members' | 'posts' | 'groups';

interface AdminPanelProps {
  currentUser: UserProfile;
  posts: Post[];
  publicGroups: Group[];
  onMessageUser: (target: { uid: string; displayName: string; photoURL: string; role?: UserRole }) => void;
  onOpenGroup: (groupId: string) => void;
  onCreateGroup: () => void;
  onOpenProfile: () => void;
  onOpenLightbox: (url: string, caption: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  posts,
  publicGroups,
  onMessageUser,
  onOpenGroup,
  onCreateGroup,
  onOpenProfile,
  onOpenLightbox,
}) => {
  const [subTab, setSubTab] = useState<AdminTab>('members');
  const [search, setSearch] = useState('');
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMembers = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoadingMembers(true);
    setError(null);
    try {
      const list = await fetchAllMembers();
      list.sort((a, b) => {
        if (a.role === 'founder' && b.role !== 'founder') return -1;
        if (b.role === 'founder' && a.role !== 'founder') return 1;
        const ta = a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
      setMembers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց բեռնել օգտատերերի ցանկը');
    } finally {
      setLoadingMembers(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser.role !== 'founder') return;
    void loadMembers(false);
  }, [currentUser.role, loadMembers]);

  const totalLikes = useMemo(
    () => posts.reduce((acc, post) => acc + (post.likesCount || 0), 0),
    [posts],
  );

  const starterCounts = useMemo(() => {
    const starterPosts = posts.filter((p) => isStarterPostContent(p.content || '')).length;
    const starterGroups = publicGroups.filter((g) =>
      isStarterGroup({ name: g.name || '', description: g.description || '' }),
    ).length;
    return { starterPosts, starterGroups, total: starterPosts + starterGroups };
  }, [posts, publicGroups]);

  const normalizedQuery = search.trim().toLowerCase();

  const filteredMembers = useMemo(() => {
    if (!normalizedQuery) return members;
    return members.filter((m) =>
      m.displayName.toLowerCase().includes(normalizedQuery) ||
      m.handle.toLowerCase().includes(normalizedQuery) ||
      m.city.toLowerCase().includes(normalizedQuery),
    );
  }, [members, normalizedQuery]);

  const filteredPosts = useMemo(() => {
    if (!normalizedQuery) return posts;
    return posts.filter((p) =>
      p.content.toLowerCase().includes(normalizedQuery) ||
      p.authorName.toLowerCase().includes(normalizedQuery) ||
      POST_CATEGORY_LABELS[p.category].toLowerCase().includes(normalizedQuery),
    );
  }, [posts, normalizedQuery]);

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return publicGroups;
    return publicGroups.filter((g) =>
      g.name.toLowerCase().includes(normalizedQuery) ||
      g.description.toLowerCase().includes(normalizedQuery) ||
      g.creatorName.toLowerCase().includes(normalizedQuery) ||
      GROUP_CATEGORY_LABELS[g.category].toLowerCase().includes(normalizedQuery),
    );
  }, [publicGroups, normalizedQuery]);

  const handleDeletePost = async (postId: string) => {
    setBusyId(postId);
    setError(null);
    setNotice(null);
    try {
      await deletePost(postId);
      setConfirmDeletePostId(null);
      setNotice('Գրառումը հեռացվել է լրահոսից։');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց ջնջել գրառումը');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    setBusyId(groupId);
    setError(null);
    setNotice(null);
    try {
      await deleteGroupByFounder(groupId, currentUser.uid);
      setConfirmDeleteGroupId(null);
      setNotice('Խումբը հեռացվել է հարթակից։');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց ջնջել խումբը');
    } finally {
      setBusyId(null);
    }
  };

  const handleCleanupStarters = async () => {
    setBusyId('__cleanup__');
    setError(null);
    setNotice(null);
    try {
      const result = await cleanupStarterSamples(currentUser);
      setNotice(
        `Մաքրվեցին ավտոմատ ստեղծած գրառումներն ու խմբերը (${result.deletedPosts} գրառում, ${result.deletedGroups} խումբ)։`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց մաքրել օրինակ գրառումներն ու խմբերը');
    } finally {
      setBusyId(null);
    }
  };

  if (currentUser.role !== 'founder') {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-2">
        <Shield className="w-7 h-7 text-[#5B6472] mx-auto" />
        <h1 className="text-base font-semibold text-[#111827]">Մուտքը սահմանափակված է</h1>
        <p className="text-sm text-[#5B6472]">Այս վահանակը հասանելի է միայն HayChat-ի հիմնադիր օգտահաշվին։</p>
      </div>
    );
  }

  const heroBanner = currentUser.coverPhotoURL || SPECIAL_OWNER_COVER;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E5E7EB] bg-[#0F172A]">
        <div className="relative h-36 sm:h-44 w-full">
          <SafeImage
            src={heroBanner}
            alt="HayChat կառավարման վահանակի ետնանկար"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/90 via-[#0F172A]/70 to-[#0F172A]/40" />

          <div className="absolute inset-0 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="rounded-full ring-2 ring-white/80 bg-white shrink-0">
                <Avatar src={currentUser.photoURL} name={currentUser.displayName} size="lg" />
              </div>
              <div className="min-w-0 text-white">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight">Կառավարման վահանակ</h1>
                  <FounderBadge />
                </div>
                <p className="text-xs sm:text-sm text-white/80 mt-0.5 truncate">
                  {currentUser.displayName} · Համայնքի, գրառումների և խմբերի վերահսկողություն
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenProfile}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/95 hover:bg-white text-[#111827] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Բացել պրոֆիլը</span>
              </button>
              <button
                type="button"
                onClick={() => void loadMembers(true)}
                disabled={refreshing}
                aria-label="Թարմացնել տվյալները"
                className="inline-flex items-center justify-center p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Real-time KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Գրանցված անդամներ', value: loadingMembers ? '—' : members.length, icon: Users },
          { label: 'Հրապարակումներ', value: posts.length, icon: FileText },
          { label: 'Բաց խմբեր', value: publicGroups.length, icon: MessageCircle },
          { label: 'Հավանումներ', value: totalLikes, icon: Heart },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-[#5B6472]">{stat.label}</p>
                <p className="text-2xl font-bold text-[#111827] mt-1 tabular-nums">{stat.value}</p>
              </div>
              <div className="p-2 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </section>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-medium underline shrink-0 cursor-pointer"
          >
            Փակել
          </button>
        </div>
      )}

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline shrink-0 cursor-pointer"
          >
            Փակել
          </button>
        </div>
      )}

      {starterCounts.total > 0 && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="tabular-nums">
            Հայտնաբերվել են ավտոմատ ստեղծած օրինակներ՝ {starterCounts.starterPosts} գրառում, {starterCounts.starterGroups} խումբ։
          </span>
          <button
            type="button"
            onClick={() => void handleCleanupStarters()}
            disabled={busyId === '__cleanup__'}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-medium hover:bg-amber-800 transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
          >
            {busyId === '__cleanup__' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Մաքրել հիմա</span>
          </button>
        </div>
      )}

      {/* Management Surface */}
      <section className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {/* Controls Toolbar */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E5E7EB] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F4F5F7] w-fit">
            {(
              [
                { id: 'members', label: 'Օգտատերեր', count: members.length },
                { id: 'posts', label: 'Գրառումներ', count: posts.length },
                { id: 'groups', label: 'Խմբեր', count: publicGroups.length },
              ] as const
            ).map((tab) => {
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSubTab(tab.id);
                    setConfirmDeletePostId(null);
                    setConfirmDeleteGroupId(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#5B6472] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}{' '}
                  <span className="tabular-nums text-[#5B6472] font-medium ml-0.5">({tab.count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 flex-1 md:flex-initial md:justify-end">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Որոնել..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1D4ED8] bg-[#F9FAFB] focus:bg-white"
              />
            </div>

            {subTab === 'groups' && (
              <button
                type="button"
                onClick={onCreateGroup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Նոր խումբ</span>
              </button>
            )}
          </div>
        </div>

        {/* Members Table */}
        {subTab === 'members' && (
          loadingMembers ? (
            <div className="p-10 text-center text-sm text-[#5B6472] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
              <span>Բեռնվում են օգտատերերը...</span>
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5B6472]">Համընկնող օգտատերեր չեն գտնվել։</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase tracking-wide text-[#5B6472]">
                    <th className="py-3 px-6">Անդամ</th>
                    <th className="py-3 px-4">Օգտանուն</th>
                    <th className="py-3 px-4">Քաղաք</th>
                    <th className="py-3 px-4">Դեր</th>
                    <th className="py-3 px-6 text-right">Գործողություն</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F5] text-sm">
                  {filteredMembers.map((member) => {
                    const isSelf = member.uid === currentUser.uid;
                    return (
                      <tr key={member.uid} className="hover:bg-[#F9FAFB]/70 transition-colors">
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3">
                            <Avatar src={member.photoURL} name={member.displayName} size="sm" />
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-medium text-[#111827] truncate">{member.displayName}</span>
                              {member.role === 'founder' && <FounderBadge />}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#5B6472]">@{member.handle}</td>
                        <td className="py-3.5 px-4 text-[#5B6472]">{member.city || '—'}</td>
                        <td className="py-3.5 px-4 text-[#374151] font-medium">
                          {member.role === 'founder' ? 'Հիմնադիր' : 'Անդամ'}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {isSelf ? (
                            <span className="text-xs text-[#9CA3AF]">Դուք</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onMessageUser({
                                  uid: member.uid,
                                  displayName: member.displayName,
                                  photoURL: member.photoURL,
                                  role: member.role,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#111827] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-blue-200 transition-colors cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Գրել</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Posts Moderation List */}
        {subTab === 'posts' && (
          filteredPosts.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5B6472]">Գրառումներ չեն գտնվել։</div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {filteredPosts.map((post) => {
                const confirming = confirmDeletePostId === post.id;
                const isBusy = busyId === post.id;
                return (
                  <li
                    key={post.id}
                    className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]/70 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#EEF0F4] border border-[#E5E7EB] shrink-0 flex items-center justify-center">
                        {post.imageUrl ? (
                          <SafeImage
                            src={post.imageUrl}
                            alt="Գրառման նկար"
                            onClick={() => onOpenLightbox(post.imageUrl, post.authorName)}
                            className="w-full h-full object-cover cursor-zoom-in"
                          />
                        ) : (
                          <FileText className="w-4 h-4 text-[#9CA3AF]" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B6472]">
                          <span className="font-semibold text-[#111827]">{post.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{POST_CATEGORY_LABELS[post.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(post.createdAt)}</span>
                        </div>
                        <p className="text-sm text-[#374151] mt-1 line-clamp-2">
                          {post.content || 'Լուսանկարային գրառում'}
                        </p>
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-[#5B6472] tabular-nums">
                          <span>{post.likesCount} հավանում</span>
                          <span aria-hidden="true">·</span>
                          <span>{post.commentsCount} մեկնաբանություն</span>
                          {post.groupName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{post.groupName}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 shrink-0">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(null)}
                            disabled={isBusy}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#5B6472] hover:bg-[#E5E7EB] transition-colors cursor-pointer"
                          >
                            Չեղարկել
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(post.id)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Հաստատել</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePostId(post.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Ջնջել</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        )}

        {/* Groups Moderation List */}
        {subTab === 'groups' && (
          filteredGroups.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#5B6472]">Բաց խմբեր չեն գտնվել։</div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {filteredGroups.map((group) => {
                const confirming = confirmDeleteGroupId === group.id;
                const isBusy = busyId === group.id;
                return (
                  <li
                    key={group.id}
                    className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]/70 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#EEF0F4] border border-[#E5E7EB] shrink-0">
                        <SafeImage
                          src={group.coverImageUrl}
                          alt={group.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#111827] truncate">{group.name}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B6472] mt-0.5 tabular-nums">
                          <span className={(group.groupType || 'chat') === 'posts' ? 'text-[#1D4ED8] font-medium' : 'font-medium text-[#374151]'}>
                            {GROUP_TYPE_LABELS[group.groupType || 'chat']}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{GROUP_CATEGORY_LABELS[group.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{group.memberCount} անդամ</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">Հիմնող՝ {group.creatorName}</span>
                        </div>
                        {group.description && (
                          <p className="text-xs text-[#5B6472] mt-1 line-clamp-1">{group.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenGroup(group.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#111827] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-blue-200 transition-colors cursor-pointer"
                      >
                        {(group.groupType || 'chat') === 'posts' ? (
                          <FileText className="w-3.5 h-3.5" />
                        ) : (
                          <MessageCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{(group.groupType || 'chat') === 'posts' ? 'Բացել էջը' : 'Բացել չատը'}</span>
                      </button>

                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGroupId(null)}
                            disabled={isBusy}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#5B6472] hover:bg-[#E5E7EB] transition-colors cursor-pointer"
                          >
                            Չեղարկել
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteGroup(group.id)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Հաստատել</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGroupId(group.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Ջնջել</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        )}
      </section>
    </div>
  );
};
