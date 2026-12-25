import React, { useEffect, useState } from 'react';
import { Camera, Loader2, LogOut, MapPin, Save, Shield, Trash2, X } from 'lucide-react';
import { hasFullName, LIMITS, SPECIAL_OWNER_AVATAR, SPECIAL_OWNER_COVER } from '../lib/constants';
import { fetchUserPosts, updateUserCoverPhoto, updateUserProfile } from '../lib/dataService';
import type { Group, Post, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { PhotoPicker } from './PhotoPicker';
import { PostCard } from './PostCard';
import { PWAInstallButton } from './PWAInstallButton';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  user: UserProfile;
  joinedGroups: Group[];
  friendsCount?: number;
  likedPostIds: Set<string>;
  onLikeToggled: (postId: string, nextLiked: boolean) => void;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
  onOpenGroup: (groupId: string) => void;
  onOpenLightbox: (url: string, caption: string) => void;
  onOpenAdmin?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  joinedGroups,
  friendsCount,
  likedPostIds,
  onLikeToggled,
  onProfileUpdated,
  onSignOut,
  onOpenGroup,
  onOpenLightbox,
  onOpenAdmin,
}) => {
  const [editing, setEditing] = useState(false);
  const [editingCover, setEditingCover] = useState(false);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [handle, setHandle] = useState(user.handle);
  const [city, setCity] = useState(user.city);
  const [bio, setBio] = useState(user.bio);
  const [photoURL, setPhotoURL] = useState(user.photoURL);
  const [coverPhotoURL, setCoverPhotoURL] = useState(user.coverPhotoURL || '');
  const [coverDraft, setCoverDraft] = useState(user.coverPhotoURL || '');
  const [savingCover, setSavingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingPosts(true);
    fetchUserPosts(user.uid)
      .then((items) => {
        if (active) setMyPosts(items);
      })
      .catch(() => {
        if (active) setMyPosts([]);
      })
      .finally(() => {
        if (active) setLoadingPosts(false);
      });
    return () => {
      active = false;
    };
  }, [user.uid]);

  const handleSaveCover = async (nextUrl: string) => {
    setSavingCover(true);
    setError(null);
    setSavedNotice(null);
    try {
      const savedUrl = await updateUserCoverPhoto(user.uid, nextUrl);
      onProfileUpdated({
        ...user,
        coverPhotoURL: savedUrl,
      });
      setCoverPhotoURL(savedUrl);
      setCoverDraft(savedUrl);
      setEditingCover(false);
      setSavedNotice(savedUrl ? 'Պրոֆիլի ետնանկարը թարմացվել է։' : 'Պրոֆիլի ետնանկարը հեռացվել է։');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել ետնանկարը');
    } finally {
      setSavingCover(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const isFounder = user.role === 'founder';
    if (!isFounder && !hasFullName(displayName)) {
      setError('Խնդրում ենք մուտքագրել և՛ անունը, և՛ ազգանունը (օր․՝ Արամ Պետրոսյան)');
      return;
    }
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      await updateUserProfile(user.uid, {
        displayName,
        handle,
        city,
        bio,
        photoURL,
        coverPhotoURL,
        role: user.role,
      });
      onProfileUpdated({
        ...user,
        displayName: displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX),
        handle: handle.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, LIMITS.HANDLE_MAX) || user.handle,
        city: city.trim().slice(0, LIMITS.CITY_MAX),
        bio: bio.trim().slice(0, LIMITS.BIO_MAX),
        photoURL: photoURL.trim(),
        coverPhotoURL: coverPhotoURL.trim(),
      });
      setCoverDraft(coverPhotoURL.trim());
      setEditing(false);
      setSavedNotice('Պրոֆիլը հաջողությամբ թարմացվել է։');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել փոփոխությունները');
    } finally {
      setSaving(false);
    }
  };

  const activeCover = user.coverPhotoURL || '';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {/* Profile Cover Banner */}
        <div className="relative h-44 sm:h-56 w-full bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#334155]">
          {activeCover ? (
            <SafeImage
              src={activeCover}
              alt={`${user.displayName}-ի պրոֆիլի ետնանկար`}
              onClick={() => onOpenLightbox(activeCover, `${user.displayName} · Ետնանկար`)}
              className="w-full h-full object-cover cursor-zoom-in"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center px-6 text-center">
              <span className="text-sm font-medium text-white/75">
                Ավելացրու ետնանկար՝ քո պրոֆիլն անհատականացնելու համար
              </span>
            </div>
          )}

          {/* Subtle bottom contrast scrim */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent" />

          {/* Cover edit button */}
          <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCoverDraft(activeCover);
                setEditingCover((prev) => !prev);
                setEditing(false);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/95 hover:bg-white text-[#111827] text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>{activeCover ? 'Փոխել ետնանկարը' : 'Ավելացնել ետնանկար'}</span>
            </button>
          </div>
        </div>

        {/* Inline quick cover editor */}
        {editingCover && (
          <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#F9FAFB] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#111827]">Պրոֆիլի ետնանկար</span>
              <div className="flex items-center gap-3">
                {user.role === 'founder' && coverDraft !== SPECIAL_OWNER_COVER && (
                  <button
                    type="button"
                    onClick={() => setCoverDraft(SPECIAL_OWNER_COVER)}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Վերադարձնել հատուկ ետնանկարը
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingCover(false)}
                  aria-label="Փակել"
                  className="p-1 text-[#5B6472] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <PhotoPicker value={coverDraft} onChange={setCoverDraft} onError={setError} />

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {activeCover ? (
                <button
                  type="button"
                  onClick={() => handleSaveCover('')}
                  disabled={savingCover}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Հեռացնել</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCover(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#5B6472] hover:bg-[#E5E7EB] transition-colors cursor-pointer"
                >
                  Չեղարկել
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveCover(coverDraft)}
                  disabled={savingCover}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {savingCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Պահպանել</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Identity & Actions */}
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="rounded-full ring-4 ring-white bg-white w-fit">
                <Avatar src={user.photoURL} name={user.displayName} size="xl" />
              </div>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-[#111827]">{user.displayName}</h1>
                  {user.role === 'founder' && <FounderBadge showLabel />}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[#5B6472] mt-0.5">
                  <span>@{user.handle}</span>
                  {user.city && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {user.city}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 pb-1">
              <PWAInstallButton compact className="md:hidden" />
              {user.role === 'founder' && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="md:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#111827] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Կառավարում</span>
                </button>
              )}
              {!editing && (
                <button
                  type="button"
                  onClick={() => {
                    setDisplayName(user.displayName);
                    setHandle(user.handle);
                    setCity(user.city);
                    setBio(user.bio);
                    setPhotoURL(user.photoURL);
                    setCoverPhotoURL(user.coverPhotoURL || '');
                    setEditingCover(false);
                    setEditing(true);
                    setError(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#111827] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                >
                  Խմբագրել
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E7EB] text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Դուրս գալ</span>
              </button>
            </div>
          </div>

          {user.bio && <p className="text-sm text-[#374151] mt-4 max-w-xl leading-relaxed">{user.bio}</p>}

          <div className="mt-5 pt-4 border-t border-[#F0F2F5] flex flex-wrap items-center gap-6 text-sm text-[#5B6472]">
            <span>
              <strong className="font-semibold text-[#111827] tabular-nums">{myPosts.length}</strong> գրառում
            </span>
            <span>
              <strong className="font-semibold text-[#111827] tabular-nums">{joinedGroups.length}</strong> խումբ
            </span>
            {typeof friendsCount === 'number' && (
              <span>
                <strong className="font-semibold text-[#111827] tabular-nums">{friendsCount}</strong> ընկեր
              </span>
            )}
          </div>

          {savedNotice && !editing && !editingCover && (
            <p className="mt-4 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {savedNotice}
            </p>
          )}

          {editing && (
            <form onSubmit={handleSave} className="mt-6 pt-5 border-t border-[#E5E7EB] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">
                    {user.role === 'founder' ? 'Անուն' : 'Անուն և ազգանուն (պարտադիր)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value.slice(0, LIMITS.DISPLAY_NAME_MAX));
                      if (error) setError(null);
                    }}
                    placeholder={user.role === 'founder' ? 'Niki' : 'Օր․՝ Արամ Պետրոսյան'}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {user.role !== 'founder' && displayName.trim().length > 0 && !hasFullName(displayName) && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      Պահանջվում է գրել և՛ անունը, և՛ ազգանունը։
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">Օգտանուն (լատինատառ)</label>
                  <input
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value.slice(0, LIMITS.HANDLE_MAX))}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Քաղաք</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value.slice(0, LIMITS.CITY_MAX))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Իմ մասին</label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value.slice(0, LIMITS.BIO_MAX))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#1D4ED8] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="block text-xs font-medium text-[#374151]">Պրոֆիլի լուսանկար</span>
                    {user.role === 'founder' && photoURL !== SPECIAL_OWNER_AVATAR && (
                      <button
                        type="button"
                        onClick={() => setPhotoURL(SPECIAL_OWNER_AVATAR)}
                        className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Վերադարձնել հատուկ նկարը
                      </button>
                    )}
                  </div>
                  <PhotoPicker value={photoURL} onChange={setPhotoURL} compact onError={setError} />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="block text-xs font-medium text-[#374151]">Պրոֆիլի ետնանկար</span>
                    {user.role === 'founder' && coverPhotoURL !== SPECIAL_OWNER_COVER && (
                      <button
                        type="button"
                        onClick={() => setCoverPhotoURL(SPECIAL_OWNER_COVER)}
                        className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Վերադարձնել հատուկ ետնանկարը
                      </button>
                    )}
                  </div>
                  <PhotoPicker value={coverPhotoURL} onChange={setCoverPhotoURL} compact onError={setError} />
                </div>
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-[#5B6472] hover:bg-[#F4F5F7] cursor-pointer"
                >
                  Չեղարկել
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Պահպանել</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#111827]">Իմ գրառումները</h2>
        {loadingPosts ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-sm text-[#5B6472]">
            Բեռնվում են գրառումները...
          </div>
        ) : myPosts.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-sm text-[#5B6472]">
            Դեռ գրառումներ չես հրապարակել։
          </div>
        ) : (
          myPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={user}
              isLiked={likedPostIds.has(post.id)}
              onLikeToggled={onLikeToggled}
              onOpenGroup={onOpenGroup}
              onOpenLightbox={onOpenLightbox}
              isAuthorFounder={user.role === 'founder'}
              onDeleted={(postId) => setMyPosts((prev) => prev.filter((p) => p.id !== postId))}
              onUpdated={(updated) => setMyPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))}
            />
          ))
        )}
      </section>
    </div>
  );
};
