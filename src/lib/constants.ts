import type { Timestamp } from 'firebase/firestore';
import type { GroupCategory, PostCategory } from '../types';

export const LIMITS = {
  DISPLAY_NAME_MAX: 80,
  HANDLE_MAX: 40,
  BIO_MAX: 280,
  CITY_MAX: 60,
  POST_CONTENT_MAX: 2000,
  COMMENT_TEXT_MAX: 1000,
  GROUP_NAME_MAX: 80,
  GROUP_DESC_MAX: 400,
  MESSAGE_TEXT_MAX: 1500,
  MESSAGE_PREVIEW_MAX: 300,
  URL_MAX: 1000,
  PHOTO_URL_MAX: 600,
} as const;

export const SPECIAL_OWNER_EMAIL = 'artikavagyan014@gmail.com';
export const SPECIAL_OWNER_AVATAR = '/assets/aistudio/step_189_media_0_79d8e1cb.jpg';
export const SPECIAL_OWNER_COVER = '/src/assets/images/founder_cover_banner_1798228390658.jpg';
export const HERO_IMAGE_URL = '/src/assets/images/hero_yerevan_community_1798227424502.jpg';

export const GALLERY_PRESETS = [
  {
    id: 'yerevan_night',
    label: 'Երևանի գիշերային տեսարան',
    url: '/src/assets/images/founder_cover_banner_1798228390658.jpg',
  },
  {
    id: 'ararat',
    label: 'Արարատ և Կասկադ',
    url: '/src/assets/images/post_mount_ararat_1798227423072.jpg',
  },
  {
    id: 'sevan',
    label: 'Սևանա լիճ',
    url: '/src/assets/images/post_sevan_lake_1798227422032.jpg',
  },
  {
    id: 'community',
    label: 'Երևանյան հանդիպում',
    url: '/src/assets/images/hero_yerevan_community_1798227424502.jpg',
  },
  {
    id: 'tech',
    label: 'Աշխատանքային տարածք',
    url: '/src/assets/images/group_tech_yerevan_1798227423279.jpg',
  },
  {
    id: 'coffee',
    label: 'Սուրճ և ծիրան',
    url: '/src/assets/images/group_coffee_culture_1798227423147.jpg',
  },
] as const;

export const POST_CATEGORY_LABELS: Record<PostCategory, string> = {
  general: 'Ընդհանուր',
  photo: 'Լուսանկար',
  story: 'Պատմություն',
  event: 'Իրադարձություն',
  question: 'Հարց',
};

export const GROUP_CATEGORY_LABELS: Record<GroupCategory, string> = {
  community: 'Համայնք',
  tech: 'Տեխնոլոգիա',
  travel: 'Ճամփորդություն',
  culture: 'Մշակույթ',
  sports: 'Սպորտ',
  study: 'Ուսում',
  other: 'Այլ',
};

export const GROUP_TYPE_LABELS: Record<'chat' | 'posts', string> = {
  chat: 'Չատային խումբ',
  posts: 'Հրապարակումների խումբ',
};

export function makeSafeHandle(displayName: string, uid: string): string {
  const ascii = displayName
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '')
    .slice(0, 20);
  const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 6) || 'member';
  const candidate = ascii.length >= 2 ? `${ascii}_${suffix}` : `hay_${suffix}`;
  return candidate.slice(0, LIMITS.HANDLE_MAX);
}

export function hasFullName(name: string): boolean {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2 && parts[0].length >= 2 && parts[1].length >= 2;
}

export function isValidImageUrlInput(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.length > LIMITS.URL_MAX) return false;
  return (
    /^https:\/\/.+/.test(trimmed) ||
    /^\/api\/uploads\/[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/.test(trimmed) ||
    /^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(trimmed) ||
    /^\/assets\/aistudio\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp|gif)$/.test(trimmed)
  );
}

export function formatRelativeTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'հիմա';
  const date = ts.toDate();
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'հիմա';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ր առաջ`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ժ առաջ`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays} օր առաջ`;
  return date.toLocaleDateString('hy-AM', { day: 'numeric', month: 'short' });
}

export function formatMessageTime(ts: Timestamp | null | undefined): string {
  if (!ts) return '';
  const date = ts.toDate();
  return date.toLocaleTimeString('hy-AM', { hour: '2-digit', minute: '2-digit' });
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Հ';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
