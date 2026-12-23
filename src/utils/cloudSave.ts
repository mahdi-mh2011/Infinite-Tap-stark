import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { INITIAL_QUESTS } from '../data/pets';
import { PlayerStats } from '../types';

export const ADMIN_EMAIL = 'jafarmhmd04@gmail.com';

export function isAdminUser(user: FirebaseUser | null | undefined): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      (user.email ?? '').toLowerCase() === ADMIN_EMAIL
  );
}

const MAX_POINTS = 1000000000000;
const MAX_CASH = 1000000000;
const MAX_PETS = 200;
const MAX_EQUIPPED = 4;
const MAX_QUESTS = 20;
const MAX_NAME = 50;
const MAX_EMAIL = 120;

function safeNumber(value: unknown, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.max(0, Math.min(max, Math.round(n * 100) / 100));
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').trim().slice(0, MAX_NAME);
  return cleaned.length > 0 ? cleaned : 'لاعب STARK';
}

export function sanitizeEmail(raw: string | null | undefined): string {
  return (raw ?? '').trim().toLowerCase().slice(0, MAX_EMAIL);
}

export interface CloudPlayerRecord {
  uid: string;
  displayName: string;
  email: string;
  points: number;
  totalPointsEarned: number;
  cash: number;
  petsCount: number;
  equippedPetIds: string[];
  eggsHatched: number;
  autoTapEnabled: boolean;
  autoTapExpiresAt: number | null;
  banned: boolean;
  banReason: string;
  updatedAtMs: number;
}

export interface SiteConfigState {
  isClosed: boolean;
  maintenanceMessage: string;
}

export const DEFAULT_MAINTENANCE_MESSAGE =
  'الموقع مغلق مؤقتاً للصيانة والتحديث، سنعود قريباً!';

export function sanitizePlayerData(
  state: PlayerStats,
  displayName: string,
  email?: string | null
) {
  const safePets = Array.isArray(state.pets)
    ? state.pets.slice(-MAX_PETS).map((p) => ({
        instanceId: String(p.instanceId || '').slice(0, 64),
        petId: String(p.petId || '').slice(0, 64),
        isGolden: Boolean(p.isGolden),
        obtainedAt:
          typeof p.obtainedAt === 'number' && Number.isFinite(p.obtainedAt)
            ? p.obtainedAt
            : Date.now(),
      }))
    : [];

  const safeEquipped = Array.isArray(state.equippedPetIds)
    ? state.equippedPetIds.filter((id) => typeof id === 'string').slice(0, MAX_EQUIPPED)
    : [];

  const safeQuests = Array.isArray(state.quests)
    ? state.quests.slice(0, MAX_QUESTS).map((q) => ({
        id: String(q.id || '').slice(0, 64),
        title: String(q.title || '').slice(0, 120),
        rewardType: q.rewardType === 'cash' ? 'cash' : 'points',
        rewardAmount: safeNumber(q.rewardAmount, MAX_CASH),
        targetCount: safeNumber(q.targetCount, MAX_POINTS),
        currentCount: safeNumber(q.currentCount, MAX_POINTS),
        completed: Boolean(q.completed),
      }))
    : [];

  const base = {
    displayName: sanitizeDisplayName(displayName),
    points: safeNumber(state.points, MAX_POINTS),
    totalPointsEarned: safeNumber(state.totalPointsEarned, MAX_POINTS),
    cash: safeNumber(state.cash, MAX_CASH),
    pets: safePets,
    equippedPetIds: safeEquipped,
    quests: safeQuests,
    settings: {
      soundEnabled: Boolean(state.settings?.soundEnabled),
      musicEnabled: Boolean(state.settings?.musicEnabled),
      hapticEnabled: Boolean(state.settings?.hapticEnabled),
      floatingNumbersEnabled: Boolean(state.settings?.floatingNumbersEnabled),
      highPerformanceMode: Boolean(state.settings?.highPerformanceMode),
    },
    stats: {
      totalClicks: safeNumber(state.stats?.totalClicks, MAX_POINTS),
      eggsHatched: safeNumber(state.stats?.eggsHatched, MAX_POINTS),
      petsSold: safeNumber(state.stats?.petsSold, MAX_POINTS),
      totalExchanged: safeNumber(state.stats?.totalExchanged, MAX_POINTS),
      petsFused: safeNumber(state.stats?.petsFused, MAX_POINTS),
      cashSpent: safeNumber(state.stats?.cashSpent, MAX_CASH),
      pointsSpent: safeNumber(state.stats?.pointsSpent, MAX_POINTS),
    },
  };

  const cleanEmail = sanitizeEmail(email);
  return cleanEmail ? { ...base, email: cleanEmail } : base;
}

