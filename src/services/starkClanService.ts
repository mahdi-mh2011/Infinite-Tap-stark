import {
  Timestamp,
  collection,
  doc,
  getDoc,
  setDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { isAdminUser, sanitizeDisplayName } from '../utils/cloudSave';
import { PetDefinition } from '../types';

export type ClanMemberRole = 'LEADER' | 'MEMBER';
export type PetCardRarity = 'common' | 'rare' | 'epic' | 'mythic';

export interface ClanPetShareData {
  petId: string;
  nameAr: string;
  nameEn: string;
  rarity: PetCardRarity;
  tapMultiplier: number;
  cpsBonus: number;
  emoji: string;
  fluent3dUrl: string;
  isGolden: boolean;
}

export interface ClanChatMessage {
  id: string;
  uid: string;
  kind: 'text' | 'pet_share' | 'removed' | 'system';
  senderName: string;
  senderAvatarBg: string;
  senderAvatarText: string;
  senderRole: ClanMemberRole;
  text: string;
  petShare: ClanPetShareData | null;
  createdAt: number;
}

export interface ClanMember {
  uid: string;
  displayName: string;
  avatarBg: string;
  avatarText: string;
  role: ClanMemberRole;
  muted: boolean;
  online: boolean;
  lastSeenAtMs: number;
  joinedAt: number;
}

export interface ClanChatControls {
  autoFilterEnabled: boolean;
  chatLocked: boolean;
}

export interface StarkClanConfig {
  clanName: string;
  maxMembers: number;
  memberCount: number;
  leaderUid: string;
  controls: ClanChatControls;
}

export const STARK_CLAN_DOC_ID = 'main';
export const STARK_CLAN_NAME = 'STARK CLAN';
export const STARK_CLAN_MAX_MEMBERS = 30;
const LEGACY_DEMO_STORAGE_KEY = 'stark_clan_local_state_v1';

// Clear any legacy demo seed cache from older local previews
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
  }
} catch {
  // Ignore storage access errors
}

export const PET_RARITY_THEME: Record<
  PetCardRarity,
  { labelAr: string; labelEn: string; hex: string; softBg: string; badgeBg: string }
> = {
  common: {
    labelAr: 'عادي',
    labelEn: 'COMMON',
    hex: '#38bdf8',
    softBg: 'rgba(56, 189, 248, 0.14)',
    badgeBg: 'rgba(56, 189, 248, 0.2)',
  },
  rare: {
    labelAr: 'نادر',
    labelEn: 'RARE',
    hex: '#a855f7',
    softBg: 'rgba(168, 85, 247, 0.14)',
    badgeBg: 'rgba(168, 85, 247, 0.2)',
  },
  epic: {
    labelAr: 'ملحمي',
    labelEn: 'EPIC',
    hex: '#f97316',
    softBg: 'rgba(249, 115, 22, 0.14)',
    badgeBg: 'rgba(249, 115, 22, 0.2)',
  },
  mythic: {
    labelAr: 'أسطوري',
    labelEn: 'MYTHIC',
    hex: '#fbbf24',
    softBg: 'rgba(251, 191, 36, 0.18)',
    badgeBg: 'rgba(251, 191, 36, 0.24)',
  },
};

export function resolvePetCardRarity(pet: PetDefinition): PetCardRarity {
  if (
    pet.rarity === 'mythic' ||
    pet.rarity === 'minecraft' ||
    pet.rarity === 'minecraft_pro' ||
    pet.rarity === 'anime'
  ) {
    return 'mythic';
  }
  if (pet.rarity === 'epic') return 'epic';
  if (pet.rarity === 'rare') return 'rare';
  if (pet.rarity === 'christmas') {
    return pet.tapMultiplier >= 35 ? 'mythic' : 'epic';
  }
  return 'common';
}

// ============================================================================
// Invisible Background Moderation Layer (Internal Use Only)
// ============================================================================

