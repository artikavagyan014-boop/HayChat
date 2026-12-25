import React, { useEffect, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatMessageTime, GROUP_CATEGORY_LABELS, LIMITS } from '../lib/constants';
import {
  deleteGroupMessage,
  fetchGroupMembers,
  leaveGroup,
  sendGroupMessage,
  sortMessagesAsc,
} from '../lib/dataService';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadImageFile } from '../lib/upload';
import type { Group, GroupMember, GroupMessage, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';

interface GroupChatRoomProps {
  group: Group;
  currentUser: UserProfile;
  isMember: boolean;
  onJoin?: () => void;
  onLeft?: () => void;
  onBack?: () => void;
  onOpenLightbox?: (url: string, caption: string) => void;
  onMessageMember?: (target: { uid: string; displayName: string; photoURL: string }) => void;
}

export const GroupChatRoom: React.FC<GroupChatRoomProps> = ({
  group,
  currentUser,
  isMember,
  onJoin,
  onLeft,
  onBack,
  onOpenLightbox,
  onMessageMember,
}) => {
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [messageText, setMessageText] = useState('');
  const [attachedImage, setAttachedImage] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showMembers, setShowMembers] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const groupId = group.id;
  const isCreator = group.creatorId === currentUser.uid;

  useEffect(() => {
    if (!isMember) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    setLoadingMessages(true);
    setError(null);
    const path = `groups/${groupId}/messages`;
    const q = query(collection(db, 'groups', groupId, 'messages'), where('groupId', '==', groupId), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GroupMessage, 'id'>),
        }));
        setMessages(sortMessagesAsc(list));
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        setError('Չհաջողվեց բեռնել հաղորդագրությունները');
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [groupId, isMember]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleToggleMembers = async () => {
    const next = !showMembers;
    setShowMembers(next);
    if (next) {
      setLoadingMembers(true);
      try {
        const list = await fetchGroupMembers(groupId);
        setMembers(list);
      } catch {
        setError('Չհաջողվեց բեռնել անդամների ցանկը');
      } finally {
        setLoadingMembers(false);
      }
    }
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const url = await uploadImageFile(file);
      setAttachedImage(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց վերբեռնել նկարը');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!messageText.trim() && !attachedImage) || sending || !isMember) return;
    setSending(true);
    setError(null);
    const textToSend = messageText;
    const imageToSend = attachedImage;
    setMessageText('');
    setAttachedImage('');
    try {
      await sendGroupMessage(groupId, currentUser, textToSend, imageToSend);
    } catch {
      setMessageText(textToSend);
      setAttachedImage(imageToSend);
      setError('Չհաջողվեց ուղարկել հաղորդագրությունը');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMsg = async (msgId: string) => {
    try {
      await deleteGroupMessage(groupId, msgId);
    } catch {
      setError('Չհաջողվեց ջնջել հաղորդագրությունը');
    }
  };

  const handleLeave = async () => {
    try {
      await leaveGroup(currentUser.uid, groupId);
      setConfirmLeave(false);
      onLeft?.();
    } catch {
      setError('Չհաջողվեց դուրս գալ խմբից');
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Room header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Հետ"
              className="md:hidden p-1.5 -ml-1.5 rounded-lg text-[#5B6472] hover:bg-[#F4F5F7] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#EEF0F4] border border-[#E5E7EB] shrink-0">
            <SafeImage src={group.coverImageUrl} alt={group.name} className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-[#111827] truncate">{group.name}</h2>
              {group.isPrivate && <Lock className="w-3.5 h-3.5 text-[#5B6472] shrink-0" />}
            </div>
            <div className="text-xs text-[#5B6472] flex items-center gap-1.5 truncate">
              <span className="tabular-nums">{group.memberCount} անդամ</span>
              <span aria-hidden="true">·</span>
              <span>{GROUP_CATEGORY_LABELS[group.category]}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleMembers}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showMembers ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#5B6472] hover:bg-[#F4F5F7]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">Անդամներ</span>
          </button>

          {isMember && !isCreator && (
            confirmLeave ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleLeave}
                  className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                >
                  Դուրս գալ
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLeave(false)}
                  className="px-2 py-1.5 rounded-lg text-xs text-[#5B6472] hover:bg-[#F4F5F7] cursor-pointer"
                >
                  Չեղարկել
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                aria-label="Դուրս գալ խմբից"
                title="Դուրս գալ խմբից"
                className="p-2 rounded-lg text-[#5B6472] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      </div>

      {/* Main area + optional members sidebar */}
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          {!isMember ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <Users className="w-8 h-8 text-[#9CA3AF] mb-3" />
              <h3 className="text-base font-semibold text-[#111827] mb-1.5">Միացիր խմբին չատը տեսնելու համար</h3>
              <p className="text-sm text-[#5B6472] max-w-sm mb-5">{group.description || 'Միացիր՝ շփվելու խմբի անդամների հետ։'}</p>
              {!group.isPrivate && onJoin && (
                <button
                  type="button"
                  onClick={onJoin}
                  className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  Միանալ խմբին
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto haychat-scroll px-4 sm:px-5 py-4 space-y-3 bg-[#F9FAFB]">
                {loadingMessages ? (
                  <div className="flex items-center justify-center h-full text-sm text-[#5B6472] gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Բեռնվում է չատը...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center py-10">
                    <p className="text-sm font-medium text-[#111827] mb-1">Խմբային չատը պատրաստ է</p>
                    <p className="text-xs text-[#5B6472] max-w-xs">
                      Գրիր առաջին հաղորդագրությունը կամ կիսվիր լուսանկարով խմբի անդամների հետ։
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === currentUser.uid;
                    const isFounder = currentUser.role === 'founder';
                    const canDelete = isMine || isCreator || isFounder;
                    return (
                      <div key={msg.id} className={`flex items-end gap-2.5 group ${isMine ? 'justify-end' : 'justify-start'}`}>
                        {!isMine && <Avatar src={msg.senderPhotoURL} name={msg.senderName} size="xs" />}
                        <div className={`max-w-[78%] sm:max-w-[68%] space-y-1 ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                          {!isMine && (
                            <span className="text-[11px] font-medium text-[#5B6472] px-1">
                              {msg.senderName}
                            </span>
                          )}
                          <div className="flex items-center gap-1.5">
                            {isMine && canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMsg(msg.id)}
                                aria-label="Ջնջել հաղորդագրությունը"
                                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-[#9CA3AF] hover:text-red-600 transition-opacity cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <div
                              className={`rounded-2xl overflow-hidden ${
                                isMine
                                  ? 'bg-[#1D4ED8] text-white rounded-br-sm'
                                  : 'bg-white text-[#111827] border border-[#E5E7EB] rounded-bl-sm'
                              }`}
                            >
                              {msg.imageUrl && (
                                <SafeImage
                                  src={msg.imageUrl}
                                  alt="Չատի լուսանկար"
                                  onClick={() => onOpenLightbox?.(msg.imageUrl, msg.text || msg.senderName)}
                                  className="max-w-[280px] max-h-64 w-full object-cover cursor-zoom-in"
                                />
                              )}
                              {msg.text && (
                                <p className="px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words">
                                  {msg.text}
                                </p>
                              )}
                            </div>
                            {!isMine && canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMsg(msg.id)}
                                aria-label="Ջնջել հաղորդագրությունը"
                                className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-[#9CA3AF] hover:text-red-600 transition-opacity cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <span className="text-[10px] text-[#9CA3AF] tabular-nums px-1">
                            {formatMessageTime(msg.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {error && (
                <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-700 flex items-center justify-between">
                  <span>{error}</span>
                  <button type="button" onClick={() => setError(null)} className="cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {attachedImage && (
                <div className="px-4 pt-3 pb-1 border-t border-[#E5E7EB] bg-white">
                  <div className="relative inline-block rounded-lg overflow-hidden border border-[#E5E7EB]">
                    <SafeImage src={attachedImage} alt="Կցված նկար" className="h-20 w-auto object-cover" />
                    <button
                      type="button"
                      onClick={() => setAttachedImage('')}
                      aria-label="Հեռացնել նկարը"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSend} className="p-3 sm:p-4 border-t border-[#E5E7EB] bg-white flex items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handlePickPhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  aria-label="Կցել լուսանկար"
                  title="Կցել լուսանկար"
                  className="p-2.5 rounded-lg text-[#5B6472] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  {uploadingPhoto ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
                </button>

                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value.slice(0, LIMITS.MESSAGE_TEXT_MAX))}
                  placeholder="Գրիր հաղորդագրություն..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-sm text-[#111827] placeholder:text-[#8A94A6] focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                />

                <button
                  type="submit"
                  disabled={(!messageText.trim() && !attachedImage) || sending}
                  aria-label="Ուղարկել"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-45 shrink-0 cursor-pointer"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span className="hidden sm:inline">Ուղարկել</span>
                </button>
              </form>
            </>
          )}
        </div>

        {/* Members drawer */}
        {showMembers && (
          <aside className="w-60 border-l border-[#E5E7EB] bg-white overflow-y-auto haychat-scroll p-4 hidden sm:block shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-[#111827]">Անդամներ ({group.memberCount})</h3>
              <button
                type="button"
                onClick={() => setShowMembers(false)}
                className="text-[#9CA3AF] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {loadingMembers ? (
              <p className="text-xs text-[#5B6472]">Բեռնվում է...</p>
            ) : (
              <ul className="space-y-2.5">
                {members.map((m) => (
                  <li key={m.userId} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={m.photoURL} name={m.displayName} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#111827] truncate">{m.displayName}</p>
                        <p className="text-[11px] text-[#5B6472]">
                          {m.role === 'admin' ? 'Ստեղծող' : 'Անդամ'}
                        </p>
                      </div>
                    </div>
                    {m.userId !== currentUser.uid && onMessageMember && (
                      <button
                        type="button"
                        onClick={() =>
                          onMessageMember({
                            uid: m.userId,
                            displayName: m.displayName,
                            photoURL: m.photoURL,
                          })
                        }
                        aria-label={`Գրել ${m.displayName}-ին`}
                        title={`Գրել ${m.displayName}-ին`}
                        className="p-1.5 rounded-lg text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors shrink-0 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