export async function loadCloudPlayer(uid: string): Promise<Record<string, unknown> | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    return snap.data() as Record<string, unknown>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudPlayer(
  uid: string,
  displayName: string,
  state: PlayerStats,
  email?: string | null
): Promise<void> {
  const path = `players/${uid}`;
  try {
    const payload = {
      uid,
      ...sanitizePlayerData(state, displayName, email),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'players', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPlayer(
  uid: string,
  displayName: string,
  state: PlayerStats,
  email?: string | null
): Promise<void> {
  const path = `players/${uid}`;
  try {
    const payload = {
      ...sanitizePlayerData(state, displayName, email),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'players', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAllCloudPlayersForAdmin(): Promise<CloudPlayerRecord[]> {
  const path = 'players';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const records: CloudPlayerRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const ts = data.updatedAt as { toMillis?: () => number } | undefined;
      const petsArr = Array.isArray(data.pets) ? data.pets : [];
      const statsObj = (data.stats && typeof data.stats === 'object'
        ? data.stats
        : {}) as Record<string, unknown>;
      return {
        uid: typeof data.uid === 'string' ? data.uid : d.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب STARK',
        email: typeof data.email === 'string' ? data.email : '',
        points: safeNumber(data.points, MAX_POINTS),
        totalPointsEarned: safeNumber(data.totalPointsEarned, MAX_POINTS),
        cash: safeNumber(data.cash, MAX_CASH),
        petsCount: petsArr.length,
        equippedPetIds: Array.isArray(data.equippedPetIds)
          ? data.equippedPetIds.filter((x): x is string => typeof x === 'string').slice(0, 4)
          : [],
        eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
        autoTapEnabled: Boolean(data.autoTapEnabled),
        autoTapExpiresAt:
          typeof data.autoTapExpiresAt === 'number' && Number.isFinite(data.autoTapExpiresAt) && data.autoTapExpiresAt > 0
            ? data.autoTapExpiresAt
            : null,
        banned: Boolean(data.banned),
        banReason: typeof data.banReason === 'string' ? data.banReason : '',
        updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
      };
    });
    records.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminGrantCurrency(
  targetUid: string,
  currentCash: number,
  currentPoints: number,
  currentTotalPointsEarned: number,
  addCash: number,
  addPoints: number
): Promise<{ cash: number; points: number; totalPointsEarned: number }> {
  const path = `players/${targetUid}`;
  const nextCash = safeNumber(currentCash + Math.max(0, addCash), MAX_CASH);
  const nextPoints = safeNumber(currentPoints + Math.max(0, addPoints), MAX_POINTS);
  const nextTotalEarned = safeNumber(
    currentTotalPointsEarned + Math.max(0, addPoints),
    MAX_POINTS
  );

  try {
    await updateDoc(doc(db, 'players', targetUid), {
      cash: nextCash,
      points: nextPoints,
      totalPointsEarned: nextTotalEarned,
      updatedAt: serverTimestamp(),
    });
    return { cash: nextCash, points: nextPoints, totalPointsEarned: nextTotalEarned };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResetPlayerPets(targetUid: string): Promise<void> {
  const path = `players/${targetUid}`;
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      pets: [],
      equippedPetIds: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFullResetPlayer(targetUid: string): Promise<void> {
  const path = `players/${targetUid}`;
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      points: 0,
      totalPointsEarned: 0,
      cash: 0,
      pets: [],
      equippedPetIds: [],
      quests: INITIAL_QUESTS.map((q) => ({ ...q, currentCount: 0, completed: false })),
      stats: {
        totalClicks: 0,
        eggsHatched: 0,
        petsSold: 0,
        totalExchanged: 0,
        petsFused: 0,
        cashSpent: 0,
        pointsSpent: 0,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResetCurrencyKeepPets(
  targetUid: string,
  currentEquippedPetIds: string[] = []
): Promise<void> {
  const path = `players/${targetUid}`;
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      points: 0,
      totalPointsEarned: 0,
      cash: 0,
      // At Lv.1 only 1 Pet slot is unlocked; all Pets remain safely in `pets` array
      equippedPetIds: currentEquippedPetIds.slice(0, 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetAutoTapByUid(
  targetUid: string,
  enabled: boolean,
  expiresAt?: number | null
): Promise<void> {
  const path = `players/${targetUid}`;
  try {
    const cleanExpiresAt =
      enabled && typeof expiresAt === 'number' && Number.isFinite(expiresAt) && expiresAt > 0
        ? Math.round(expiresAt)
        : null;
    await updateDoc(doc(db, 'players', targetUid), {
      autoTapEnabled: Boolean(enabled),
      autoTapExpiresAt: cleanExpiresAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminGiftAutoTapByEmail(
  rawEmail: string,
  enabled: boolean,
  expiresAt?: number | null
): Promise<CloudPlayerRecord | null> {
  const cleanEmail = sanitizeEmail(rawEmail);
  if (!cleanEmail) return null;
  const path = 'players';
  try {
    const q = query(collection(db, path), where('email', '==', cleanEmail), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    const data = d.data() as Record<string, unknown>;
    const targetUid = typeof data.uid === 'string' ? data.uid : d.id;
    const cleanExpiresAt =
      enabled && typeof expiresAt === 'number' && Number.isFinite(expiresAt) && expiresAt > 0
        ? Math.round(expiresAt)
        : null;
    await adminSetAutoTapByUid(targetUid, enabled, cleanExpiresAt);
    const ts = data.updatedAt as { toMillis?: () => number } | undefined;
    const petsArr = Array.isArray(data.pets) ? data.pets : [];
    const statsObj = (data.stats && typeof data.stats === 'object'
      ? data.stats
      : {}) as Record<string, unknown>;
    return {
      uid: targetUid,
      displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب STARK',
      email: typeof data.email === 'string' ? data.email : cleanEmail,
      points: safeNumber(data.points, MAX_POINTS),
      totalPointsEarned: safeNumber(data.totalPointsEarned, MAX_POINTS),
      cash: safeNumber(data.cash, MAX_CASH),
      petsCount: petsArr.length,
      equippedPetIds: Array.isArray(data.equippedPetIds)
        ? data.equippedPetIds.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : [],
      eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
      autoTapEnabled: Boolean(enabled),
      autoTapExpiresAt: cleanExpiresAt,
      banned: Boolean(data.banned),
      banReason: typeof data.banReason === 'string' ? data.banReason : '',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminFindPlayerByEmail(
  rawEmail: string
): Promise<CloudPlayerRecord | null> {
  const cleanEmail = sanitizeEmail(rawEmail);
  if (!cleanEmail) return null;
  const path = 'players';
  try {
    const q = query(collection(db, path), where('email', '==', cleanEmail), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    const data = d.data() as Record<string, unknown>;
    const ts = data.updatedAt as { toMillis?: () => number } | undefined;
    const petsArr = Array.isArray(data.pets) ? data.pets : [];
    const statsObj = (data.stats && typeof data.stats === 'object'
      ? data.stats
      : {}) as Record<string, unknown>;
    return {
      uid: typeof data.uid === 'string' ? data.uid : d.id,
      displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب STARK',
      email: typeof data.email === 'string' ? data.email : cleanEmail,
      points: safeNumber(data.points, MAX_POINTS),
      totalPointsEarned: safeNumber(data.totalPointsEarned, MAX_POINTS),
      cash: safeNumber(data.cash, MAX_CASH),
      petsCount: petsArr.length,
      equippedPetIds: Array.isArray(data.equippedPetIds)
        ? data.equippedPetIds.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : [],
      eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
      autoTapEnabled: Boolean(data.autoTapEnabled),
      autoTapExpiresAt:
        typeof data.autoTapExpiresAt === 'number' && Number.isFinite(data.autoTapExpiresAt) && data.autoTapExpiresAt > 0
          ? data.autoTapExpiresAt
          : null,
      banned: Boolean(data.banned),
      banReason: typeof data.banReason === 'string' ? data.banReason : '',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSetPlayerBan(
  targetUid: string,
  banned: boolean,
  reason = ''
): Promise<void> {
  const path = `players/${targetUid}`;
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      banned: Boolean(banned),
      banReason: banned ? String(reason).trim().slice(0, 200) : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSiteConfig(
  onUpdate: (config: SiteConfigState) => void
): () => void {
  const ref = doc(db, 'siteConfig', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ isClosed: false, maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onUpdate({
        isClosed: Boolean(data.isClosed),
        maintenanceMessage:
          typeof data.maintenanceMessage === 'string' && data.maintenanceMessage.trim().length > 0
            ? data.maintenanceMessage
            : DEFAULT_MAINTENANCE_MESSAGE,
      });
    },
    () => {
      // Fail open gracefully if siteConfig hasn't been created yet or network blips
      onUpdate({ isClosed: false, maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE });
    }
  );
}

export async function adminUpdateSiteConfig(
  isClosed: boolean,
  maintenanceMessage: string
): Promise<void> {
  const path = 'siteConfig/main';
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      isClosed: Boolean(isClosed),
      maintenanceMessage: String(maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE)
        .trim()
        .slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
