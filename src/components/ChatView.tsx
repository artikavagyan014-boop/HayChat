import React from 'react';
import { Lock, MessageCircle, Plus, UserPlus, Users } from 'lucide-react';
import { formatRelativeTime } from '../lib/constants';
import type { DirectChat, Group, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { DirectChatRoom } from './DirectChatRoom';
import { FounderBadge } from './FounderBadge';
import { GroupChatRoom } from './GroupChatRoom';
import { SafeImage } from './SafeImage';

export type ChatSelection =
  | { type: 'group'; id: string }
  | { type: 'direct'; id: string }
  | null;

interface ChatViewProps {
  currentUser: UserProfile;
  joinedGroups: Group[];
  directChats: DirectChat[];
  chatTab: 'direct' | 'groups';
  onChangeChatTab: (tab: 'direct' | 'groups') => void;
  selection: ChatSelection;
  onSelect: (selection: ChatSelection) => void;
  onCreateGroup: () => void;
  onNewDirectChat: () => void;
  onOpenLightbox: (url: string, caption: string) => void;
  onMessageMember: (target: { uid: string; displayName: string; photoURL: string }) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  currentUser,
  joinedGroups,
  directChats,
  chatTab,
  onChangeChatTab,
  selection,
  onSelect,
  onCreateGroup,
  onNewDirectChat,
  onOpenLightbox,
  onMessageMember,
}) => {
  const chatGroups = joinedGroups.filter((g) => (g.groupType || 'chat') !== 'posts');
  const activeGroup =
    selection?.type === 'group' ? chatGroups.find((g) => g.id === selection.id) || null : null;
  const activeDirectChat =
    selection?.type === 'direct' ? directChats.find((c) => c.id === selection.id) || null : null;

  const hasActiveRoom = Boolean(activeGroup || activeDirectChat);

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden h-[calc(100vh-140px)] min-h-[500px] max-h-[820px] grid grid-cols-1 md:grid-cols-12">
      {/* Left sidebar: Direct Messages + Group Chats */}
      <aside
        className={`md:col-span-4 lg:col-span-3 border-r border-[#E5E7EB] flex flex-col min-h-0 ${
          hasActiveRoom ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
          <h1 className="text-base font-bold text-[#111827]">Չատեր</h1>
          <button
            type="button"
            onClick={chatTab === 'direct' ? onNewDirectChat : onCreateGroup}
            title={chatTab === 'direct' ? 'Նոր անձնական նամակ' : 'Բացել նոր խումբ'}
            aria-label={chatTab === 'direct' ? 'Նոր անձնական նամակ' : 'Բացել նոր խումբ'}
            className="p-2 rounded-lg text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            {chatTab === 'direct' ? <UserPlus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>

        {/* Clean segmented toggle between Direct & Group chats */}
        <div className="px-3 py-2.5 border-b border-[#F0F2F5] shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F5F7] rounded-lg">
            <button
              type="button"
              onClick={() => onChangeChatTab('direct')}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chatTab === 'direct' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
              }`}
            >
              Անձնական ({directChats.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeChatTab('groups')}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chatTab === 'groups' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#5B6472] hover:text-[#111827]'
              }`}
            >
              Խմբեր ({chatGroups.length})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto haychat-scroll">
          {chatTab === 'direct' ? (
            directChats.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <MessageCircle className="w-7 h-7 text-[#9CA3AF] mx-auto" />
                <p className="text-sm font-medium text-[#111827]">Անձնական նամակներ չկան</p>
                <p className="text-xs text-[#5B6472]">
                  Ընտրիր որևէ HayChat անդամի և սկսիր առանձին նամակագրություն։
                </p>
                <button
                  type="button"
                  onClick={onNewDirectChat}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Գրել անդամին</span>
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0F2F5]">
                {directChats.map((chat) => {
                  const otherUid = chat.participantIds.find((id) => id !== currentUser.uid) || currentUser.uid;
                  const otherName = chat.participantNames[otherUid] || 'HayChat անդամ';
                  const otherPhoto = chat.participantPhotos[otherUid] || '';
                  const otherIsFounder = chat.participantRoles[otherUid] === 'founder';
                  const selected = selection?.type === 'direct' && selection.id === chat.id;
                  return (
                    <li key={chat.id}>
                      <button
                        type="button"
                        onClick={() => onSelect({ type: 'direct', id: chat.id })}
                        className={`w-full text-left px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                          selected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <Avatar src={otherPhoto} name={otherName} size="md" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#111827] truncate flex items-center gap-1">
                              <span className="truncate">{otherName}</span>
                              {otherIsFounder && <FounderBadge />}
                            </span>
                            <span className="text-[11px] text-[#9CA3AF] tabular-nums shrink-0">
                              {formatRelativeTime(chat.lastMessageAt)}
                            </span>
                          </div>
                          <p className="text-xs text-[#5B6472] truncate mt-0.5">
                            {chat.lastMessageText
                              ? `${chat.lastMessageSenderId === currentUser.uid ? 'Դու՝ ' : ''}${chat.lastMessageText}`
                              : 'Գրիր առաջին նամակը'}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : chatGroups.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <Users className="w-7 h-7 text-[#9CA3AF] mx-auto" />
              <p className="text-sm font-medium text-[#111827]">Խմբային չատեր չկան</p>
              <p className="text-xs text-[#5B6472]">
                Բացիր նոր չատային խումբ կամ միացիր առկա խմբերին՝ զրույց սկսելու համար։
              </p>
              <button
                type="button"
                onClick={onCreateGroup}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Նոր խումբ</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#F0F2F5]">
              {chatGroups.map((group) => {
                const selected = selection?.type === 'group' && selection.id === group.id;
                return (
                  <li key={group.id}>
                    <button
                      type="button"
                      onClick={() => onSelect({ type: 'group', id: group.id })}
                      className={`w-full text-left px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                        selected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#EEF0F4] border border-[#E5E7EB] shrink-0">
                        <SafeImage src={group.coverImageUrl} alt={group.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#111827] truncate flex items-center gap-1">
                            {group.name}
                            {group.isPrivate && <Lock className="w-3 h-3 text-[#9CA3AF] shrink-0" />}
                          </span>
                          <span className="text-[11px] text-[#9CA3AF] tabular-nums shrink-0">
                            {formatRelativeTime(group.lastMessageAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#5B6472] truncate mt-0.5">
                          {group.lastMessageText
                            ? `${group.lastMessageSenderName ? `${group.lastMessageSenderName}: ` : ''}${group.lastMessageText}`
                            : `${group.memberCount} անդամ · գրիր առաջինը`}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Right pane: active room */}
      <section className={`md:col-span-8 lg:col-span-9 min-h-0 flex flex-col ${hasActiveRoom ? 'flex' : 'hidden md:flex'}`}>
        {activeDirectChat ? (
          <DirectChatRoom
            chat={activeDirectChat}
            currentUser={currentUser}
            onBack={() => onSelect(null)}
            onOpenLightbox={onOpenLightbox}
          />
        ) : activeGroup ? (
          <GroupChatRoom
            group={activeGroup}
            currentUser={currentUser}
            isMember
            onBack={() => onSelect(null)}
            onLeft={() => onSelect(null)}
            onOpenLightbox={onOpenLightbox}
            onMessageMember={onMessageMember}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#F9FAFB]">
            <MessageCircle className="w-9 h-9 text-[#9CA3AF] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1">Ընտրիր զրույց կամ սկսիր նորը</h2>
            <p className="text-sm text-[#5B6472] max-w-sm mb-5">
              Կարող ես նամակ գրել թե՛ առանձին օգտատիրոջ, թե՛ ամբողջ խմբին՝ իրական ժամանակում։
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onNewDirectChat}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Նոր անձնական նամակ</span>
              </button>
              <button
                type="button"
                onClick={onCreateGroup}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Բացել նոր խումբ</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
