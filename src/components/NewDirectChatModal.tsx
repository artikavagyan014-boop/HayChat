import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, MessageCircle, Search, X } from 'lucide-react';
import { fetchAllMembers } from '../lib/dataService';
import type { UserProfile } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';

interface NewDirectChatModalProps {
  currentUser: UserProfile;
  onClose: () => void;
  onSelectUser: (target: UserProfile) => void;
}

export const NewDirectChatModal: React.FC<NewDirectChatModalProps> = ({
  currentUser,
  onClose,
  onSelectUser,
}) => {
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAllMembers()
      .then((list) => {
        if (active) {
          setMembers(list.filter((m) => m.uid !== currentUser.uid));
        }
      })
      .catch(() => {
        if (active) setError('Չհաջողվեց բեռնել օգտատերերի ցանկը');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser.uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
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
  }, [members, search]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-dm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-md max-h-[82vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
          <h2 id="new-dm-title" className="text-base font-semibold text-[#111827]">
            Նոր անձնական նամակ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Փակել"
            className="p-1.5 rounded-lg text-[#5B6472] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-[#F0F2F5] shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Փնտրել HayChat անդամի..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-sm text-[#111827] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto haychat-scroll p-2">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#5B6472]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Բեռնվում է...</span>
            </div>
          ) : error ? (
            <p className="text-sm text-red-600 text-center py-8 px-4">{error}</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-[#5B6472] text-center py-10 px-4">
              {members.length === 0
                ? 'Դեռ այլ գրանցված օգտատերեր չկան։ Երբ ընկերներդ մուտք գործեն HayChat, նրանց կտեսնես այստեղ։'
                : 'Արդյունքներ չգտնվեցին։'}
            </p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((member) => (
                <li key={member.uid}>
                  <button
                    type="button"
                    onClick={() => onSelectUser(member)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F4F5F7] transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={member.photoURL} name={member.displayName} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-[#111827] truncate">
                            {member.displayName}
                          </span>
                          {member.role === 'founder' && <FounderBadge />}
                        </div>
                        <p className="text-xs text-[#5B6472] truncate">
                          @{member.handle}
                          {member.city ? ` · ${member.city}` : ''}
                        </p>
                      </div>
                    </div>
                    <MessageCircle className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
