import React, { useEffect, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { ArrowLeft, ImagePlus, Loader2, Send, Trash2, X } from 'lucide-react';
import { formatMessageTime, LIMITS } from '../lib/constants';
import { deleteDirectMessage, sendDirectMessage, sortDirectMessagesAsc } from '../lib/dataService';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadImageFile } from '../lib/upload';
import type { DirectChat, DirectMessage, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { SafeImage } from './SafeImage';

interface DirectChatRoomProps {
  chat: DirectChat;
  currentUser: UserProfile;
  onBack?: () => void;
  onOpenLightbox?: (url: string, caption: string) => void;
}

export const DirectChatRoom: React.FC<DirectChatRoomProps> = ({
  chat,
  currentUser,
  onBack,
  onOpenLightbox,
}) => {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [messageText, setMessageText] = useState('');
  const [attachedImage, setAttachedImage] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const chatId = chat.id;
  const otherUid = chat.participantIds.find((id) => id !== currentUser.uid) || currentUser.uid;
  const otherName = chat.participantNames[otherUid] || 'HayChat անդամ';
  const otherPhoto = chat.participantPhotos[otherUid] || '';
  const otherIsFounder = chat.participantRoles[otherUid] === 'founder';

  useEffect(() => {
    setLoadingMessages(true);
    setError(null);
    const path = `directChats/${chatId}/messages`;
    const q = query(collection(db, 'directChats', chatId, 'messages'), where('chatId', '==', chatId), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DirectMessage, 'id'>),
        }));
        setMessages(sortDirectMessagesAsc(list));
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        setError('Չհաջողվեց բեռնել նամակները');
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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
    if ((!messageText.trim() && !attachedImage) || sending) return;
    setSending(true);
    setError(null);
    const textToSend = messageText;
    const imageToSend = attachedImage;
    setMessageText('');
    setAttachedImage('');
    try {
      await sendDirectMessage(chatId, currentUser, textToSend, imageToSend);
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
      await deleteDirectMessage(chatId, msgId);
    } catch {
      setError('Չհաջողվեց ջնջել հաղորդագրությունը');
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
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
          <Avatar src={otherPhoto} name={otherName} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-[#111827] truncate">{otherName}</h2>
              {otherIsFounder && <FounderBadge />}
            </div>
            <p className="text-xs text-[#5B6472] truncate">
              {otherIsFounder ? 'Անձնական չատ · Հիմնադիր' : 'Անձնական չատ'}
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto haychat-scroll px-4 sm:px-5 py-4 space-y-3 bg-[#F9FAFB]">
        {loadingMessages ? (
          <div className="flex items-center justify-center h-full text-sm text-[#5B6472] gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Բեռնվում են նամակները...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-10">
            <Avatar src={otherPhoto} name={otherName} size="lg" className="mb-3" />
            <p className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
              <span>{otherName}</span>
              {otherIsFounder && <FounderBadge />}
            </p>
            <p className="text-xs text-[#5B6472] max-w-xs mt-1">
              Սա ձեր անձնական նամակագրության սկիզբն է։ Գրիր առաջին հաղորդագրությունը կամ ուղարկիր լուսանկար։
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUser.uid;
            return (
              <div key={msg.id} className={`flex items-end gap-2.5 group ${isMine ? 'justify-end' : 'justify-start'}`}>
                {!isMine && <Avatar src={msg.senderPhotoURL} name={msg.senderName} size="xs" />}
                <div className={`max-w-[78%] sm:max-w-[68%] space-y-1 flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1.5">
                    {isMine && (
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
                          alt="Անձնական նամակի լուսանկար"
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
          placeholder={`Գրիր ${otherName.split(' ')[0]}-ին...`}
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
    </div>
  );
};
