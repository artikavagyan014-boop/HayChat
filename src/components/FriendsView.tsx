import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Loader2,
  MessageCircle,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  fetchAllMembers,
  removeFriend,
  sendFriendRequest,
} from '../lib/dataService';
import type { FriendRequest, UserFriend, UserProfile, UserRole } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';

type FriendsSubTab = 'friends' | 'requests' | 'discover';

interface FriendsViewProps {
  currentUser: UserProfile;
  friends: UserFriend[];
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];
  onMessageUser: (target: { uid: string; displayName: string; photoURL: string; role?: UserRole }) => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  currentUser,
  friends,
  incomingRequests,
  outgoingRequests,
  onMessageUser,
}) => {
  const [subTab, setSubTab] = useState<FriendsSubTab>(
    incomingRequests.length > 0 ? 'requests' : 'friends',
  );
  const [search, setSearch] = useState('');
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true);
    try {
      const list = await fetchAllMembers();
      setMembers(list.filter((m) => m.uid !== currentUser.uid));
    } catch {
      setError('Չհաջողվեց բեռնել օգտատերերի ցանկը');
    } finally {
      setLoadingMembers(false);
    }
  }, [currentUser.uid]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const friendIdSet = useMemo(() => new Set(friends.map((f) => f.friendId)), [friends]);
  const incomingBySender = useMemo(() => {
    const map = new Map<string, FriendRequest>();
    for (const r of incomingRequests) {
      if (r.status === 'pending') map.set(r.senderId, r);
    }
    return map;
  }, [incomingRequests]);
  const outgoingByReceiver = useMemo(() => {
    const map = new Map<string, FriendRequest>();
    for (const r of outgoingRequests) {
      if (r.status === 'pending') map.set(r.receiverId, r);
    }
    return map;
  }, [outgoingRequests]);

  const pendingIncoming = useMemo(
    () => incomingRequests.filter((r) => r.status === 'pending'),
    [incomingRequests],
  );
  const pendingOutgoing = useMemo(
    () => outgoingRequests.filter((r) => r.status === 'pending'),
    [outgoingRequests],
  );

  const q = search.trim().toLowerCase();

  const filteredFriends = useMemo(() => {
    if (!q) return friends;
    return friends.filter(
      (f) =>
        f.displayName.toLowerCase().includes(q) ||
        f.handle.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q),
    );
  }, [friends, q]);

  const filteredMembers = useMemo(() => {
    const sorted = [...members].sort((a, b) => {
      if (a.role === 'founder' && b.role !== 'founder') return -1;
      if (b.role === 'founder' && a.role !== 'founder') return 1;
      return a.displayName.localeCompare(b.displayName);
    });
    if (!q) return sorted;
    return sorted.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.handle.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q),
    );
  }, [members, q]);

  const handleSend = async (target: UserProfile) => {
    setBusyId(target.uid);
    setError(null);
    try {
      await sendFriendRequest(currentUser, {
        uid: target.uid,
        displayName: target.displayName,
        photoURL: target.photoURL,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց ուղարկել հարցումը');
    } finally {
      setBusyId(null);
    }
  };

  const handleAccept = async (req: FriendRequest) => {
    setBusyId(req.id);
    setError(null);
    try {
      await acceptFriendRequest(req, currentUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց ընդունել հարցումը');
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (reqId: string) => {
    setBusyId(reqId);
    setError(null);
    try {
      await declineFriendRequest(reqId);
    } catch {
      setError('Չհաջողվեց մերժել հարցումը');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (reqId: string) => {
    setBusyId(reqId);
    setError(null);
    try {
      await cancelFriendRequest(reqId);
    } catch {
      setError('Չհաջողվեց չեղարկել հարցումը');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (friendId: string) => {
    setBusyId(friendId);
    setError(null);
    try {
      await removeFriend(currentUser.uid, friendId);
      setConfirmRemoveId(null);
    } catch {
      setError('Չհաջողվեց հեռացնել ընկերոջը');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Ընկերներ</h1>
          <p className="text-sm text-[#5B6472] mt-1">
            Գտիր ծանոթների, ուղարկիր ընկերության հարցումներ և շփվիր առանձին նամակներով։
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Փնտրել անուն կամ քաղաք..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E8EBEF] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSubTab('friends')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'friends' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
          }`}
        >
          Իմ ընկերները <span className="tabular-nums">({friends.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('requests')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'requests' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
          }`}
        >
          Հարցումներ{' '}
          <span className={`tabular-nums ${pendingIncoming.length > 0 ? 'text-[#1D4ED8]' : ''}`}>
            ({pendingIncoming.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('discover')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'discover' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
          }`}
        >
          Գտնել մարդկանց
        </button>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-xs underline cursor-pointer">
            Փակել
          </button>
        </div>
      )}

      {/* Tab 1: My Friends */}
      {subTab === 'friends' && (
        filteredFriends.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center space-y-3">
            <Users className="w-8 h-8 text-[#9CA3AF] mx-auto" />
            <h2 className="text-base font-semibold text-[#111827]">
              {friends.length === 0 ? 'Դեռ ավելացված ընկերներ չունես' : 'Համընկնումներ չգտնվեցին'}
            </h2>
            <p className="text-sm text-[#5B6472] max-w-sm mx-auto">
              Բացիր «Գտնել մարդկանց» բաժինը՝ HayChat-ի մյուս անդամներին ընկեր ավելացնելու համար։
            </p>
            <button
              type="button"
              onClick={() => setSubTab('discover')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Գտնել մարդկանց</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredFriends.map((friend) => {
              const confirming = confirmRemoveId === friend.friendId;
              const isBusy = busyId === friend.friendId;
              return (
                <div
                  key={friend.friendId}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={friend.photoURL} name={friend.displayName} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-[#111827] truncate">{friend.displayName}</p>
                        {friend.role === 'founder' && <FounderBadge />}
                      </div>
                      <p className="text-xs text-[#5B6472] truncate">
                        @{friend.handle}
                        {friend.city ? ` · ${friend.city}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleRemove(friend.friendId)}
                          disabled={isBusy}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                        >
                          {isBusy ? '...' : 'Հեռացնել'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="px-2 py-1.5 rounded-lg text-xs text-[#5B6472] hover:bg-[#F4F5F7] cursor-pointer"
                        >
                          Չեղարկել
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onMessageUser({
                              uid: friend.friendId,
                              displayName: friend.displayName,
                              photoURL: friend.photoURL,
                              role: friend.role,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-medium hover:bg-blue-100 transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Գրել</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(friend.friendId)}
                          aria-label="Հեռացնել ընկերներից"
                          title="Հեռացնել ընկերներից"
                          className="p-1.5 rounded-lg text-[#5B6472] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Tab 2: Requests */}
      {subTab === 'requests' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[#111827]">
              Ստացված հարցումներ <span className="tabular-nums text-[#5B6472]">({pendingIncoming.length})</span>
            </h2>
            {pendingIncoming.length === 0 ? (
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 text-center text-sm text-[#5B6472]">
                Նոր մուտքային ընկերության հարցումներ չկան։
              </div>
            ) : (
              <div className="space-y-3">
                {pendingIncoming.map((req) => {
                  const isBusy = busyId === req.id;
                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={req.senderPhotoURL} name={req.senderName} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#111827] truncate">{req.senderName}</p>
                          <p className="text-xs text-[#5B6472]">Ուղարկել է ընկերության հարցում</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleAccept(req)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          <span>Ընդունել</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecline(req.id)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] text-[#5B6472] hover:bg-[#F4F5F7] text-xs font-medium transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Մերժել</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {pendingOutgoing.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#111827]">
                Ուղարկված հարցումներ <span className="tabular-nums text-[#5B6472]">({pendingOutgoing.length})</span>
              </h2>
              <div className="space-y-3">
                {pendingOutgoing.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={req.receiverPhotoURL} name={req.receiverName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111827] truncate">{req.receiverName}</p>
                        <p className="text-xs text-[#5B6472] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Սպասում է պատասխանի
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCancel(req.id)}
                      disabled={busyId === req.id}
                      className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                    >
                      Չեղարկել
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Tab 3: Discover People */}
      {subTab === 'discover' && (
        loadingMembers ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-sm text-[#5B6472] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
            <span>Բեռնվում են օգտատերերը...</span>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-sm text-[#5B6472]">
            {members.length === 0
              ? 'Դեռ այլ գրանցված օգտատերեր չկան։ Երբ ընկերներդ մուտք գործեն HayChat, նրանց կտեսնես այստեղ։'
              : 'Որոնման արդյունքներ չգտնվեցին։'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredMembers.map((member) => {
              const isFriend = friendIdSet.has(member.uid);
              const incomingReq = incomingBySender.get(member.uid);
              const outgoingReq = outgoingByReceiver.get(member.uid);
              const isBusy = busyId === member.uid || (incomingReq && busyId === incomingReq.id) || (outgoingReq && busyId === outgoingReq.id);

              return (
                <div
                  key={member.uid}
                  className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={member.photoURL} name={member.displayName} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-[#111827] truncate">{member.displayName}</p>
                        {member.role === 'founder' && <FounderBadge />}
                      </div>
                      <p className="text-xs text-[#5B6472] truncate">
                        @{member.handle}
                        {member.city ? ` · ${member.city}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isFriend ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Ընկեր</span>
                      </span>
                    ) : incomingReq ? (
                      <button
                        type="button"
                        onClick={() => void handleAccept(incomingReq)}
                        disabled={Boolean(isBusy)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Ընդունել</span>
                      </button>
                    ) : outgoingReq ? (
                      <button
                        type="button"
                        onClick={() => void handleCancel(outgoingReq.id)}
                        disabled={Boolean(isBusy)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Ուղարկված</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleSend(member)}
                        disabled={Boolean(isBusy)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                        <span>Ավելացնել</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
};