const ENGLISH_BLOCKLIST: string[] = [
  'fuck',
  'fucking',
  'fucked',
  'fucker',
  'shit',
  'bullshit',
  'bitch',
  'bitches',
  'asshole',
  'bastard',
  'dick',
  'cock',
  'pussy',
  'whore',
  'slut',
  'cunt',
  'motherfucker',
  'wtf',
  'stfu',
  'retard',
  'retarded',
  'idiot',
  'moron',
  'stupid',
  'loser',
  'trash',
  'scam',
  'scammer',
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'kys',
  'kill yourself',
  'die bitch',
  'son of a bitch',
  'dumbass',
  'jackass',
  'suck my',
  'porn',
  'nude',
  'nudes',
  'sex',
];

const ARABIC_BLOCKLIST: string[] = [
  'كلب',
  'يا كلب',
  'ابن الكلب',
  'حمار',
  'يا حمار',
  'غبي',
  'تافه',
  'حقير',
  'سافل',
  'واطي',
  'منحط',
  'خنزير',
  'زبالة',
  'زباله',
  'قذر',
  'لعنة',
  'لعنه',
  'يلعن',
  'الله يلعنك',
  'انقلع',
  'اخرس',
  'انطم',
  'تبا لك',
  'كس',
  'كس امك',
  'امك',
  'نيك',
  'ينيك',
  'متناك',
  'شرموط',
  'شرموطة',
  'شرموطه',
  'قحبة',
  'قحبه',
  'عاهرة',
  'عاهره',
  'منيوك',
  'خول',
  'مخنث',
  'لوطي',
  'طيز',
  'زب',
  'زبي',
  'عير',
  'عيري',
  'خرا',
  'خرى',
  'زق',
  'اكل خرا',
  'كل خرا',
  'يا حيوان',
  'حيوان',
  'بغل',
  'ثور',
  'نجس',
  'وسخ',
  'متخلف',
  'مجنون',
  'نصاب',
  'حرامي',
  'فاشل',
  'مقرف',
  'قليلة ادب',
  'قليل ادب',
  'انيك',
  'كسمك',
];

function stripZeroWidthAndControls(input: string): string {
  return input.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
}

