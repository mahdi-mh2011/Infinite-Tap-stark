import {
  Timestamp,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PetInstance } from '../types';
import { VALID_PET_ID_SET } from '../data/pets';

export const MARKET_MIN_PRICE_CASH = 1;
export const MARKET_MAX_PRICE_CASH = 100000000;
const MAX_PLAYER_PETS = 200;
const MAX_PLAYER_CASH = 1000000000;

export interface MarketListingRecord {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerStarkId: string;
  pet: PetInstance;
  priceCash: number;
  status: 'active' | 'sold' | 'cancelled';
  buyerUid: string | null;
  buyerName: string | null;
  payoutClaimed: boolean;
  createdAtMs: number;
  soldAtMs: number | null;
}

function toMillis(val: unknown): number {
  if (val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

function toNullableMillis(val: unknown): number | null {
  if (val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return null;
}

function sanitizeDisplayName(name: string | null | undefined): string {
  const clean = (name || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  return clean.length > 0 ? clean : 'لاعب STARK';
}

function serializePets(list: PetInstance[]): Array<{
  instanceId: string;
  petId: string;
  isGolden: boolean;
  obtainedAt: number;
}> {
  return list.slice(0, MAX_PLAYER_PETS).map((p) => ({
    instanceId: String(p.instanceId || '').slice(0, 64),
    petId: String(p.petId || '').slice(0, 64),
    isGolden: Boolean(p.isGolden),
    obtainedAt:
      typeof p.obtainedAt === 'number' && Number.isFinite(p.obtainedAt) && p.obtainedAt >= 0
        ? p.obtainedAt
        : Date.now(),
  }));
}

function parseListing(id: string, data: Record<string, unknown>): MarketListingRecord | null {
  const rawPet = data.pet as Record<string, unknown> | undefined;
  if (!rawPet || typeof rawPet.petId !== 'string' || !VALID_PET_ID_SET.has(rawPet.petId)) {
    return null;
  }
  const status: MarketListingRecord['status'] =
    data.status === 'sold' || data.status === 'cancelled' ? data.status : 'active';
  return {
    id,
    sellerUid: typeof data.sellerUid === 'string' ? data.sellerUid : '',
    sellerName: sanitizeDisplayName(
      typeof data.sellerName === 'string' ? data.sellerName : 'لاعب STARK'
    ),
    sellerStarkId: typeof data.sellerStarkId === 'string' ? data.sellerStarkId : '',
    pet: {
      instanceId:
        typeof rawPet.instanceId === 'string' ? rawPet.instanceId.slice(0, 64) : `mkt_${id}`,
      petId: rawPet.petId,
      isGolden: Boolean(rawPet.isGolden),
      obtainedAt:
        typeof rawPet.obtainedAt === 'number' && Number.isFinite(rawPet.obtainedAt)
          ? rawPet.obtainedAt
          : Date.now(),
    },
    priceCash:
      typeof data.priceCash === 'number' && Number.isFinite(data.priceCash)
        ? Math.max(1, Math.round(data.priceCash))
        : 1,
    status,
    buyerUid: typeof data.buyerUid === 'string' ? data.buyerUid : null,
    buyerName: typeof data.buyerName === 'string' ? data.buyerName : null,
    payoutClaimed: Boolean(data.payoutClaimed),
    createdAtMs: toMillis(data.createdAt),
    soldAtMs: toNullableMillis(data.soldAt),
  };
}

export function subscribeActiveMarketListings(
  onData: (listings: MarketListingRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'marketListings'),
    where('status', '==', 'active'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: MarketListingRecord[] = [];
      snap.forEach((d) => {
        const parsed = parseListing(d.id, d.data() as Record<string, unknown>);
        if (parsed && parsed.status === 'active') {
          items.push(parsed);
        }
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeMyMarketListings(
  sellerUid: string,
  onData: (listings: MarketListingRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'marketListings'),
    where('sellerUid', '==', sellerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: MarketListingRecord[] = [];
      snap.forEach((d) => {
        const parsed = parseListing(d.id, d.data() as Record<string, unknown>);
        if (parsed) {
          items.push(parsed);
        }
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createMarketListing(params: {
  sellerUid: string;
  sellerName: string;
  sellerStarkId: string;
  petInstanceId: string;
  priceCash: number;
}): Promise<{ listingId: string; nextPets: PetInstance[] }> {
  const cleanPrice = Math.round(Number(params.priceCash) || 0);
  if (
    !Number.isFinite(cleanPrice) ||
    cleanPrice < MARKET_MIN_PRICE_CASH ||
    cleanPrice > MARKET_MAX_PRICE_CASH
  ) {
    throw new Error(
      `السعر يجب أن يكون رقماً صحيحاً بين $${MARKET_MIN_PRICE_CASH.toLocaleString()} و $${MARKET_MAX_PRICE_CASH.toLocaleString()}.`
    );
  }
  const cleanPetInstanceId = String(params.petInstanceId || '').trim();
  if (!cleanPetInstanceId) {
    throw new Error('اختر الـ Pet الذي تريد عرضه للبيع في السوق.');
  }

  const listingRef = doc(collection(db, 'marketListings'));
  const playerRef = doc(db, 'players', params.sellerUid);
  const safeName = sanitizeDisplayName(params.sellerName);
  const safeStarkId = String(params.sellerStarkId || '').trim().slice(0, 6);

  try {
    const nextPets = await runTransaction(db, async (tx) => {
      const playerSnap = await tx.get(playerRef);
      if (!playerSnap.exists()) {
        throw new Error('يرجى الانتظار لحظة حتى يكتمل حفظ ملفك ثم المحاولة مجدداً.');
      }
      const pData = playerSnap.data() as Record<string, unknown>;
      if (pData.banned === true) {
        throw new Error('لا يمكن عرض البتات أثناء تقييد الحساب.');
      }

      const currentPets = Array.isArray(pData.pets) ? (pData.pets as PetInstance[]) : [];
      const currentEquipped = Array.isArray(pData.equippedPetIds)
        ? (pData.equippedPetIds as string[])
        : [];

      if (currentEquipped.includes(cleanPetInstanceId)) {
        throw new Error('انزع تجهيز الـ Pet أولاً من حقيبة Pets قبل عرضه للبيع.');
      }

      const targetPet = currentPets.find((p) => p.instanceId === cleanPetInstanceId);
      if (!targetPet || !VALID_PET_ID_SET.has(targetPet.petId)) {
        throw new Error('لم يتم العثور على هذا الـ Pet في حقيبتك.');
      }

      const updatedPets = currentPets.filter((p) => p.instanceId !== cleanPetInstanceId);
      const serialized = serializePets(updatedPets);

      tx.update(playerRef, {
        pets: serialized,
        updatedAt: serverTimestamp(),
      });

      tx.set(listingRef, {
        sellerUid: params.sellerUid,
        sellerName: safeName,
        sellerStarkId: safeStarkId,
        pet: {
          instanceId: String(targetPet.instanceId).slice(0, 64),
          petId: String(targetPet.petId).slice(0, 64),
          isGolden: Boolean(targetPet.isGolden),
          obtainedAt:
            typeof targetPet.obtainedAt === 'number' && Number.isFinite(targetPet.obtainedAt)
              ? targetPet.obtainedAt
              : Date.now(),
        },
        priceCash: cleanPrice,
        status: 'active',
        buyerUid: null,
        buyerName: null,
        payoutClaimed: false,
        createdAt: serverTimestamp(),
        soldAt: null,
      });

      return updatedPets;
    });

    return { listingId: listingRef.id, nextPets };
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `marketListings/${listingRef.id}`);
  }
}

export async function cancelMarketListing(params: {
  sellerUid: string;
  listingId: string;
}): Promise<{ restoredPet: PetInstance; nextPets: PetInstance[] }> {
  const listingRef = doc(db, 'marketListings', params.listingId);
  const playerRef = doc(db, 'players', params.sellerUid);

  try {
    return await runTransaction(db, async (tx) => {
      const [listingSnap, playerSnap] = await Promise.all([
        tx.get(listingRef),
        tx.get(playerRef),
      ]);
      if (!listingSnap.exists()) {
        throw new Error('هذا العرض لم يعد موجوداً.');
      }
      if (!playerSnap.exists()) {
        throw new Error('تعذر العثور على بيانات حسابك السحابي.');
      }
      const parsed = parseListing(listingSnap.id, listingSnap.data() as Record<string, unknown>);
      if (!parsed || parsed.sellerUid !== params.sellerUid) {
        throw new Error('هذا العرض لا يخص حسابك.');
      }
      if (parsed.status !== 'active') {
        throw new Error(
          parsed.status === 'sold'
            ? 'تم شراء هذا الـ Pet بالفعل! ستستلم أرباحه فوراً.'
            : 'تم إلغاء هذا العرض مسبقاً.'
        );
      }

      const pData = playerSnap.data() as Record<string, unknown>;
      const currentPets = Array.isArray(pData.pets) ? (pData.pets as PetInstance[]) : [];
      if (currentPets.length >= MAX_PLAYER_PETS) {
        throw new Error('حقيبة البتات ممتلئة (200/200). أفرغ خانة لاسترجاع الـ Pet.');
      }

      const restoredPet: PetInstance = {
        ...parsed.pet,
        instanceId: currentPets.some((p) => p.instanceId === parsed.pet.instanceId)
          ? `mktret_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
          : parsed.pet.instanceId,
      };
      const updatedPets = [...currentPets, restoredPet];
      tx.update(playerRef, {
        pets: serializePets(updatedPets),
        updatedAt: serverTimestamp(),
      });
      tx.update(listingRef, {
        status: 'cancelled',
      });

      return { restoredPet, nextPets: updatedPets };
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `marketListings/${params.listingId}`);
  }
}

export async function buyMarketListing(params: {
  buyerUid: string;
  buyerName: string;
  listingId: string;
}): Promise<{ boughtPet: PetInstance; nextCash: number; nextPets: PetInstance[]; pricePaid: number }> {
  const listingRef = doc(db, 'marketListings', params.listingId);
  const buyerRef = doc(db, 'players', params.buyerUid);
  const safeBuyerName = sanitizeDisplayName(params.buyerName);

  try {
    return await runTransaction(db, async (tx) => {
      const [listingSnap, buyerSnap] = await Promise.all([
        tx.get(listingRef),
        tx.get(buyerRef),
      ]);
      if (!listingSnap.exists()) {
        throw new Error('هذا العرض لم يعد موجوداً في السوق.');
      }
      if (!buyerSnap.exists()) {
        throw new Error('يرجى الانتظار لحظة حتى يكتمل حفظ ملفك ثم الشراء.');
      }
      const parsed = parseListing(listingSnap.id, listingSnap.data() as Record<string, unknown>);
      if (!parsed || parsed.status !== 'active') {
        throw new Error('سبقتك يد لاعب آخر واشتراه، أو تم سحب العرض من السوق.');
      }
      if (parsed.sellerUid === params.buyerUid) {
        throw new Error('لا يمكنك شراء الـ Pet الذي عرضته أنت! يمكنك إلغاء العرض لاسترجاعه.');
      }

      const bData = buyerSnap.data() as Record<string, unknown>;
      if (bData.banned === true) {
        throw new Error('لا يمكنك الشراء من السوق حالياً.');
      }

      const currentCash =
        typeof bData.cash === 'number' && Number.isFinite(bData.cash) ? bData.cash : 0;
      if (currentCash + 0.001 < parsed.priceCash) {
        throw new Error(
          `رصيد الكاش غير كافٍ! تحتاج إلى $${parsed.priceCash.toLocaleString()} كاش.`
        );
      }

      const currentPets = Array.isArray(bData.pets) ? (bData.pets as PetInstance[]) : [];
      if (currentPets.length >= MAX_PLAYER_PETS) {
        throw new Error('حقيبة البتات ممتلئة (200/200). بع بعض البتات أولاً.');
      }

      // Note: Intentionally NO level restriction on Market purchases so everyone can buy any listed pet!
      const boughtPet: PetInstance = {
        instanceId: `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        petId: parsed.pet.petId,
        isGolden: Boolean(parsed.pet.isGolden),
        obtainedAt: Date.now(),
      };

      const nextCash = Math.max(0, Math.round((currentCash - parsed.priceCash) * 100) / 100);
      const nextPets = [...currentPets, boughtPet];

      tx.update(buyerRef, {
        cash: nextCash,
        pets: serializePets(nextPets),
        updatedAt: serverTimestamp(),
      });

      // Instantly credit seller cash
      const sellerRef = doc(db, 'players', parsed.sellerUid);
      const sellerSnap = await tx.get(sellerRef);
      if (sellerSnap.exists()) {
        const sData = sellerSnap.data() as Record<string, unknown>;
        const sellerCash =
          typeof sData.cash === 'number' && Number.isFinite(sData.cash) ? sData.cash : 0;
        const nextSellerCash = Math.min(
          MAX_PLAYER_CASH,
          Math.round((sellerCash + parsed.priceCash) * 100) / 100
        );
        tx.update(sellerRef, {
          cash: nextSellerCash,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(listingRef, {
        status: 'sold',
        buyerUid: params.buyerUid,
        buyerName: safeBuyerName,
        payoutClaimed: true,
        soldAt: serverTimestamp(),
      });

      return { boughtPet, nextCash, nextPets, pricePaid: parsed.priceCash };
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `marketListings/${params.listingId}`);
  }
}

export async function claimSoldListingPayout(params: {
  sellerUid: string;
  listingId: string;
}): Promise<{ creditedCash: number; nextCash: number; petId: string } | null> {
  const listingRef = doc(db, 'marketListings', params.listingId);
  const sellerRef = doc(db, 'players', params.sellerUid);

  try {
    return await runTransaction(db, async (tx) => {
      const [listingSnap, sellerSnap] = await Promise.all([
        tx.get(listingRef),
        tx.get(sellerRef),
      ]);
      if (!listingSnap.exists() || !sellerSnap.exists()) return null;

      const parsed = parseListing(listingSnap.id, listingSnap.data() as Record<string, unknown>);
      if (
        !parsed ||
        parsed.sellerUid !== params.sellerUid ||
        parsed.status !== 'sold' ||
        parsed.payoutClaimed
      ) {
        return null;
      }

      const sData = sellerSnap.data() as Record<string, unknown>;
      const currentCash =
        typeof sData.cash === 'number' && Number.isFinite(sData.cash) ? sData.cash : 0;
      const nextCash = Math.min(
        MAX_PLAYER_CASH,
        Math.round((currentCash + parsed.priceCash) * 100) / 100
      );

      tx.update(sellerRef, {
        cash: nextCash,
        lastMarketPayoutId: params.listingId,
        updatedAt: serverTimestamp(),
      });

      tx.update(listingRef, {
        payoutClaimed: true,
      });

      return {
        creditedCash: parsed.priceCash,
        nextCash,
        petId: parsed.pet.petId,
      };
    });
  } catch {
    return null;
  }
}
