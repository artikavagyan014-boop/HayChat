import React from 'react';
import { Home, MessageCircle, PenSquare, Shield, User, UserPlus, Users } from 'lucide-react';
import type { AppTab } from '../types';
import { HayChatLogo } from './HayChatLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onNewPost: () => void;
  isFounder?: boolean;
  pendingFriendRequests?: number;
}

const BASE_NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'feed', label: 'Լրահոս', icon: Home },
  { id: 'friends', label: 'Ընկերներ', icon: UserPlus },
  { id: 'groups', label: 'Խմբեր', icon: Users },
  { id: 'chat', label: 'Չատեր', icon: MessageCircle },
  { id: 'profile', label: 'Պրոֆիլ', icon: User },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onNewPost,
  isFounder = false,
  pendingFriendRequests = 0,
}) => {
  const desktopNavItems = isFounder
    ? [...BASE_NAV_ITEMS, { id: 'admin' as AppTab, label: 'Կառավարում', icon: Shield }]
    : BASE_NAV_ITEMS;

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand icon & wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('feed')}
            className="shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] rounded-lg"
          >
            <HayChatLogo size={32} />
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav aria-label="Հիմնական նավիգացիա" className="hidden md:flex items-center gap-6">
            {desktopNavItems.map((item) => {
              const active = activeTab === item.id;
              const showCount = item.id === 'friends' && pendingFriendRequests > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    active ? 'text-[#1D4ED8] font-semibold' : 'text-[#5B6472] hover:text-[#111827]'
                  }`}
                >
                  <span>{item.label}</span>
                  {showCount && (
                    <span className="ml-1 tabular-nums text-xs font-semibold text-[#1D4ED8]">
                      ({pendingFriendRequests})
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1D4ED8] rounded-t-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install PWA (when supported) + single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={onNewPost}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <PenSquare className="w-4 h-4 shrink-0" />
              <span>Նոր գրառում</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab navigation (<= 56px, fixed 5 clean columns) */}
      <nav
        aria-label="Բջջային նավիգացիա"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E7EB] h-14 grid grid-cols-5"
      >
        {BASE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showDot = item.id === 'friends' && pendingFriendRequests > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#1D4ED8]' : 'text-[#5B6472]'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {showDot && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#1D4ED8] ring-2 ring-white absolute -top-0.5 -right-0.5"
                  />
                )}
              </span>
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