function normalizeArabicChars(input: string): string {
  return input
    .replace(/\u0640/g, '') // Remove Arabic tatweel (ـ)
    .replace(/[\u064B-\u065F\u0670]/g, '') // Remove Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

function normalizeLeetspeak(input: string): string {
  return input
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i');
}

function collapseRepeatedChars(input: string, maxRepeat = 1): string {
  if (maxRepeat === 1) {
    return input.replace(/([^\s])\1+/g, '$1');
  }
  return input.replace(/([^\s])\1{2,}/g, '$1$1');
}

export function normalizeModerationText(rawText: string): {
  cleaned: string;
  collapsed: string;
  compact: string;
} {
  const base = normalizeLeetspeak(
    normalizeArabicChars(stripZeroWidthAndControls(rawText.toLowerCase()))
  );
  const punctuationStripped = base
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const doubleCollapsed = collapseRepeatedChars(punctuationStripped, 2);
  const singleCollapsed = collapseRepeatedChars(punctuationStripped, 1);
  const compact = singleCollapsed.replace(/\s+/g, '');

  return {
    cleaned: doubleCollapsed,
    collapsed: singleCollapsed,
    compact,
  };
}

const NORMALIZED_TERMS = Array.from(
  new Set(
    [...ENGLISH_BLOCKLIST, ...ARABIC_BLOCKLIST].map((term) => {
      const n = normalizeModerationText(term);
      return {
        raw: term,
        cleaned: n.cleaned,
        collapsed: n.collapsed,
        compact: n.compact,
      };
    })
  )
);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function silentModerationFilter(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;

  const { cleaned, collapsed, compact } = normalizeModerationText(trimmed);
  if (!cleaned && !compact) return false;

  const paddedCleaned = ` ${cleaned} `;
  const paddedCollapsed = ` ${collapsed} `;

  for (const term of NORMALIZED_TERMS) {
    if (!term.collapsed) continue;

    if (term.collapsed.includes(' ')) {
      if (paddedCleaned.includes(` ${term.cleaned} `) || paddedCollapsed.includes(` ${term.collapsed} `)) {
        return true;
      }
    } else {
      const isArabicWord = /[\u0600-\u06FF]/.test(term.collapsed);
      const pattern = isArabicWord
        ? new RegExp(`(?:^|\\s)(?:و|ف|ب|ك|ل|ال|وال|فال|بال|كال|لل)?${escapeRegex(term.collapsed)}(?:ه|ها|هم|ك|كم|ي|ين|ون|ات)?(?:$|\\s)`)
        : new RegExp(`(?:^|\\s)${escapeRegex(term.collapsed)}(?:s|es|ed|ing|er)?(?:$|\\s)`);

      if (pattern.test(cleaned) || pattern.test(collapsed)) {
        return true;
      }
    }

    if (term.compact.length >= 3 && compact.includes(term.compact)) {
      return true;
    }
  }

  return false;
}

/**
 * Optional server-side moderation hook placeholder.
 * Plug a server proxy route (e.g. POST /api/clan/moderate) here later so
 * private moderation credentials remain strictly on the server.
 */
export async function checkServerModerationHook(
  _rawText: string
): Promise<{ flagged: boolean }> {
  return { flagged: false };
}

// ============================================================================
// Avatar & Timestamp Helpers
// ============================================================================

const AVATAR_PALETTE: string[] = [
  '#F59E0B',
  '#10B981',
  '#0EA5E9',
  '#8B5CF6',
  '#EC4899',
  '#EA580C',
  '#14B8A6',
  '#6366F1',
];

function computeHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function avatarForPlayer(uid: string, displayName: string): { bg: string; text: string } {
  const clean = sanitizeDisplayName(displayName);
  const text = clean.slice(0, 2).toUpperCase() || 'ST';
  const bg = AVATAR_PALETTE[computeHash(uid || clean) % AVATAR_PALETTE.length];
  return { bg, text };
}

function toMillis(val: unknown): number {
  if (val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export function isMemberCurrentlyOnline(member: ClanMember, currentUid: string | null): boolean {
  if (currentUid && member.uid === currentUid) return member.online;
  return member.online && Date.now() - member.lastSeenAtMs < 15 * 60 * 1000;
}

// ============================================================================
// Real-Time Firestore Subscriptions & Actions (Zero Demo/Fake Users)
// ============================================================================

export function subscribeStarkClanConfig(
  onData: (config: StarkClanConfig) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'starkClans', STARK_CLAN_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData({
          clanName: STARK_CLAN_NAME,
          maxMembers: STARK_CLAN_MAX_MEMBERS,
          memberCount: 0,
          leaderUid: '',
          controls: {
            autoFilterEnabled: true,
            chatLocked: false,
          },
        });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onData({
        clanName: typeof data.clanName === 'string' && data.clanName.trim() ? data.clanName : STARK_CLAN_NAME,
        maxMembers: typeof data.maxMembers === 'number' ? data.maxMembers : STARK_CLAN_MAX_MEMBERS,
        memberCount: typeof data.memberCount === 'number' ? Math.max(0, data.memberCount) : 0,
        leaderUid: typeof data.leaderUid === 'string' ? data.leaderUid : '',
        controls: {
          autoFilterEnabled: data.autoFilterEnabled !== false,
          chatLocked: data.chatLocked === true,
        },
      });
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeStarkClanMembers(
  onData: (members: ClanMember[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'starkClans', STARK_CLAN_DOC_ID, 'members'),
    where('joinedAt', '>=', Timestamp.fromMillis(0)),
    orderBy('joinedAt', 'asc'),
    limit(STARK_CLAN_MAX_MEMBERS)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ClanMember[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        list.push({
          uid: d.id,
          displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب',
          avatarBg: typeof data.avatarBg === 'string' && /^#[0-9A-Fa-f]{6}$/.test(data.avatarBg) ? data.avatarBg : '#F59E0B',
          avatarText: typeof data.avatarText === 'string' ? data.avatarText : 'ST',
          role: data.role === 'LEADER' ? 'LEADER' : 'MEMBER',
          muted: data.muted === true,
          online: data.online === true,
          lastSeenAtMs: toMillis(data.lastSeenAt),
          joinedAt: toMillis(data.joinedAt),
        });
      });
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeStarkClanMessages(
  onData: (messages: ClanChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'starkClans', STARK_CLAN_DOC_ID, 'messages'),
    where('createdAt', '>=', Timestamp.fromMillis(0)),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ClanChatMessage[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const kind =
          data.kind === 'pet_share' || data.kind === 'removed' || data.kind === 'system'
            ? data.kind
            : 'text';
        const rawPet =
          data.petShare && typeof data.petShare === 'object'
            ? (data.petShare as Record<string, unknown>)
            : null;
        const petShare: ClanPetShareData | null = rawPet
          ? {
              petId: String(rawPet.petId || ''),
              nameAr: String(rawPet.nameAr || ''),
              nameEn: String(rawPet.nameEn || ''),
              rarity:
                rawPet.rarity === 'rare' || rawPet.rarity === 'epic' || rawPet.rarity === 'mythic'
                  ? rawPet.rarity
                  : 'common',
              tapMultiplier: typeof rawPet.tapMultiplier === 'number' ? rawPet.tapMultiplier : 1,
              cpsBonus: typeof rawPet.cpsBonus === 'number' ? rawPet.cpsBonus : 0,
              emoji: String(rawPet.emoji || '🐾'),
              fluent3dUrl: String(rawPet.fluent3dUrl || ''),
              isGolden: rawPet.isGolden === true,
            }
          : null;

        items.push({
          id: d.id,
          uid: typeof data.uid === 'string' ? data.uid : '',
          kind,
          senderName: typeof data.senderName === 'string' ? data.senderName : 'لاعب',
          senderAvatarBg:
            typeof data.senderAvatarBg === 'string' && /^#[0-9A-Fa-f]{6}$/.test(data.senderAvatarBg)
              ? data.senderAvatarBg
              : '#F59E0B',
          senderAvatarText: typeof data.senderAvatarText === 'string' ? data.senderAvatarText : 'ST',
          senderRole: data.senderRole === 'LEADER' ? 'LEADER' : 'MEMBER',
          text: typeof data.text === 'string' ? data.text : '',
          petShare,
          createdAt: toMillis(data.createdAt),
        });
      });
      items.reverse();
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeMyStarkClanKicked(
  uid: string,
  onChange: (kicked: boolean) => void
): () => void {
  const ref = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'kicked', uid);
  return onSnapshot(
    ref,
    (snap) => {
      onChange(snap.exists());
    },
    () => {
      onChange(false);
    }
  );
}

export async function ensureStarkClanMembership(
  user: FirebaseUser,
  displayNameOverride?: string
): Promise<'joined' | 'kicked' | 'full'> {
  const isLeader = isAdminUser(user);
  const safeName = sanitizeDisplayName(
    displayNameOverride || user.displayName || user.email?.split('@')[0]
  );
  const av = avatarForPlayer(user.uid, safeName);

  const clanRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID);
  const memberRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'members', user.uid);
  const kickedRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'kicked', user.uid);

  try {
    let outcome: 'joined' | 'kicked' | 'full' = 'joined';

    await runTransaction(db, async (tx) => {
      const [clanSnap, memberSnap, kickedSnap] = await Promise.all([
        tx.get(clanRef),
        tx.get(memberRef),
        tx.get(kickedRef),
      ]);

      if (!isLeader && kickedSnap.exists()) {
        outcome = 'kicked';
        return;
      }

      if (!clanSnap.exists()) {
        tx.set(clanRef, {
          clanName: STARK_CLAN_NAME,
          maxMembers: STARK_CLAN_MAX_MEMBERS,
          memberCount: 1,
          leaderUid: isLeader ? user.uid : '',
          autoFilterEnabled: true,
          chatLocked: false,
          updatedAt: serverTimestamp(),
        });

        tx.set(memberRef, {
          uid: user.uid,
          displayName: safeName,
          avatarBg: av.bg,
          avatarText: av.text,
          role: isLeader ? 'LEADER' : 'MEMBER',
          muted: false,
          online: true,
          lastSeenAt: serverTimestamp(),
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const clanData = clanSnap.data() as Record<string, unknown>;
      const prevCount = typeof clanData.memberCount === 'number' ? clanData.memberCount : 0;
      const maxMembers = typeof clanData.maxMembers === 'number' ? clanData.maxMembers : STARK_CLAN_MAX_MEMBERS;

      if (!memberSnap.exists()) {
        if (prevCount >= maxMembers) {
          outcome = 'full';
          return;
        }
        tx.update(clanRef, {
          memberCount: prevCount + 1,
          ...(isLeader ? { leaderUid: user.uid } : {}),
          updatedAt: serverTimestamp(),
        });
        tx.set(memberRef, {
          uid: user.uid,
          displayName: safeName,
          avatarBg: av.bg,
          avatarText: av.text,
          role: isLeader ? 'LEADER' : 'MEMBER',
          muted: false,
          online: true,
          lastSeenAt: serverTimestamp(),
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        if (isLeader && clanData.leaderUid !== user.uid) {
          tx.update(clanRef, {
            leaderUid: user.uid,
            updatedAt: serverTimestamp(),
          });
        }
        tx.update(memberRef, {
          displayName: safeName,
          avatarBg: av.bg,
          avatarText: av.text,
          role: isLeader ? 'LEADER' : 'MEMBER',
          online: true,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return outcome;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `starkClans/${STARK_CLAN_DOC_ID}/members/${user.uid}`);
  }
}

export async function setStarkClanOnlineStatus(uid: string, online: boolean): Promise<void> {
  try {
    const memberRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'members', uid);
    const snap = await getDoc(memberRef);
    if (!snap.exists()) return;
    await updateDoc(memberRef, {
      online,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical presence update
  }
}

export async function sendStarkClanMessage(params: {
  user: FirebaseUser;
  rawText: string;
  autoFilterEnabled: boolean;
  displayNameOverride?: string;
}): Promise<{ wasFiltered: boolean }> {
  const trimmed = params.rawText.trim().slice(0, 320);
  if (!trimmed) {
    return { wasFiltered: false };
  }

  let flagged = false;
  if (params.autoFilterEnabled) {
    flagged = silentModerationFilter(trimmed);
    if (!flagged) {
      const serverCheck = await checkServerModerationHook(trimmed);
      flagged = serverCheck.flagged;
    }
  }

  const isLeader = isAdminUser(params.user);
  const safeName = sanitizeDisplayName(
    params.displayNameOverride || params.user.displayName || params.user.email?.split('@')[0]
  );
  const av = avatarForPlayer(params.user.uid, safeName);
  const msgRef = doc(collection(db, 'starkClans', STARK_CLAN_DOC_ID, 'messages'));

  try {
    await runTransaction(db, async (tx) => {
      tx.set(msgRef, {
        uid: params.user.uid,
        kind: flagged ? 'removed' : 'text',
        senderName: safeName,
        senderAvatarBg: av.bg,
        senderAvatarText: av.text,
        senderRole: isLeader ? 'LEADER' : 'MEMBER',
        text: flagged ? 'تم حذف الرسالة' : trimmed,
        petShare: null,
        createdAt: serverTimestamp(),
      });
    });
    return { wasFiltered: flagged };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `starkClans/${STARK_CLAN_DOC_ID}/messages`);
  }
}

export async function postUnlockedPetShareCard(
  pet: PetDefinition,
  user: FirebaseUser | null,
  displayNameOverride?: string,
  options?: { isGolden?: boolean; forceEvenIfCommon?: boolean }
): Promise<boolean> {
  if (!user) return false;
  const rarity = resolvePetCardRarity(pet);
  if (!options?.forceEvenIfCommon && rarity === 'common') {
    return false;
  }

  try {
    const clanRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID);
    const memberRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'members', user.uid);
    const [clanSnap, memberSnap] = await Promise.all([getDoc(clanRef), getDoc(memberRef)]);
    if (!clanSnap.exists() || !memberSnap.exists()) {
      return false;
    }

    const isLeader = isAdminUser(user);
    const clanData = clanSnap.data() as Record<string, unknown>;
    const memberData = memberSnap.data() as Record<string, unknown>;
    if (!isLeader && (clanData.chatLocked === true || memberData.muted === true)) {
      return false;
    }

    const safeName = sanitizeDisplayName(
      displayNameOverride || user.displayName || user.email?.split('@')[0]
    );
    const av = avatarForPlayer(user.uid, safeName);
    const labelAr = PET_RARITY_THEME[rarity].labelAr;
    const msgRef = doc(collection(db, 'starkClans', STARK_CLAN_DOC_ID, 'messages'));

    await runTransaction(db, async (tx) => {
      tx.set(msgRef, {
        uid: user.uid,
        kind: 'pet_share',
        senderName: safeName,
        senderAvatarBg: av.bg,
        senderAvatarText: av.text,
        senderRole: isLeader ? 'LEADER' : 'MEMBER',
        text: `حصل على بت ${labelAr} جديد!`,
        petShare: {
          petId: pet.id.slice(0, 64),
          nameAr: pet.nameAr.slice(0, 60),
          nameEn: pet.nameEn.slice(0, 60),
          rarity,
          tapMultiplier: options?.isGolden ? Math.round(pet.tapMultiplier * 3 * 10) / 10 : pet.tapMultiplier,
          cpsBonus: pet.cpsBonus,
          emoji: pet.emoji.slice(0, 16),
          fluent3dUrl: pet.fluent3dUrl.slice(0, 240),
          isGolden: Boolean(options?.isGolden),
        },
        createdAt: serverTimestamp(),
      });
    });

    return true;
  } catch {
    return false;
  }
}

export async function updateStarkClanControls(
  user: FirebaseUser,
  patch: Partial<ClanChatControls>
): Promise<void> {
  if (!isAdminUser(user)) return;
  try {
    await updateDoc(doc(db, 'starkClans', STARK_CLAN_DOC_ID), {
      ...(typeof patch.autoFilterEnabled === 'boolean'
        ? { autoFilterEnabled: patch.autoFilterEnabled }
        : {}),
      ...(typeof patch.chatLocked === 'boolean' ? { chatLocked: patch.chatLocked } : {}),
      leaderUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `starkClans/${STARK_CLAN_DOC_ID}`);
  }
}

export async function toggleMuteStarkClanMember(
  actorUser: FirebaseUser,
  targetMember: ClanMember
): Promise<void> {
  if (!isAdminUser(actorUser)) return;
  if (targetMember.uid === actorUser.uid || targetMember.role === 'LEADER') return;
  try {
    await updateDoc(
      doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'members', targetMember.uid),
      {
        muted: !targetMember.muted,
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `starkClans/${STARK_CLAN_DOC_ID}/members/${targetMember.uid}`
    );
  }
}

export async function kickStarkClanMember(
  actorUser: FirebaseUser,
  targetMember: ClanMember
): Promise<void> {
  if (!isAdminUser(actorUser)) return;
  if (targetMember.uid === actorUser.uid || targetMember.role === 'LEADER') return;

  const clanRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID);
  const targetRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'members', targetMember.uid);
  const kickedRef = doc(db, 'starkClans', STARK_CLAN_DOC_ID, 'kicked', targetMember.uid);
  const sysMsgRef = doc(collection(db, 'starkClans', STARK_CLAN_DOC_ID, 'messages'));

  try {
    await runTransaction(db, async (tx) => {
      const [clanSnap, targetSnap] = await Promise.all([tx.get(clanRef), tx.get(targetRef)]);
      if (!clanSnap.exists() || !targetSnap.exists()) return;
      const prevCount =
        typeof clanSnap.data()?.memberCount === 'number' ? clanSnap.data()?.memberCount : 1;

      tx.delete(targetRef);
      tx.set(kickedRef, {
        uid: targetMember.uid,
        displayName: targetMember.displayName.slice(0, 50),
        kickedAt: serverTimestamp(),
      });
      if (prevCount >= 1) {
        tx.update(clanRef, {
          memberCount: prevCount - 1,
          updatedAt: serverTimestamp(),
        });
      }
      tx.set(sysMsgRef, {
        uid: actorUser.uid,
        kind: 'system',
        senderName: STARK_CLAN_NAME,
        senderAvatarBg: '#D97706',
        senderAvatarText: 'ST',
        senderRole: 'LEADER',
        text: `تم طرد ${targetMember.displayName} من الكلان`,
        petShare: null,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `starkClans/${STARK_CLAN_DOC_ID}/members/${targetMember.uid}`
    );
  }
}
