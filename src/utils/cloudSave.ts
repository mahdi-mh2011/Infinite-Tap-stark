import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { INITIAL_QUESTS, PET_DEFINITIONS, VALID_PET_ID_SET } from '../data/pets';
import { PetInstance, PlayerStats } from '../types';
import { getLevelInfo } from './level';
import {
  INFINITY_TAB_ONE_CASH_BONUS,
  SubscriptionDurationKey,
  computeExpiryFromDuration,
  getInfinityTabOnePlanPriceCash,
} from './subscription';

export const ADMIN_EMAIL = 'jafarmhmd04@gmail.com';

export function isAdminUser(user: FirebaseUser | null | undefined): boolean {
  return Boolean(
    user &&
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
  starkId: string;
  privateStarkId: string;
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
  infinityTabOneEnabled?: boolean;
  infinityTabOneExpiresAt?: number | null;
  banned: boolean;
  banReason: string;
  updatedAtMs: number;
}

export interface CloudPlayerFullDossier extends CloudPlayerRecord {
  photoURL: string;
  pets: PetInstance[];
  totalClicks: number;
  petsSold: number;
  totalExchanged: number;
  petsFused: number;
  cashSpent: number;
  pointsSpent: number;
  questsCompletedCount: number;
  questsTotalCount: number;
  clanId: string | null;
  clanName: string | null;
  warnings: number;
  createdAtMs: number;
}

export function isValidStarkId(raw: string | null | undefined): raw is string {
  return typeof raw === 'string' && /^\d{6}$/.test(raw.trim());
}

export function isValidLegacyStarkId(raw: string | null | undefined): raw is string {
  return typeof raw === 'string' && /^\d{4}$/.test(raw.trim());
}

export function isValidPrivateStarkId(raw: string | null | undefined): raw is string {
  return isValidLegacyStarkId(raw);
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

const cachedStarkIdByUid = new Map<string, string>();
const cachedStarkLevelByUid = new Map<string, number>();

export async function createCloudPlayer(
  uid: string,
  displayName: string,
  state: PlayerStats,
  email?: string | null
): Promise<void> {
  const path = `players/${uid}`;
  try {
    const cleanData = sanitizePlayerData(state, displayName, email);
    const currentLevel = Math.max(
      1,
      Math.min(100000, Math.floor(getLevelInfo(cleanData.totalPointsEarned).level))
    );
    const payload = {
      uid,
      ...cleanData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'players', uid), payload);
    const knownStarkId = cachedStarkIdByUid.get(uid);
    if (knownStarkId && cachedStarkLevelByUid.get(uid) !== currentLevel) {
      cachedStarkLevelByUid.set(uid, currentLevel);
      void updateDoc(doc(db, 'starkDirectory', knownStarkId), {
        displayName: cleanData.displayName,
        level: currentLevel,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    if ((email ?? '').toLowerCase() === ADMIN_EMAIL) {
      void deleteDoc(doc(db, 'leaderboard', uid)).catch(() => {});
    } else if (!state.banned) {
      void syncLeaderboardEntry({
        uid,
        displayName: cleanData.displayName,
        starkId: knownStarkId ?? '',
        totalPointsEarned: cleanData.totalPointsEarned,
        email,
      }).catch(() => {});
    }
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
    const cleanData = sanitizePlayerData(state, displayName, email);
    const currentLevel = Math.max(
      1,
      Math.min(100000, Math.floor(getLevelInfo(cleanData.totalPointsEarned).level))
    );
    const payload = {
      ...cleanData,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'players', uid), payload);
    const knownStarkId = cachedStarkIdByUid.get(uid);
    if (knownStarkId && cachedStarkLevelByUid.get(uid) !== currentLevel) {
      cachedStarkLevelByUid.set(uid, currentLevel);
      void updateDoc(doc(db, 'starkDirectory', knownStarkId), {
        displayName: cleanData.displayName,
        level: currentLevel,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    if ((email ?? '').toLowerCase() === ADMIN_EMAIL) {
      void deleteDoc(doc(db, 'leaderboard', uid)).catch(() => {});
    } else if (!state.banned) {
      void syncLeaderboardEntry({
        uid,
        displayName: cleanData.displayName,
        starkId: knownStarkId ?? '',
        totalPointsEarned: cleanData.totalPointsEarned,
        email,
      }).catch(() => {});
    }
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
        starkId: isValidStarkId(data.starkId as string) ? String(data.starkId) : '',
        privateStarkId: isValidPrivateStarkId(data.privateStarkId as string)
          ? String(data.privateStarkId)
          : '',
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
        infinityTabOneEnabled: Boolean(data.infinityTabOneEnabled),
        infinityTabOneExpiresAt:
          typeof data.infinityTabOneExpiresAt === 'number' &&
          Number.isFinite(data.infinityTabOneExpiresAt) &&
          data.infinityTabOneExpiresAt > 0
            ? data.infinityTabOneExpiresAt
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

export function subscribeMyCloudPlayer(
  uid: string,
  onUpdate: (data: Record<string, unknown>, hasPendingWrites: boolean) => void
): () => void {
  const ref = doc(db, 'players', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      onUpdate(snap.data() as Record<string, unknown>, snap.metadata.hasPendingWrites);
    },
    () => {
      // Ignore transient listener errors; initial load & manual refresh still work
    }
  );
}

export async function adminGiftPetByUid(
  targetUid: string,
  petId: string,
  isGolden = false
): Promise<{ petsCount: number; instanceId: string }> {
  const cleanPetId = String(petId || '').trim();
  if (!VALID_PET_ID_SET.has(cleanPetId)) {
    throw new Error('معرف الـ Pet غير صالح.');
  }
  const path = `players/${targetUid}`;
  try {
    const snap = await getDoc(doc(db, 'players', targetUid));
    if (!snap.exists()) {
      throw new Error('لم يتم العثور على بيانات اللاعب.');
    }
    const data = snap.data() as Record<string, unknown>;
    const existingPets = Array.isArray(data.pets) ? (data.pets as PetInstance[]) : [];
    const instanceId = `gift_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const newPet: PetInstance = {
      instanceId,
      petId: cleanPetId,
      isGolden: Boolean(isGolden),
      obtainedAt: Date.now(),
    };
    const nextPets = [...existingPets, newPet].slice(-MAX_PETS).map((p) => ({
      instanceId: String(p.instanceId || '').slice(0, 64),
      petId: String(p.petId || '').slice(0, 64),
      isGolden: Boolean(p.isGolden),
      obtainedAt:
        typeof p.obtainedAt === 'number' && Number.isFinite(p.obtainedAt)
          ? p.obtainedAt
          : Date.now(),
    }));
    await updateDoc(doc(db, 'players', targetUid), {
      pets: nextPets,
      updatedAt: serverTimestamp(),
    });
    return { petsCount: nextPets.length, instanceId };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminGiftPetByEmail(
  rawEmail: string,
  petId: string,
  isGolden = false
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
    const res = await adminGiftPetByUid(targetUid, petId, isGolden);
    const ts = data.updatedAt as { toMillis?: () => number } | undefined;
    const statsObj = (data.stats && typeof data.stats === 'object'
      ? data.stats
      : {}) as Record<string, unknown>;
    return {
      uid: targetUid,
      starkId: isValidStarkId(data.starkId as string) ? String(data.starkId) : '',
      privateStarkId: isValidPrivateStarkId(data.privateStarkId as string)
        ? String(data.privateStarkId)
        : '',
      displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب STARK',
      email: typeof data.email === 'string' ? data.email : cleanEmail,
      points: safeNumber(data.points, MAX_POINTS),
      totalPointsEarned: safeNumber(data.totalPointsEarned, MAX_POINTS),
      cash: safeNumber(data.cash, MAX_CASH),
      petsCount: res.petsCount,
      equippedPetIds: Array.isArray(data.equippedPetIds)
        ? data.equippedPetIds.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : [],
      eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
      autoTapEnabled: Boolean(data.autoTapEnabled),
      autoTapExpiresAt:
        typeof data.autoTapExpiresAt === 'number' && Number.isFinite(data.autoTapExpiresAt) && data.autoTapExpiresAt > 0
          ? data.autoTapExpiresAt
          : null,
      infinityTabOneEnabled: Boolean(data.infinityTabOneEnabled),
      infinityTabOneExpiresAt:
        typeof data.infinityTabOneExpiresAt === 'number' &&
        Number.isFinite(data.infinityTabOneExpiresAt) &&
        data.infinityTabOneExpiresAt > 0
          ? data.infinityTabOneExpiresAt
          : null,
      banned: Boolean(data.banned),
      banReason: typeof data.banReason === 'string' ? data.banReason : '',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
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
      starkId: isValidStarkId(data.starkId as string) ? String(data.starkId) : '',
      privateStarkId: isValidPrivateStarkId(data.privateStarkId as string)
        ? String(data.privateStarkId)
        : '',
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
      infinityTabOneEnabled: Boolean(data.infinityTabOneEnabled),
      infinityTabOneExpiresAt:
        typeof data.infinityTabOneExpiresAt === 'number' &&
        Number.isFinite(data.infinityTabOneExpiresAt) &&
        data.infinityTabOneExpiresAt > 0
          ? data.infinityTabOneExpiresAt
          : null,
      banned: Boolean(data.banned),
      banReason: typeof data.banReason === 'string' ? data.banReason : '',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function subscribeSelfToInfinityTabOne(params: {
  uid: string;
  duration: SubscriptionDurationKey;
  isAdmin?: boolean;
}): Promise<{
  nextCash: number;
  nextExpiresAt: number | null;
  pricePaid: number;
  bonusCash: number;
}> {
  const isOwnerAdmin = Boolean(params.isAdmin);
  const effectiveDuration: SubscriptionDurationKey =
    isOwnerAdmin && params.duration === 'unlimited' ? 'unlimited' : 'month';
  const priceCash = isOwnerAdmin ? 0 : getInfinityTabOnePlanPriceCash(effectiveDuration);
  const playerRef = doc(db, 'players', params.uid);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists()) {
        throw new Error('يرجى حفظ حسابك أولاً قبل الاشتراك.');
      }
      const data = snap.data() as Record<string, unknown>;
      if (data.banned === true && !isOwnerAdmin) {
        throw new Error('لا يمكن إتمام الاشتراك الآن.');
      }

      const currentCash = safeNumber(data.cash, MAX_CASH);
      if (!isOwnerAdmin && currentCash + 0.001 < priceCash) {
        throw new Error(`رصيد الكاش غير كافٍ! تحتاج إلى $${priceCash.toLocaleString()} كاش.`);
      }

      const currentExpiry =
        typeof data.infinityTabOneExpiresAt === 'number' &&
        Number.isFinite(data.infinityTabOneExpiresAt) &&
        data.infinityTabOneExpiresAt > 0
          ? data.infinityTabOneExpiresAt
          : typeof data.autoTapExpiresAt === 'number' &&
            Number.isFinite(data.autoTapExpiresAt) &&
            data.autoTapExpiresAt > 0
            ? data.autoTapExpiresAt
            : null;

      const nextExpiresAt =
        isOwnerAdmin && effectiveDuration === 'unlimited'
          ? null
          : computeExpiryFromDuration(effectiveDuration, currentExpiry);

      const nextCash = safeNumber(
        Math.max(0, currentCash - priceCash + INFINITY_TAB_ONE_CASH_BONUS),
        MAX_CASH
      );

      if (isOwnerAdmin) {
        tx.update(playerRef, {
          cash: nextCash,
          autoTapEnabled: true,
          autoTapExpiresAt: nextExpiresAt,
          infinityTabOneEnabled: true,
          infinityTabOneExpiresAt: nextExpiresAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        const statsObj = (data.stats && typeof data.stats === 'object'
          ? data.stats
          : {}) as Record<string, unknown>;
        const nextStats = {
          totalClicks: safeNumber(statsObj.totalClicks, MAX_POINTS),
          eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
          petsSold: safeNumber(statsObj.petsSold, MAX_POINTS),
          totalExchanged: safeNumber(statsObj.totalExchanged, MAX_POINTS),
          petsFused: safeNumber(statsObj.petsFused, MAX_POINTS),
          cashSpent: safeNumber(safeNumber(statsObj.cashSpent, MAX_CASH) + priceCash, MAX_CASH),
          pointsSpent: safeNumber(statsObj.pointsSpent, MAX_POINTS),
        };
        tx.update(playerRef, {
          cash: nextCash,
          autoTapEnabled: true,
          autoTapExpiresAt: nextExpiresAt,
          infinityTabOneEnabled: true,
          infinityTabOneExpiresAt: nextExpiresAt,
          stats: nextStats,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        nextCash,
        nextExpiresAt,
        pricePaid: priceCash,
        bonusCash: INFINITY_TAB_ONE_CASH_BONUS,
      };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes('Firebase') &&
      !error.message.includes('permission') &&
      !error.message.includes('PERMISSION_DENIED')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `players/${params.uid}`);
  }
}

export async function adminSetInfinityTabOneByUid(
  targetUid: string,
  enabled: boolean,
  expiresAt?: number | null,
  grantBonusCash = true
): Promise<void> {
  const path = `players/${targetUid}`;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'players', targetUid);
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('لم يتم العثور على حساب اللاعب.');
      }
      const data = snap.data() as Record<string, unknown>;
      const cleanExpiresAt =
        enabled && typeof expiresAt === 'number' && Number.isFinite(expiresAt) && expiresAt > 0
          ? Math.round(expiresAt)
          : null;
      const currentCash = safeNumber(data.cash, MAX_CASH);
      const nextCash =
        enabled && grantBonusCash
          ? safeNumber(currentCash + INFINITY_TAB_ONE_CASH_BONUS, MAX_CASH)
          : currentCash;
      tx.update(ref, {
        cash: nextCash,
        autoTapEnabled: Boolean(enabled),
        autoTapExpiresAt: cleanExpiresAt,
        infinityTabOneEnabled: Boolean(enabled),
        infinityTabOneExpiresAt: cleanExpiresAt,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminGiftInfinityTabOneByEmail(
  rawEmail: string,
  enabled: boolean,
  duration: SubscriptionDurationKey = 'month'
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
    const currentExpiry =
      typeof data.infinityTabOneExpiresAt === 'number' &&
      Number.isFinite(data.infinityTabOneExpiresAt) &&
      data.infinityTabOneExpiresAt > 0
        ? data.infinityTabOneExpiresAt
        : null;
    const expiresAt = enabled ? computeExpiryFromDuration(duration, currentExpiry) : null;
    await adminSetInfinityTabOneByUid(targetUid, enabled, expiresAt, enabled);
    const ts = data.updatedAt as { toMillis?: () => number } | undefined;
    const petsArr = Array.isArray(data.pets) ? data.pets : [];
    const statsObj = (data.stats && typeof data.stats === 'object'
      ? data.stats
      : {}) as Record<string, unknown>;
    const currentCash = safeNumber(data.cash, MAX_CASH);
    return {
      uid: targetUid,
      starkId: isValidStarkId(data.starkId as string) ? String(data.starkId) : '',
      privateStarkId: isValidPrivateStarkId(data.privateStarkId as string)
        ? String(data.privateStarkId)
        : '',
      displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب STARK',
      email: typeof data.email === 'string' ? data.email : cleanEmail,
      points: safeNumber(data.points, MAX_POINTS),
      totalPointsEarned: safeNumber(data.totalPointsEarned, MAX_POINTS),
      cash: enabled ? safeNumber(currentCash + INFINITY_TAB_ONE_CASH_BONUS, MAX_CASH) : currentCash,
      petsCount: petsArr.length,
      equippedPetIds: Array.isArray(data.equippedPetIds)
        ? data.equippedPetIds.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : [],
      eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
      autoTapEnabled: Boolean(enabled),
      autoTapExpiresAt: expiresAt,
      infinityTabOneEnabled: Boolean(enabled),
      infinityTabOneExpiresAt: expiresAt,
      banned: Boolean(data.banned),
      banReason: typeof data.banReason === 'string' ? data.banReason : '',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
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
      starkId: isValidStarkId(data.starkId as string) ? String(data.starkId) : '',
      privateStarkId: isValidPrivateStarkId(data.privateStarkId as string)
        ? String(data.privateStarkId)
        : '',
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
      infinityTabOneEnabled: Boolean(data.infinityTabOneEnabled),
      infinityTabOneExpiresAt:
        typeof data.infinityTabOneExpiresAt === 'number' &&
        Number.isFinite(data.infinityTabOneExpiresAt) &&
        data.infinityTabOneExpiresAt > 0
          ? data.infinityTabOneExpiresAt
          : null,
      banned: Boolean(data.banned),
      banReason: typeof data.banReason === 'string' ? data.banReason : '',
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminLookupPlayerFullByStarkIdOrQuery(
  rawQuery: string
): Promise<CloudPlayerFullDossier | null> {
  const clean = String(rawQuery || '').trim().replace(/^#/, '');
  if (!clean) return null;

  let docId = '';
  let playerData: Record<string, unknown> | null = null;

  try {
    if (/^\d{4}$/.test(clean)) {
      const q = query(collection(db, 'players'), where('privateStarkId', '==', clean), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        docId = snap.docs[0].id;
        playerData = snap.docs[0].data() as Record<string, unknown>;
      } else {
        const privSnap = await getDoc(doc(db, 'starkPrivateDirectory', clean));
        if (privSnap.exists()) {
          const privUid = String((privSnap.data() as Record<string, unknown>).uid || '');
          if (privUid) {
            const pSnap = await getDoc(doc(db, 'players', privUid));
            if (pSnap.exists()) {
              docId = pSnap.id;
              playerData = pSnap.data() as Record<string, unknown>;
            }
          }
        }
      }
    } else if (/^\d{6}$/.test(clean)) {
      const q = query(collection(db, 'players'), where('starkId', '==', clean), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        docId = snap.docs[0].id;
        playerData = snap.docs[0].data() as Record<string, unknown>;
      } else {
        const dirSnap = await getDoc(doc(db, 'starkDirectory', clean));
        if (dirSnap.exists()) {
          const dirUid = String((dirSnap.data() as Record<string, unknown>).uid || '');
          if (dirUid) {
            const pSnap = await getDoc(doc(db, 'players', dirUid));
            if (pSnap.exists()) {
              docId = pSnap.id;
              playerData = pSnap.data() as Record<string, unknown>;
            }
          }
        }
      }
    } else if (clean.includes('@')) {
      const q = query(
        collection(db, 'players'),
        where('email', '==', sanitizeEmail(clean)),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        docId = snap.docs[0].id;
        playerData = snap.docs[0].data() as Record<string, unknown>;
      }
    } else {
      const pSnap = await getDoc(doc(db, 'players', clean));
      if (pSnap.exists()) {
        docId = pSnap.id;
        playerData = pSnap.data() as Record<string, unknown>;
      }
    }

    if (!playerData || !docId) return null;

    const uid = typeof playerData.uid === 'string' && playerData.uid ? playerData.uid : docId;
    let banDocData: Record<string, unknown> | null = null;
    try {
      const bSnap = await getDoc(doc(db, 'bans', uid));
      if (bSnap.exists()) {
        banDocData = bSnap.data() as Record<string, unknown>;
      }
    } catch {
      // Ignore ban lookup error
    }

    const updatedTs = playerData.updatedAt as { toMillis?: () => number } | undefined;
    const createdTs = playerData.createdAt as { toMillis?: () => number } | undefined;
    const statsObj = (
      playerData.stats && typeof playerData.stats === 'object' ? playerData.stats : {}
    ) as Record<string, unknown>;
    const rawPets = Array.isArray(playerData.pets) ? playerData.pets : [];
    const pets: PetInstance[] = rawPets
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p) => ({
        instanceId: String(p.instanceId || ''),
        petId: String(p.petId || ''),
        isGolden: Boolean(p.isGolden),
        obtainedAt: typeof p.obtainedAt === 'number' && Number.isFinite(p.obtainedAt) ? p.obtainedAt : 0,
      }));
    const rawQuests = Array.isArray(playerData.quests) ? playerData.quests : [];
    const questsCompletedCount = rawQuests.filter(
      (q) => Boolean(q && typeof q === 'object' && (q as Record<string, unknown>).completed === true)
    ).length;

    const banWarnings =
      banDocData && typeof banDocData.warnings === 'number' && Number.isFinite(banDocData.warnings)
        ? Math.max(0, Math.floor(banDocData.warnings))
        : 0;
    const effectiveBanned = Boolean(banDocData?.banned ?? playerData.banned);
    const effectiveBanReason =
      typeof banDocData?.reason === 'string' && banDocData.reason
        ? banDocData.reason
        : typeof playerData.banReason === 'string'
          ? playerData.banReason
          : '';

    return {
      uid,
      starkId: isValidStarkId(playerData.starkId as string) ? String(playerData.starkId) : '',
      privateStarkId: isValidPrivateStarkId(playerData.privateStarkId as string)
        ? String(playerData.privateStarkId)
        : '',
      displayName: typeof playerData.displayName === 'string' ? playerData.displayName : 'لاعب STARK',
      email: typeof playerData.email === 'string' ? playerData.email : '',
      photoURL: typeof playerData.photoURL === 'string' ? playerData.photoURL : '',
      points: safeNumber(playerData.points, MAX_POINTS),
      totalPointsEarned: safeNumber(playerData.totalPointsEarned, MAX_POINTS),
      cash: safeNumber(playerData.cash, MAX_CASH),
      pets,
      petsCount: pets.length,
      equippedPetIds: Array.isArray(playerData.equippedPetIds)
        ? playerData.equippedPetIds.filter((x): x is string => typeof x === 'string').slice(0, 4)
        : [],
      totalClicks: safeNumber(statsObj.totalClicks, MAX_POINTS),
      eggsHatched: safeNumber(statsObj.eggsHatched, MAX_POINTS),
      petsSold: safeNumber(statsObj.petsSold, MAX_POINTS),
      totalExchanged: safeNumber(statsObj.totalExchanged, MAX_POINTS),
      petsFused: safeNumber(statsObj.petsFused, MAX_POINTS),
      cashSpent: safeNumber(statsObj.cashSpent, MAX_CASH),
      pointsSpent: safeNumber(statsObj.pointsSpent, MAX_POINTS),
      questsCompletedCount,
      questsTotalCount: rawQuests.length,
      autoTapEnabled: Boolean(playerData.autoTapEnabled),
      autoTapExpiresAt:
        typeof playerData.autoTapExpiresAt === 'number' &&
        Number.isFinite(playerData.autoTapExpiresAt) &&
        playerData.autoTapExpiresAt > 0
          ? playerData.autoTapExpiresAt
          : null,
      infinityTabOneEnabled: Boolean(playerData.infinityTabOneEnabled),
      infinityTabOneExpiresAt:
        typeof playerData.infinityTabOneExpiresAt === 'number' &&
        Number.isFinite(playerData.infinityTabOneExpiresAt) &&
        playerData.infinityTabOneExpiresAt > 0
          ? playerData.infinityTabOneExpiresAt
          : null,
      clanId: typeof playerData.clanId === 'string' ? playerData.clanId : null,
      clanName: typeof playerData.clanName === 'string' ? playerData.clanName : null,
      banned: effectiveBanned,
      banReason: effectiveBanReason,
      warnings: banWarnings,
      createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : 0,
      updatedAtMs: updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `players/${clean}`);
  }
}

export async function adminSetPlayerBan(
  targetUid: string,
  banned: boolean,
  reason = '',
  meta?: { displayName?: string; email?: string; offendingMessage?: string }
): Promise<void> {
  const cleanReason = banned ? String(reason).trim().slice(0, 200) : '';
  const banRef = doc(db, 'bans', targetUid);

  try {
    const playerRef = doc(db, 'players', targetUid);
    const playerSnap = await getDoc(playerRef);
    const pData = playerSnap.exists() ? (playerSnap.data() as Record<string, unknown>) : null;
    // Bans are strictly chat-only (watch-only) — clear any legacy account/game lock on the player doc
    if (pData && (pData.banned === true || (typeof pData.banReason === 'string' && pData.banReason))) {
      await updateDoc(playerRef, {
        banned: false,
        banReason: '',
        updatedAt: serverTimestamp(),
      });
    }

    const banSnap = await getDoc(banRef);
    const existingData = banSnap.exists() ? (banSnap.data() as Record<string, unknown>) : null;
    const prevWarnings =
      existingData && typeof existingData.warnings === 'number' && Number.isFinite(existingData.warnings)
        ? Math.max(0, Math.floor(existingData.warnings))
        : 0;
    const nextWarnings = banned ? Math.min(100, Math.max(2, prevWarnings)) : 0;

    const displayName = sanitizeDisplayName(
      meta?.displayName || (typeof pData?.displayName === 'string' ? pData.displayName : 'لاعب STARK')
    );
    const email = sanitizeEmail(
      meta?.email || (typeof pData?.email === 'string' ? pData.email : '')
    );

    if (!banSnap.exists()) {
      await setDoc(banRef, {
        uid: targetUid,
        displayName,
        ...(email ? { email } : {}),
        banned: Boolean(banned),
        warnings: nextWarnings,
        reason: cleanReason,
        source: 'admin',
        ...(meta?.offendingMessage
          ? { offendingMessage: String(meta.offendingMessage).trim().slice(0, 300) }
          : {}),
        bannedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(banRef, {
        displayName,
        ...(email ? { email } : {}),
        banned: Boolean(banned),
        warnings: nextWarnings,
        reason: cleanReason,
        source: 'admin',
        ...(meta?.offendingMessage
          ? { offendingMessage: String(meta.offendingMessage).trim().slice(0, 300) }
          : { offendingMessage: '' }),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bans/${targetUid}`);
  }
}

export async function adminWarnPlayerChat(
  targetUid: string,
  reason = '',
  meta?: { displayName?: string; email?: string; offendingMessage?: string }
): Promise<{ warnings: number; banned: boolean }> {
  const cleanReason =
    String(reason || '').trim().slice(0, 200) ||
    'تحذير أول: يرجى الالتزام بقوانين الاحترام في الشات.';
  const banRef = doc(db, 'bans', targetUid);

  try {
    const banSnap = await getDoc(banRef);
    const existingData = banSnap.exists() ? (banSnap.data() as Record<string, unknown>) : null;
    const prevWarnings =
      existingData && typeof existingData.warnings === 'number' && Number.isFinite(existingData.warnings)
        ? Math.max(0, Math.floor(existingData.warnings))
        : 0;
    const alreadyBanned = Boolean(existingData?.banned);
    const nextWarnings = Math.min(100, prevWarnings + 1);
    const shouldBan = alreadyBanned || nextWarnings >= 2;

    const displayName = sanitizeDisplayName(
      meta?.displayName ||
        (typeof existingData?.displayName === 'string' ? existingData.displayName : 'لاعب STARK')
    );
    const email = sanitizeEmail(
      meta?.email || (typeof existingData?.email === 'string' ? existingData.email : '')
    );

    if (!banSnap.exists()) {
      await setDoc(banRef, {
        uid: targetUid,
        displayName,
        ...(email ? { email } : {}),
        banned: false,
        warnings: 1,
        reason: cleanReason,
        source: 'admin',
        ...(meta?.offendingMessage
          ? { offendingMessage: String(meta.offendingMessage).trim().slice(0, 300) }
          : {}),
        bannedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { warnings: 1, banned: false };
    }

    await updateDoc(banRef, {
      displayName,
      ...(email ? { email } : {}),
      banned: shouldBan,
      warnings: nextWarnings,
      reason: cleanReason,
      source: 'admin',
      ...(meta?.offendingMessage
        ? { offendingMessage: String(meta.offendingMessage).trim().slice(0, 300) }
        : {}),
      updatedAt: serverTimestamp(),
    });
    return { warnings: nextWarnings, banned: shouldBan };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bans/${targetUid}`);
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

export type SupportTicketStatus = 'pending' | 'replied' | 'closed';

export interface SupportTicketRecord {
  id: string;
  uid: string;
  email: string;
  name: string;
  privateStarkId?: string;
  starkId?: string;
  message: string;
  adminReply: string;
  status: SupportTicketStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

function mapSupportTicket(id: string, data: Record<string, unknown>): SupportTicketRecord {
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const rawStatus = data.status;
  const status: SupportTicketStatus =
    rawStatus === 'replied' || rawStatus === 'closed' ? rawStatus : 'pending';
  return {
    id,
    uid: typeof data.uid === 'string' ? data.uid : '',
    email: typeof data.email === 'string' ? data.email : '',
    name: typeof data.name === 'string' ? data.name : 'لاعب STARK',
    privateStarkId: isValidPrivateStarkId(data.privateStarkId as string)
      ? String(data.privateStarkId)
      : '',
    starkId: isValidStarkId(data.starkId as string) ? String(data.starkId) : '',
    message: typeof data.message === 'string' ? data.message : '',
    adminReply: typeof data.adminReply === 'string' ? data.adminReply : '',
    status,
    createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : 0,
    updatedAtMs: updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : 0,
  };
}

export async function createSupportTicket(
  uid: string,
  email: string | null | undefined,
  name: string | null | undefined,
  message: string,
  ids?: { privateStarkId?: string | null; starkId?: string | null }
): Promise<string> {
  const ticketRef = doc(collection(db, 'supportTickets'));
  const path = `supportTickets/${ticketRef.id}`;
  const cleanPrivateId = isValidPrivateStarkId(ids?.privateStarkId)
    ? ids!.privateStarkId.trim()
    : '';
  const cleanGameId = isValidStarkId(ids?.starkId) ? ids!.starkId.trim() : '';
  try {
    await setDoc(ticketRef, {
      uid,
      email: sanitizeEmail(email) || 'no-email@stark.game',
      name: sanitizeDisplayName(name),
      ...(cleanPrivateId ? { privateStarkId: cleanPrivateId } : {}),
      ...(cleanGameId ? { starkId: cleanGameId } : {}),
      message: String(message || '').trim().slice(0, 500) || 'طلب التواصل مع موظف مختص',
      adminReply: '',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ticketRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendSupportTicketFollowUp(
  ticketId: string,
  previousMessage: string,
  followUpText: string,
  status: 'pending' | 'replied' = 'pending'
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  const cleanNext = String(followUpText || '').trim();
  if (!cleanNext) return;
  const combinedRaw = previousMessage.trim()
    ? `${previousMessage.trim()}\n— ${cleanNext}`
    : cleanNext;
  const safeMessage =
    combinedRaw.length <= 500 ? combinedRaw : combinedRaw.slice(combinedRaw.length - 500);
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      message: safeMessage,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMySupportTickets(
  uid: string,
  onUpdate: (tickets: SupportTicketRecord[]) => void,
  onError?: () => void
): () => void {
  const q = query(collection(db, 'supportTickets'), where('uid', '==', uid), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapSupportTicket(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    () => {
      onError?.();
    }
  );
}

export async function adminListSupportTickets(): Promise<SupportTicketRecord[]> {
  const path = 'supportTickets';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) =>
      mapSupportTicket(d.id, d.data() as Record<string, unknown>)
    );
    list.sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return b.updatedAtMs - a.updatedAtMs;
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function adminSubscribeSupportTickets(
  onUpdate: (tickets: SupportTicketRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'supportTickets'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapSupportTicket(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return b.updatedAtMs - a.updatedAtMs;
      });
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function adminReplySupportTicket(
  ticketId: string,
  adminReply: string,
  status: 'replied' | 'closed' = 'replied'
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      adminReply: String(adminReply || '').trim().slice(0, 1000),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// STARK Account 6-Digit ID Directory, Friends & Atomic Transfers
// =========================================================================

export interface StarkPublicProfile {
  starkId: string;
  uid: string;
  displayName: string;
  level: number;
}

export interface FriendTransferRecord {
  id: string;
  senderUid: string;
  senderStarkId: string;
  senderName: string;
  recipientUid: string;
  recipientStarkId: string;
  recipientName: string;
  type: 'cash' | 'pet' | 'infinity_tab_one';
  cashAmount: number;
  pet: PetInstance | null;
  subscriptionDuration?: SubscriptionDurationKey;
  status: 'pending' | 'claimed';
  hiddenBySender?: boolean;
  hiddenByRecipient?: boolean;
  createdAtMs: number;
  claimedAtMs: number | null;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface FriendRequestRecord {
  id: string;
  senderUid: string;
  senderStarkId: string;
  senderName: string;
  senderLevel: number;
  recipientUid: string;
  recipientStarkId: string;
  recipientName: string;
  recipientLevel: number;
  status: FriendRequestStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

function generateRandom6DigitId(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function ensurePlayerStarkId(
  uid: string,
  displayName: string,
  level = 1
): Promise<string> {
  const safeName = sanitizeDisplayName(displayName);
  const safeLevel = Math.max(1, Math.min(100000, Math.floor(level || 1)));
  const playerRef = doc(db, 'players', uid);

  const playerSnap = await getDoc(playerRef);
  if (playerSnap.exists()) {
    const existingData = playerSnap.data() as Record<string, unknown>;
    const existingStarkId =
      typeof existingData.starkId === 'string' ? existingData.starkId.trim() : '';
    if (isValidStarkId(existingStarkId)) {
      cachedStarkIdByUid.set(uid, existingStarkId);
      cachedStarkLevelByUid.set(uid, safeLevel);
      const dirRef = doc(db, 'starkDirectory', existingStarkId);
      const dirSnap = await getDoc(dirRef);
      if (!dirSnap.exists()) {
        await setDoc(dirRef, {
          starkId: existingStarkId,
          uid,
          displayName: safeName,
          level: safeLevel,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const dirData = dirSnap.data() as Record<string, unknown>;
        if (dirData.uid === uid && (dirData.displayName !== safeName || dirData.level !== safeLevel)) {
          await updateDoc(dirRef, {
            displayName: safeName,
            level: safeLevel,
            updatedAt: serverTimestamp(),
          });
        }
      }
      return existingStarkId;
    }
  }

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = generateRandom6DigitId();
    const dirRef = doc(db, 'starkDirectory', candidate);
    try {
      const assigned = await runTransaction(db, async (tx) => {
        const pSnap = await tx.get(playerRef);
        if (!pSnap.exists()) {
          throw new Error('PLAYER_DOC_MISSING');
        }
        const pData = pSnap.data() as Record<string, unknown>;
        const currentId = typeof pData.starkId === 'string' ? pData.starkId.trim() : '';
        if (isValidStarkId(currentId)) {
          return currentId;
        }
        const dSnap = await tx.get(dirRef);
        if (dSnap.exists()) {
          throw new Error('STARK_ID_COLLISION');
        }

        tx.set(dirRef, {
          starkId: candidate,
          uid,
          displayName: safeName,
          level: safeLevel,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.update(playerRef, {
          starkId: candidate,
          updatedAt: serverTimestamp(),
        });
        return candidate;
      });
      cachedStarkIdByUid.set(uid, assigned);
      cachedStarkLevelByUid.set(uid, safeLevel);
      return assigned;
    } catch (err) {
      if (err instanceof Error && err.message === 'STARK_ID_COLLISION') {
        continue;
      }
      handleFirestoreError(err, OperationType.WRITE, `starkDirectory/${candidate}`);
    }
  }

  throw new Error('تعذر توليد معرف اللعبة الفريد الآن، يرجى المحاولة مرة أخرى.');
}

function generateRandom4DigitId(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export async function ensurePlayerPrivateStarkId(uid: string): Promise<string> {
  const playerRef = doc(db, 'players', uid);
  const playerSnap = await getDoc(playerRef);
  if (playerSnap.exists()) {
    const existingData = playerSnap.data() as Record<string, unknown>;
    const existingPrivateId =
      typeof existingData.privateStarkId === 'string'
        ? existingData.privateStarkId.trim()
        : '';
    if (isValidPrivateStarkId(existingPrivateId)) {
      const privRef = doc(db, 'starkPrivateDirectory', existingPrivateId);
      try {
        const privSnap = await getDoc(privRef);
        if (!privSnap.exists()) {
          await setDoc(privRef, {
            privateStarkId: existingPrivateId,
            uid,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore if directory already registered
      }
      return existingPrivateId;
    }
  }

  for (let attempt = 0; attempt < 35; attempt += 1) {
    const candidate = generateRandom4DigitId();
    const privRef = doc(db, 'starkPrivateDirectory', candidate);
    try {
      const assigned = await runTransaction(db, async (tx) => {
        const pSnap = await tx.get(playerRef);
        if (!pSnap.exists()) {
          throw new Error('PLAYER_DOC_MISSING');
        }
        const pData = pSnap.data() as Record<string, unknown>;
        const currentId =
          typeof pData.privateStarkId === 'string' ? pData.privateStarkId.trim() : '';
        if (isValidPrivateStarkId(currentId)) {
          return currentId;
        }
        const dSnap = await tx.get(privRef);
        if (dSnap.exists()) {
          throw new Error('PRIVATE_STARK_ID_COLLISION');
        }

        tx.set(privRef, {
          privateStarkId: candidate,
          uid,
          createdAt: serverTimestamp(),
        });
        tx.update(playerRef, {
          privateStarkId: candidate,
          updatedAt: serverTimestamp(),
        });
        return candidate;
      });
      return assigned;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        (err instanceof Error && err.message === 'PRIVATE_STARK_ID_COLLISION') ||
        code === 'permission-denied' ||
        code === 'firestore/permission-denied'
      ) {
        continue;
      }
      handleFirestoreError(err, OperationType.WRITE, `starkPrivateDirectory/${candidate}`);
    }
  }

  throw new Error('تعذر توليد STARK ID الخاص الآن، يرجى المحاولة مرة أخرى.');
}

export async function lookupFriendByStarkId(
  rawStarkId: string
): Promise<StarkPublicProfile | null> {
  const cleanId = String(rawStarkId || '').trim();
  if (!isValidStarkId(cleanId)) return null;
  const path = `starkDirectory/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'starkDirectory', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const uid = typeof data.uid === 'string' ? data.uid : '';
    const displayName =
      typeof data.displayName === 'string' && data.displayName.trim()
        ? data.displayName.trim()
        : 'لاعب STARK';
    if (!uid) return null;

    let friendLevel =
      typeof data.level === 'number' && Number.isFinite(data.level) && data.level >= 1
        ? Math.floor(data.level)
        : 0;

    if (friendLevel < 1) {
      try {
        const lbSnap = await getDoc(doc(db, 'leaderboard', uid));
        if (lbSnap.exists()) {
          const lbData = lbSnap.data() as Record<string, unknown>;
          if (typeof lbData.level === 'number' && Number.isFinite(lbData.level) && lbData.level >= 1) {
            friendLevel = Math.floor(lbData.level);
          } else if (typeof lbData.totalPointsEarned === 'number') {
            friendLevel = getLevelInfo(lbData.totalPointsEarned).level;
          }
        }
      } catch {
        // Fallback safely to level 1 if leaderboard entry is absent
      }
    }

    return {
      starkId: cleanId,
      uid,
      displayName,
      level: Math.max(1, friendLevel || 1),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function mapTransferDoc(id: string, data: Record<string, unknown>): FriendTransferRecord {
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const claimedTs = data.claimedAt as { toMillis?: () => number } | undefined;
  const rawPet =
    data.pet && typeof data.pet === 'object' ? (data.pet as Record<string, unknown>) : null;
  const mappedType: FriendTransferRecord['type'] =
    data.type === 'infinity_tab_one'
      ? 'infinity_tab_one'
      : data.type === 'pet'
        ? 'pet'
        : 'cash';
  const rawDur = data.subscriptionDuration;
  const subscriptionDuration: SubscriptionDurationKey | undefined =
    rawDur === 'week' || rawDur === 'month' || rawDur === 'quarter' || rawDur === 'unlimited'
      ? rawDur
      : undefined;
  return {
    id,
    senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
    senderStarkId: typeof data.senderStarkId === 'string' ? data.senderStarkId : '',
    senderName: typeof data.senderName === 'string' ? data.senderName : 'لاعب STARK',
    recipientUid: typeof data.recipientUid === 'string' ? data.recipientUid : '',
    recipientStarkId: typeof data.recipientStarkId === 'string' ? data.recipientStarkId : '',
    recipientName: typeof data.recipientName === 'string' ? data.recipientName : 'لاعب STARK',
    type: mappedType,
    cashAmount: safeNumber(data.cashAmount, MAX_CASH),
    pet:
      rawPet && typeof rawPet.petId === 'string'
        ? {
            instanceId: String(rawPet.instanceId || ''),
            petId: String(rawPet.petId),
            isGolden: Boolean(rawPet.isGolden),
            obtainedAt:
              typeof rawPet.obtainedAt === 'number' && Number.isFinite(rawPet.obtainedAt)
                ? rawPet.obtainedAt
                : Date.now(),
          }
        : null,
    ...(subscriptionDuration ? { subscriptionDuration } : {}),
    status: data.status === 'claimed' ? 'claimed' : 'pending',
    hiddenBySender: Boolean(data.hiddenBySender),
    hiddenByRecipient: Boolean(data.hiddenByRecipient),
    createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now(),
    claimedAtMs:
      claimedTs && typeof claimedTs.toMillis === 'function' ? claimedTs.toMillis() : null,
  };
}

export async function sendTransferToFriend(params: {
  senderUid: string;
  senderStarkId: string;
  senderName: string;
  recipientStarkId: string;
  type: 'cash' | 'pet' | 'infinity_tab_one';
  cashAmount?: number;
  petInstanceId?: string;
  subscriptionDuration?: SubscriptionDurationKey;
  isAdminSender?: boolean;
}): Promise<{
  transfer: FriendTransferRecord;
  nextSenderCash: number;
  nextSenderPets: PetInstance[];
}> {
  const cleanRecipientStarkId = String(params.recipientStarkId || '').trim();
  if (!isValidStarkId(cleanRecipientStarkId)) {
    throw new Error('يرجى إدخال معرف STARK مكون من 6 أرقام صحيحة.');
  }
  if (!isValidStarkId(params.senderStarkId)) {
    throw new Error('معرف STARK الخاص بك غير جاهز بعد.');
  }
  if (cleanRecipientStarkId === params.senderStarkId) {
    throw new Error('لا يمكنك الإرسال إلى حسابك الشخصي.');
  }

  const transferRef = doc(collection(db, 'transfers'));
  const senderRef = doc(db, 'players', params.senderUid);
  const recipientDirRef = doc(db, 'starkDirectory', cleanRecipientStarkId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [senderSnap, recipientDirSnap] = await Promise.all([
        tx.get(senderRef),
        tx.get(recipientDirRef),
      ]);

      if (!senderSnap.exists()) {
        throw new Error('تعذر العثور على بيانات حسابك السحابي.');
      }
      if (!recipientDirSnap.exists()) {
        throw new Error('لم يتم العثور على صديق بهذا المعرف.');
      }

      const senderData = senderSnap.data() as Record<string, unknown>;
      if (senderData.banned === true && !params.isAdminSender) {
        throw new Error('لا يمكنك إرسال الهدايا أثناء حظر الحساب.');
      }

      const dirData = recipientDirSnap.data() as Record<string, unknown>;
      const recipientUid = typeof dirData.uid === 'string' ? dirData.uid : '';
      const recipientName = sanitizeDisplayName(
        typeof dirData.displayName === 'string' ? dirData.displayName : 'لاعب STARK'
      );
      if (!recipientUid || recipientUid === params.senderUid) {
        throw new Error('لا يمكنك الإرسال إلى هذا الحساب.');
      }

      const currentCash = safeNumber(senderData.cash, MAX_CASH);
      const currentPets = Array.isArray(senderData.pets)
        ? (senderData.pets as PetInstance[])
        : [];
      const currentEquipped = Array.isArray(senderData.equippedPetIds)
        ? (senderData.equippedPetIds as string[])
        : [];

      const safeSenderName = sanitizeDisplayName(params.senderName);
      let nextCash = currentCash;
      let nextPets = currentPets;
      let sentCashAmount = 0;
      let sentPet: PetInstance | null = null;
      let sentDuration: SubscriptionDurationKey | undefined;

      if (params.type === 'cash') {
        const cleanAmount = Math.round((Number(params.cashAmount) || 0) * 100) / 100;
        if (!Number.isFinite(cleanAmount) || cleanAmount < 1) {
          throw new Error('أدخل مبلغاً لا يقل عن $1.');
        }
        if (currentCash + 0.001 < cleanAmount) {
          throw new Error('رصيد الكاش لديك غير كافٍ لإتمام هذا الإرسال.');
        }
        sentCashAmount = cleanAmount;
        nextCash = Math.max(0, Math.round((currentCash - cleanAmount) * 100) / 100);
        tx.update(senderRef, {
          cash: nextCash,
          updatedAt: serverTimestamp(),
        });
      } else if (params.type === 'pet') {
        const targetId = String(params.petInstanceId || '').trim();
        if (!targetId) {
          throw new Error('اختر البت الذي تريد إرساله أولاً.');
        }
        if (currentEquipped.includes(targetId)) {
          throw new Error('لا يمكنك إرسال بت مجهّز حالياً. ألغِ تجهيزه أولاً.');
        }
        const targetIndex = currentPets.findIndex((p) => p.instanceId === targetId);
        if (targetIndex < 0) {
          throw new Error('لم يتم العثور على هذا البت في حسابك.');
        }
        const rawTarget = currentPets[targetIndex];
        sentPet = {
          instanceId: String(rawTarget.instanceId || '').slice(0, 64),
          petId: String(rawTarget.petId || '').slice(0, 64),
          isGolden: Boolean(rawTarget.isGolden),
          obtainedAt:
            typeof rawTarget.obtainedAt === 'number' && Number.isFinite(rawTarget.obtainedAt)
              ? rawTarget.obtainedAt
              : Date.now(),
        };
        nextPets = currentPets
          .filter((_, idx) => idx !== targetIndex)
          .map((p) => ({
            instanceId: String(p.instanceId || '').slice(0, 64),
            petId: String(p.petId || '').slice(0, 64),
            isGolden: Boolean(p.isGolden),
            obtainedAt:
              typeof p.obtainedAt === 'number' && Number.isFinite(p.obtainedAt)
                ? p.obtainedAt
                : Date.now(),
          }));
        tx.update(senderRef, {
          pets: nextPets,
          updatedAt: serverTimestamp(),
        });
      } else {
        const rawDur = params.subscriptionDuration || 'month';
        const effectiveDuration: SubscriptionDurationKey =
          params.isAdminSender && rawDur === 'unlimited' ? 'unlimited' : 'month';
        const priceCash = params.isAdminSender
          ? 0
          : getInfinityTabOnePlanPriceCash(effectiveDuration);
        if (!params.isAdminSender && currentCash + 0.001 < priceCash) {
          throw new Error(`رصيد الكاش لديك غير كافٍ! تحتاج إلى $${priceCash.toLocaleString()} كاش.`);
        }
        sentDuration = effectiveDuration;
        sentCashAmount = INFINITY_TAB_ONE_CASH_BONUS;
        nextCash = Math.max(0, Math.round((currentCash - priceCash) * 100) / 100);
        tx.update(senderRef, {
          cash: nextCash,
          updatedAt: serverTimestamp(),
        });
      }

      const transferDocPayload: Record<string, unknown> = {
        senderUid: params.senderUid,
        senderStarkId: params.senderStarkId,
        senderName: safeSenderName,
        recipientUid,
        recipientStarkId: cleanRecipientStarkId,
        recipientName,
        type: params.type,
        cashAmount: sentCashAmount,
        pet: sentPet,
        status: 'pending',
        createdAt: serverTimestamp(),
        claimedAt: null,
      };
      if (sentDuration) {
        transferDocPayload.subscriptionDuration = sentDuration;
      }
      tx.set(transferRef, transferDocPayload);

      const record: FriendTransferRecord = {
        id: transferRef.id,
        senderUid: params.senderUid,
        senderStarkId: params.senderStarkId,
        senderName: safeSenderName,
        recipientUid,
        recipientStarkId: cleanRecipientStarkId,
        recipientName,
        type: params.type,
        cashAmount: sentCashAmount,
        pet: sentPet,
        ...(sentDuration ? { subscriptionDuration: sentDuration } : {}),
        status: 'pending',
        createdAtMs: Date.now(),
        claimedAtMs: null,
      };

      return {
        transfer: record,
        nextSenderCash: nextCash,
        nextSenderPets: nextPets,
      };
    });

    return result;
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes('Firebase') &&
      !error.message.includes('permission') &&
      !error.message.includes('PERMISSION_DENIED')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transfers/${transferRef.id}`);
  }
}

export async function claimIncomingTransfer(
  myUid: string,
  transferId: string
): Promise<{
  transfer: FriendTransferRecord;
  creditedCash: number;
  creditedPet: PetInstance | null;
  activatedInfinityTabOne?: boolean;
  infinityExpiresAt?: number | null;
} | null> {
  const transferRef = doc(db, 'transfers', transferId);
  const playerRef = doc(db, 'players', myUid);

  try {
    return await runTransaction(db, async (tx) => {
      const [tSnap, pSnap] = await Promise.all([tx.get(transferRef), tx.get(playerRef)]);
      if (!tSnap.exists() || !pSnap.exists()) return null;

      const tData = tSnap.data() as Record<string, unknown>;
      const mapped = mapTransferDoc(tSnap.id, tData);
      if (mapped.recipientUid !== myUid || mapped.status !== 'pending') {
        return null;
      }

      const pData = pSnap.data() as Record<string, unknown>;
      if (pData.banned === true) {
        return null;
      }

      let creditedCash = 0;
      let creditedPet: PetInstance | null = null;
      let activatedInfinityTabOne = false;
      let infinityExpiresAt: number | null = null;

      if (mapped.type === 'infinity_tab_one') {
        const currentCash = safeNumber(pData.cash, MAX_CASH);
        const nextCash = safeNumber(currentCash + INFINITY_TAB_ONE_CASH_BONUS, MAX_CASH);
        const existingExpiry =
          typeof pData.infinityTabOneExpiresAt === 'number' &&
          Number.isFinite(pData.infinityTabOneExpiresAt) &&
          pData.infinityTabOneExpiresAt > 0
            ? pData.infinityTabOneExpiresAt
            : typeof pData.autoTapExpiresAt === 'number' &&
              Number.isFinite(pData.autoTapExpiresAt) &&
              pData.autoTapExpiresAt > 0
              ? pData.autoTapExpiresAt
              : null;
        const duration = mapped.subscriptionDuration || 'month';
        infinityExpiresAt =
          duration === 'unlimited' ? null : computeExpiryFromDuration(duration, existingExpiry);
        creditedCash = INFINITY_TAB_ONE_CASH_BONUS;
        activatedInfinityTabOne = true;
        tx.update(playerRef, {
          cash: nextCash,
          autoTapEnabled: true,
          autoTapExpiresAt: infinityExpiresAt,
          infinityTabOneEnabled: true,
          infinityTabOneExpiresAt: infinityExpiresAt,
          lastClaimedTransferId: transferId,
          updatedAt: serverTimestamp(),
        });
      } else if (mapped.type === 'cash' && mapped.cashAmount > 0) {
        const currentCash = safeNumber(pData.cash, MAX_CASH);
        const nextCash = safeNumber(currentCash + mapped.cashAmount, MAX_CASH);
        creditedCash = mapped.cashAmount;
        tx.update(playerRef, {
          cash: nextCash,
          updatedAt: serverTimestamp(),
        });
      } else if (mapped.type === 'pet' && mapped.pet && VALID_PET_ID_SET.has(mapped.pet.petId)) {
        const existingPets = Array.isArray(pData.pets) ? (pData.pets as PetInstance[]) : [];
        if (existingPets.length >= MAX_PETS) {
          throw new Error('حقيبة الـ Pets ممتلئة (الحد الأقصى 200). بع بعضاً منها لاستلام الهدية.');
        }
        creditedPet = {
          instanceId: `friend_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
          petId: mapped.pet.petId,
          isGolden: Boolean(mapped.pet.isGolden),
          obtainedAt: Date.now(),
        };
        const nextPets = [...existingPets, creditedPet].map((p) => ({
          instanceId: String(p.instanceId || '').slice(0, 64),
          petId: String(p.petId || '').slice(0, 64),
          isGolden: Boolean(p.isGolden),
          obtainedAt:
            typeof p.obtainedAt === 'number' && Number.isFinite(p.obtainedAt)
              ? p.obtainedAt
              : Date.now(),
        }));
        tx.update(playerRef, {
          pets: nextPets,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(transferRef, {
        status: 'claimed',
        claimedAt: serverTimestamp(),
      });

      return {
        transfer: { ...mapped, status: 'claimed', claimedAtMs: Date.now() },
        creditedCash,
        creditedPet,
        activatedInfinityTabOne,
        infinityExpiresAt,
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('الحد الأقصى')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transfers/${transferId}`);
  }
}

export function subscribeIncomingTransfers(
  myUid: string,
  onUpdate: (transfers: FriendTransferRecord[]) => void
): () => void {
  const q = query(collection(db, 'transfers'), where('recipientUid', '==', myUid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapTransferDoc(d.id, d.data() as Record<string, unknown>))
        .filter((t) => !t.hiddenByRecipient);
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    () => {
      // Ignore transient listener errors
    }
  );
}

export function subscribeSentTransfers(
  myUid: string,
  onUpdate: (transfers: FriendTransferRecord[]) => void
): () => void {
  const q = query(collection(db, 'transfers'), where('senderUid', '==', myUid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapTransferDoc(d.id, d.data() as Record<string, unknown>))
        .filter((t) => !t.hiddenBySender);
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    () => {
      // Ignore transient listener errors
    }
  );
}

export async function hideTransferFromHistory(
  transferId: string,
  direction: 'in' | 'out'
): Promise<void> {
  const path = `transfers/${transferId}`;
  try {
    const field = direction === 'out' ? 'hiddenBySender' : 'hiddenByRecipient';
    await updateDoc(doc(db, 'transfers', transferId), { [field]: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearClaimedTransfersFromHistory(
  items: { id: string; direction: 'in' | 'out'; status: 'pending' | 'claimed' }[]
): Promise<number> {
  const claimable = items.filter((item) => item.status === 'claimed');
  let cleared = 0;
  await Promise.allSettled(
    claimable.map(async (item) => {
      await hideTransferFromHistory(item.id, item.direction);
      cleared += 1;
    })
  );
  return cleared;
}

// =========================================================================
// Friend Requests & Saved Friends List (STARK 6-Digit IDs)
// =========================================================================

function mapFriendRequestDoc(id: string, data: Record<string, unknown>): FriendRequestRecord {
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const rawStatus = data.status;
  const status: FriendRequestStatus =
    rawStatus === 'accepted' || rawStatus === 'rejected' ? rawStatus : 'pending';
  return {
    id,
    senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
    senderStarkId: typeof data.senderStarkId === 'string' ? data.senderStarkId : '',
    senderName: sanitizeDisplayName(data.senderName as string | undefined),
    senderLevel:
      typeof data.senderLevel === 'number' && Number.isFinite(data.senderLevel) && data.senderLevel >= 1
        ? Math.floor(data.senderLevel)
        : 1,
    recipientUid: typeof data.recipientUid === 'string' ? data.recipientUid : '',
    recipientStarkId: typeof data.recipientStarkId === 'string' ? data.recipientStarkId : '',
    recipientName: sanitizeDisplayName(data.recipientName as string | undefined),
    recipientLevel:
      typeof data.recipientLevel === 'number' && Number.isFinite(data.recipientLevel) && data.recipientLevel >= 1
        ? Math.floor(data.recipientLevel)
        : 1,
    status,
    createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now(),
    updatedAtMs: updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
  };
}

export async function sendFriendRequest(params: {
  senderUid: string;
  senderStarkId: string;
  senderName: string;
  senderLevel: number;
  recipient: StarkPublicProfile;
}): Promise<FriendRequestRecord> {
  if (!isValidStarkId(params.senderStarkId)) {
    throw new Error('معرف STARK الخاص بك غير جاهز بعد.');
  }
  if (!isValidStarkId(params.recipient.starkId)) {
    throw new Error('يرجى إدخال معرف STARK مكون من 6 أرقام صحيحة.');
  }
  if (params.senderUid === params.recipient.uid) {
    throw new Error('لا يمكنك إرسال طلب صداقة لنفسك.');
  }

  const reqRef = doc(collection(db, 'friendRequests'));
  const path = `friendRequests/${reqRef.id}`;
  const safeSenderLevel = Math.max(1, Math.min(100000, Math.floor(params.senderLevel || 1)));
  const safeRecipientLevel = Math.max(1, Math.min(100000, Math.floor(params.recipient.level || 1)));

  try {
    await setDoc(reqRef, {
      senderUid: params.senderUid,
      senderStarkId: params.senderStarkId,
      senderName: sanitizeDisplayName(params.senderName),
      senderLevel: safeSenderLevel,
      recipientUid: params.recipient.uid,
      recipientStarkId: params.recipient.starkId,
      recipientName: sanitizeDisplayName(params.recipient.displayName),
      recipientLevel: safeRecipientLevel,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: reqRef.id,
      senderUid: params.senderUid,
      senderStarkId: params.senderStarkId,
      senderName: sanitizeDisplayName(params.senderName),
      senderLevel: safeSenderLevel,
      recipientUid: params.recipient.uid,
      recipientStarkId: params.recipient.starkId,
      recipientName: sanitizeDisplayName(params.recipient.displayName),
      recipientLevel: safeRecipientLevel,
      status: 'pending',
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToFriendRequest(
  requestId: string,
  status: 'accepted' | 'rejected'
): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'friendRequests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendOrRequest(requestId: string): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeIncomingFriendRequests(
  myUid: string,
  onUpdate: (requests: FriendRequestRecord[]) => void
): () => void {
  const q = query(collection(db, 'friendRequests'), where('recipientUid', '==', myUid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapFriendRequestDoc(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    () => {
      // Ignore transient listener errors
    }
  );
}

export function subscribeSentFriendRequests(
  myUid: string,
  onUpdate: (requests: FriendRequestRecord[]) => void
): () => void {
  const q = query(collection(db, 'friendRequests'), where('senderUid', '==', myUid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapFriendRequestDoc(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    () => {
      // Ignore transient listener errors
    }
  );
}

// =========================================================================
// Public Global Leaderboard (Non-PII Account Rankings)
// =========================================================================

export interface LeaderboardEntryRecord {
  uid: string;
  starkId: string;
  displayName: string;
  photoURL?: string;
  totalPointsEarned: number;
  level: number;
  leagueName: string;
  updatedAtMs: number;
}

const lastLeaderboardSyncKeyByUid = new Map<string, string>();

export async function removeLeaderboardEntry(uid: string): Promise<void> {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return;
  try {
    await deleteDoc(doc(db, 'leaderboard', cleanUid));
    lastLeaderboardSyncKeyByUid.delete(cleanUid);
  } catch {
    // Ignore if entry does not exist or caller lacks permission
  }
}

export async function syncLeaderboardEntry(params: {
  uid: string;
  displayName: string;
  starkId?: string | null;
  photoURL?: string | null;
  totalPointsEarned: number;
  email?: string | null;
  force?: boolean;
}): Promise<void> {
  const uid = String(params.uid || '').trim();
  if (!uid) return;
  if ((params.email ?? '').toLowerCase() === ADMIN_EMAIL) {
    await removeLeaderboardEntry(uid);
    return;
  }

  const cleanName = sanitizeDisplayName(params.displayName);
  const cleanPhoto = typeof params.photoURL === 'string' && params.photoURL.trim().length > 0
    ? params.photoURL.trim()
    : `https://api.dicebear.com/7.x/bottts/svg?seed=${uid}`;
  const cleanPoints = safeNumber(params.totalPointsEarned, MAX_POINTS);
  const levelInfo = getLevelInfo(cleanPoints);
  const cleanLeague = String(levelInfo.league.name || 'برونز').slice(0, 40);

  const cacheKey = `${cleanName}|${cleanPhoto}|${cleanPoints}|${levelInfo.level}`;
  if (!params.force && lastLeaderboardSyncKeyByUid.get(uid) === cacheKey) {
    return;
  }

  const path = `leaderboard/${uid}`;
  try {
    // Keep starkId strictly empty on the public leaderboard so every player keeps their ID private
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      starkId: '',
      displayName: cleanName,
      photoURL: cleanPhoto,
      totalPointsEarned: cleanPoints,
      level: Math.max(1, Math.min(100000, Math.floor(levelInfo.level))),
      leagueName: cleanLeague,
      updatedAt: serverTimestamp(),
    });
    lastLeaderboardSyncKeyByUid.set(uid, cacheKey);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchGlobalLeaderboard(
  maxEntries = 100
): Promise<LeaderboardEntryRecord[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('totalPointsEarned', '>=', 0),
      orderBy('totalPointsEarned', 'desc'),
      limit(Math.max(1, Math.min(100, maxEntries)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const ts = data.updatedAt as { toMillis?: () => number } | undefined;
      const pts = safeNumber(data.totalPointsEarned, MAX_POINTS);
      const lvl =
        typeof data.level === 'number' && Number.isFinite(data.level) && data.level >= 1
          ? Math.floor(data.level)
          : getLevelInfo(pts).level;
      const uidVal = typeof data.uid === 'string' ? data.uid : d.id;
      return {
        uid: uidVal,
        starkId: '',
        displayName: sanitizeDisplayName(data.displayName as string | undefined),
        photoURL: typeof data.photoURL === 'string' && data.photoURL.trim().length > 0
          ? data.photoURL
          : `https://api.dicebear.com/7.x/bottts/svg?seed=${uidVal}`,
        totalPointsEarned: pts,
        level: lvl,
        leagueName:
          typeof data.leagueName === 'string' && data.leagueName.trim().length > 0
            ? data.leagueName
            : getLevelInfo(pts).league.name,
        updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSyncAllPlayersToLeaderboard(): Promise<number> {
  const players = await listAllCloudPlayersForAdmin();
  const excludedPlayers = players.filter(
    (p) => p.banned || (p.email ?? '').toLowerCase() === ADMIN_EMAIL
  );
  const activePlayers = players.filter(
    (p) => !p.banned && (p.email ?? '').toLowerCase() !== ADMIN_EMAIL
  );
  await Promise.allSettled(
    excludedPlayers.map((p) => removeLeaderboardEntry(p.uid))
  );
  let synced = 0;
  await Promise.allSettled(
    activePlayers.map(async (p) => {
      await syncLeaderboardEntry({
        uid: p.uid,
        displayName: p.displayName,
        starkId: p.starkId,
        totalPointsEarned: p.totalPointsEarned,
        email: p.email,
        force: true,
      });
      synced += 1;
    })
  );
  return synced;
}

/* ============================================================
 * Chat Warning & Watch-Only Ban System (Magic AI + Admin)
 * ============================================================ */

export interface PlayerBanRecord {
  uid: string;
  displayName: string;
  email: string;
  banned: boolean;
  warnings: number;
  reason: string;
  source: 'admin' | 'magic_ai';
  offendingMessage: string;
  bannedAtMs: number;
  updatedAtMs: number;
}

function parseBanDoc(uid: string, data: Record<string, unknown>): PlayerBanRecord {
  const bannedAtTs = data.bannedAt as { toMillis?: () => number } | undefined;
  const updatedAtTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const rawWarnings =
    typeof data.warnings === 'number' && Number.isFinite(data.warnings)
      ? Math.max(0, Math.floor(data.warnings))
      : data.banned
        ? 2
        : 0;
  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : uid,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب STARK',
    email: typeof data.email === 'string' ? data.email : '',
    banned: Boolean(data.banned),
    warnings: rawWarnings,
    reason: typeof data.reason === 'string' ? data.reason : '',
    source: data.source === 'magic_ai' ? 'magic_ai' : 'admin',
    offendingMessage: typeof data.offendingMessage === 'string' ? data.offendingMessage : '',
    bannedAtMs: bannedAtTs && typeof bannedAtTs.toMillis === 'function' ? bannedAtTs.toMillis() : 0,
    updatedAtMs: updatedAtTs && typeof updatedAtTs.toMillis === 'function' ? updatedAtTs.toMillis() : 0,
  };
}

export function subscribeMyBan(
  uid: string,
  onUpdate: (ban: PlayerBanRecord | null) => void
): () => void {
  const banRef = doc(db, 'bans', uid);
  return onSnapshot(
    banRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseBanDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    () => {
      onUpdate(null);
    }
  );
}

export async function fetchMyBan(uid: string): Promise<PlayerBanRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'bans', uid));
    if (!snap.exists()) return null;
    return parseBanDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function applyMagicAiStrike(params: {
  uid: string;
  displayName: string;
  email?: string | null;
  reason: string;
  offendingMessage: string;
}): Promise<{ outcome: 'warning' | 'banned'; warnings: number }> {
  const banRef = doc(db, 'bans', params.uid);
  const cleanReason =
    String(params.reason || '').trim().slice(0, 200) ||
    'مخالفة قوانين الشات العام في Infinite Tap · STARK.';
  const cleanMsg = String(params.offendingMessage || '').trim().slice(0, 300);
  const cleanName = sanitizeDisplayName(params.displayName);
  const cleanEmail = sanitizeEmail(params.email);

  try {
    const existingSnap = await getDoc(banRef);
    if (!existingSnap.exists()) {
      // Strike 1: Warning only — player is still allowed to send another message
      await setDoc(banRef, {
        uid: params.uid,
        displayName: cleanName,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        banned: false,
        warnings: 1,
        reason: cleanReason,
        source: 'magic_ai',
        offendingMessage: cleanMsg,
        bannedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { outcome: 'warning', warnings: 1 };
    }

    const data = existingSnap.data() as Record<string, unknown>;
    if (data?.banned === true) {
      const existingW =
        typeof data.warnings === 'number' && Number.isFinite(data.warnings)
          ? Math.max(2, Math.floor(data.warnings))
          : 2;
      return { outcome: 'banned', warnings: existingW };
    }

    const prevWarnings =
      typeof data?.warnings === 'number' && Number.isFinite(data.warnings)
        ? Math.max(0, Math.floor(data.warnings))
        : 0;

    if (prevWarnings === 0) {
      // Strike 1 after previous unban/reset
      await updateDoc(banRef, {
        displayName: cleanName,
        banned: false,
        warnings: 1,
        reason: cleanReason,
        source: 'magic_ai',
        offendingMessage: cleanMsg,
        bannedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { outcome: 'warning', warnings: 1 };
    }

    // Strike 2+: Chat-only mute (watch-only)
    const nextWarnings = Math.min(100, prevWarnings + 1);
    await updateDoc(banRef, {
      displayName: cleanName,
      banned: true,
      warnings: nextWarnings,
      reason: cleanReason,
      source: 'magic_ai',
      offendingMessage: cleanMsg,
      bannedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { outcome: 'banned', warnings: nextWarnings };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bans/${params.uid}`);
  }
}

export function adminSubscribeAllBans(
  onUpdate: (bans: PlayerBanRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'bans'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => parseBanDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}



