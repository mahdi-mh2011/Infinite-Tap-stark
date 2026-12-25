import {
  Timestamp,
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
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const CLAN_EMBLEM_IDS = [
  'shield',
  'crown',
  'flame',
  'sword',
  'gem',
  'star',
  'bolt',
  'trophy',
] as const;

export const CLAN_EMBLEM_COLORS = [
  'amber',
  'sky',
  'emerald',
  'rose',
  'violet',
  'slate',
] as const;

export type ClanEmblemId = (typeof CLAN_EMBLEM_IDS)[number];
export type ClanEmblemColor = (typeof CLAN_EMBLEM_COLORS)[number];
export type ClanJoinType = 'open' | 'closed';
export type ClanRole = 'leader' | 'coleader' | 'member';
export type ClanMessageKind = 'chat' | 'system';

export interface ClanRecord {
  id: string;
  name: string;
  nameLower: string;
  tag: string;
  description: string;
  emblemId: ClanEmblemId;
  emblemColor: ClanEmblemColor;
  joinType: ClanJoinType;
  minLevel: number;
  leaderUid: string;
  leaderName: string;
  memberCount: number;
  maxMembers: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ClanMemberRecord {
  uid: string;
  clanId: string;
  displayName: string;
  level: number;
  totalPointsEarned: number;
  role: ClanRole;
  joinedAtMs: number;
  updatedAtMs: number;
}

export interface ClanMessageRecord {
  id: string;
  uid: string;
  clanId: string;
  senderName: string;
  senderLevel: number;
  senderRole: ClanRole;
  kind: ClanMessageKind;
  text: string;
  createdAtMs: number;
}

export type ClanInviteStatus = 'pending' | 'accepted' | 'declined';

export interface ClanInviteRecord {
  id: string;
  clanId: string;
  clanName: string;
  clanTag: string;
  emblemId: ClanEmblemId;
  emblemColor: ClanEmblemColor;
  inviterUid: string;
  inviterName: string;
  inviteeUid: string;
  inviteeStarkId: string;
  inviteeName: string;
  status: ClanInviteStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

const VALID_EMBLEM_SET = new Set<string>(CLAN_EMBLEM_IDS);
const VALID_COLOR_SET = new Set<string>(CLAN_EMBLEM_COLORS);

function toMillis(val: unknown): number {
  if (val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export function sanitizeClanTag(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^#+/, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function getClanRoleLabel(role: ClanRole): string {
  if (role === 'leader') return 'قائد الكلان';
  if (role === 'coleader') return 'نائب القائد';
  return 'عضو';
}

export function getClanRoleRank(role: ClanRole): number {
  if (role === 'leader') return 0;
  if (role === 'coleader') return 1;
  return 2;
}

function parseClanRecord(id: string, data: Record<string, unknown>): ClanRecord {
  const emblemId =
    typeof data.emblemId === 'string' && VALID_EMBLEM_SET.has(data.emblemId)
      ? (data.emblemId as ClanEmblemId)
      : 'shield';
  const emblemColor =
    typeof data.emblemColor === 'string' && VALID_COLOR_SET.has(data.emblemColor)
      ? (data.emblemColor as ClanEmblemColor)
      : 'amber';
  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'كلان',
    nameLower: typeof data.nameLower === 'string' ? data.nameLower : '',
    tag: typeof data.tag === 'string' ? data.tag : 'CLAN',
    description: typeof data.description === 'string' ? data.description : '',
    emblemId,
    emblemColor,
    joinType: data.joinType === 'closed' ? 'closed' : 'open',
    minLevel: typeof data.minLevel === 'number' && data.minLevel >= 1 ? data.minLevel : 1,
    leaderUid: typeof data.leaderUid === 'string' ? data.leaderUid : '',
    leaderName: typeof data.leaderName === 'string' ? data.leaderName : 'قائد',
    memberCount: typeof data.memberCount === 'number' ? Math.max(1, data.memberCount) : 1,
    maxMembers: typeof data.maxMembers === 'number' ? data.maxMembers : 50,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function parseClanMemberRecord(uid: string, data: Record<string, unknown>): ClanMemberRecord {
  const role: ClanRole =
    data.role === 'leader' || data.role === 'coleader' ? data.role : 'member';
  return {
    uid,
    clanId: typeof data.clanId === 'string' ? data.clanId : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : 'لاعب',
    level: typeof data.level === 'number' && data.level >= 1 ? data.level : 1,
    totalPointsEarned:
      typeof data.totalPointsEarned === 'number' && data.totalPointsEarned >= 0
        ? data.totalPointsEarned
        : 0,
    role,
    joinedAtMs: toMillis(data.joinedAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

/**
 * Lists public clans (bounded query matching security rule: memberCount >= 1).
 */
export async function listPublicClans(): Promise<ClanRecord[]> {
  try {
    const q = query(
      collection(db, 'clans'),
      where('memberCount', '>=', 1),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows: ClanRecord[] = [];
    snap.forEach((d) => {
      rows.push(parseClanRecord(d.id, d.data() as Record<string, unknown>));
    });
    rows.sort((a, b) => {
      if (b.memberCount !== a.memberCount) return b.memberCount - a.memberCount;
      return b.updatedAtMs - a.updatedAtMs;
    });
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'clans');
  }
}

/**
 * Finds any Clan directly by its Firestore Clan ID (even closed clans) or by exact #TAG / name from public list.
 */
export async function findClanByIdOrTag(rawQuery: string): Promise<ClanRecord | null> {
  const cleanRaw = rawQuery.trim();
  if (!cleanRaw) return null;
  const cleanId = cleanRaw.replace(/^#+/, '').trim();

  if (/^[a-zA-Z0-9_-]{3,128}$/.test(cleanId)) {
    try {
      const snap = await getDoc(doc(db, 'clans', cleanId));
      if (snap.exists()) {
        return parseClanRecord(snap.id, snap.data() as Record<string, unknown>);
      }
    } catch {
      // Fall through to tag/name lookup
    }
  }

  const tagCandidate = sanitizeClanTag(cleanId);
  const lowerCandidate = cleanId.toLowerCase();
  const publicList = await listPublicClans();
  return (
    publicList.find(
      (c) =>
        c.id.toLowerCase() === lowerCandidate ||
        (tagCandidate.length >= 2 && c.tag.toUpperCase() === tagCandidate) ||
        c.nameLower === lowerCandidate
    ) ?? null
  );
}

export function subscribeClan(
  clanId: string,
  onData: (clan: ClanRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'clans', clanId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseClanRecord(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeMyClanMembership(
  clanId: string,
  uid: string,
  onChange: (member: ClanMemberRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'clans', clanId, 'members', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(parseClanMemberRecord(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeClanMembers(
  clanId: string,
  onData: (members: ClanMemberRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'clans', clanId, 'members'),
    where('level', '>=', 1),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ClanMemberRecord[] = [];
      snap.forEach((d) => {
        list.push(parseClanMemberRecord(d.id, d.data() as Record<string, unknown>));
      });
      list.sort((a, b) => {
        const roleDiff = getClanRoleRank(a.role) - getClanRoleRank(b.role);
        if (roleDiff !== 0) return roleDiff;
        if (b.level !== a.level) return b.level - a.level;
        return b.totalPointsEarned - a.totalPointsEarned;
      });
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeClanMessages(
  clanId: string,
  onData: (messages: ClanMessageRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'clans', clanId, 'messages'),
    where('createdAt', '>=', Timestamp.fromMillis(0)),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ClanMessageRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const senderRole: ClanRole =
          data.senderRole === 'leader' || data.senderRole === 'coleader'
            ? data.senderRole
            : 'member';
        items.push({
          id: d.id,
          uid: typeof data.uid === 'string' ? data.uid : '',
          clanId: typeof data.clanId === 'string' ? data.clanId : clanId,
          senderName: typeof data.senderName === 'string' ? data.senderName : 'عضو',
          senderLevel: typeof data.senderLevel === 'number' ? data.senderLevel : 1,
          senderRole,
          kind: data.kind === 'system' ? 'system' : 'chat',
          text: typeof data.text === 'string' ? data.text : '',
          createdAtMs: toMillis(data.createdAt),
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

export async function createClan(params: {
  uid: string;
  displayName: string;
  level: number;
  totalPointsEarned: number;
  name: string;
  tag: string;
  description: string;
  emblemId: ClanEmblemId;
  emblemColor: ClanEmblemColor;
  joinType: ClanJoinType;
  minLevel: number;
}): Promise<{ clanId: string; clanName: string }> {
  const cleanName = params.name.trim().slice(0, 30);
  if (cleanName.length < 2) {
    throw new Error('يجب أن يتكون اسم الكلان من حرفين على الأقل.');
  }
  const cleanTag = sanitizeClanTag(params.tag);
  if (cleanTag.length < 2) {
    throw new Error('يجب أن يتكون وسم الكلان (#TAG) من حرفين أو رقمين إنجليزيين على الأقل (A-Z, 0-9).');
  }
  const cleanDesc = params.description.trim().slice(0, 160);
  const safeName = params.displayName.trim().slice(0, 50) || 'قائد';
  const safeLevel = Math.max(1, Math.min(100000, Math.floor(params.level || 1)));
  const safePoints = Math.max(0, Math.min(1000000000000, Math.floor(params.totalPointsEarned || 0)));
  const safeMinLevel = Math.max(1, Math.min(100000, Math.floor(params.minLevel || 1)));

  const clanRef = doc(collection(db, 'clans'));
  const clanId = clanRef.id;
  const memberRef = doc(db, 'clans', clanId, 'members', params.uid);
  const playerRef = doc(db, 'players', params.uid);
  const welcomeMsgRef = doc(collection(db, 'clans', clanId, 'messages'));

  try {
    await runTransaction(db, async (tx) => {
      const playerSnap = await tx.get(playerRef);
      if (!playerSnap.exists()) {
        throw new Error('يرجى الانتظار لحظة حتى يكتمل حفظ ملفك ثم المحاولة مجدداً.');
      }
      const existingClanId =
        typeof playerSnap.data()?.clanId === 'string' ? playerSnap.data()?.clanId : null;
      if (existingClanId) {
        const oldMemberSnap = await tx.get(doc(db, 'clans', existingClanId, 'members', params.uid));
        if (oldMemberSnap.exists()) {
          throw new Error('أنت منضم بالفعل إلى كلان آخر. غادر كلانك الحالي أولاً.');
        }
      }

      tx.set(clanRef, {
        id: clanId,
        name: cleanName,
        nameLower: cleanName.toLowerCase(),
        tag: cleanTag,
        description: cleanDesc,
        emblemId: params.emblemId,
        emblemColor: params.emblemColor,
        joinType: params.joinType,
        minLevel: safeMinLevel,
        leaderUid: params.uid,
        leaderName: safeName,
        memberCount: 1,
        maxMembers: 50,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(memberRef, {
        uid: params.uid,
        clanId,
        displayName: safeName,
        level: safeLevel,
        totalPointsEarned: safePoints,
        role: 'leader',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(welcomeMsgRef, {
        uid: params.uid,
        clanId,
        senderName: safeName,
        senderLevel: safeLevel,
        senderRole: 'leader',
        kind: 'system',
        text: `أنشأ ${safeName} كلان «${cleanName}» (#${cleanTag}) وبدأت المغامرة!`,
        createdAt: serverTimestamp(),
      });

      tx.update(playerRef, {
        clanId,
        clanName: cleanName,
        updatedAt: serverTimestamp(),
      });
    });

    return { clanId, clanName: cleanName };
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `clans/${clanId}`);
  }
}

export async function joinClan(params: {
  clanId: string;
  uid: string;
  displayName: string;
  level: number;
  totalPointsEarned: number;
}): Promise<{ clanId: string; clanName: string }> {
  const clanRef = doc(db, 'clans', params.clanId);
  const memberRef = doc(db, 'clans', params.clanId, 'members', params.uid);
  const playerRef = doc(db, 'players', params.uid);
  const joinMsgRef = doc(collection(db, 'clans', params.clanId, 'messages'));

  const safeName = params.displayName.trim().slice(0, 50) || 'لاعب';
  const safeLevel = Math.max(1, Math.min(100000, Math.floor(params.level || 1)));
  const safePoints = Math.max(0, Math.min(1000000000000, Math.floor(params.totalPointsEarned || 0)));

  try {
    let joinedName = '';
    await runTransaction(db, async (tx) => {
      const [clanSnap, memberSnap, playerSnap] = await Promise.all([
        tx.get(clanRef),
        tx.get(memberRef),
        tx.get(playerRef),
      ]);

      if (!clanSnap.exists()) {
        throw new Error('هذا الكلان لم يعد موجوداً.');
      }
      if (!playerSnap.exists()) {
        throw new Error('يرجى الانتظار لحظة حتى يكتمل حفظ ملفك ثم المحاولة مجدداً.');
      }

      const existingClanId =
        typeof playerSnap.data()?.clanId === 'string' ? playerSnap.data()?.clanId : null;
      if (existingClanId && existingClanId !== params.clanId) {
        const oldMemberSnap = await tx.get(doc(db, 'clans', existingClanId, 'members', params.uid));
        if (oldMemberSnap.exists()) {
          throw new Error('أنت منضم بالفعل إلى كلان آخر. غادر كلانك الحالي أولاً.');
        }
      }

      if (memberSnap.exists()) {
        joinedName = String(clanSnap.data()?.name || 'الكلان');
        tx.update(playerRef, {
          clanId: params.clanId,
          clanName: joinedName,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const clanData = clanSnap.data() as Record<string, unknown>;
      if (clanData.joinType === 'closed') {
        throw new Error('هذا الكلان مغلق للانضمام حالياً.');
      }
      const minLevel = typeof clanData.minLevel === 'number' ? clanData.minLevel : 1;
      if (safeLevel < minLevel) {
        throw new Error(`يتطلب الانضمام لهذا الكلان الوصول إلى المستوى Lv.${minLevel} على الأقل.`);
      }
      const memberCount = typeof clanData.memberCount === 'number' ? clanData.memberCount : 1;
      const maxMembers = typeof clanData.maxMembers === 'number' ? clanData.maxMembers : 50;
      if (memberCount >= maxMembers) {
        throw new Error('الكلان ممتلئ بالكامل (50/50 عضو).');
      }

      joinedName = String(clanData.name || 'الكلان');

      tx.update(clanRef, {
        memberCount: memberCount + 1,
        updatedAt: serverTimestamp(),
      });

      tx.set(memberRef, {
        uid: params.uid,
        clanId: params.clanId,
        displayName: safeName,
        level: safeLevel,
        totalPointsEarned: safePoints,
        role: 'member',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(joinMsgRef, {
        uid: params.uid,
        clanId: params.clanId,
        senderName: safeName,
        senderLevel: safeLevel,
        senderRole: 'member',
        kind: 'system',
        text: `انضم ${safeName} إلى الكلان — أهلاً وسهلاً بك!`,
        createdAt: serverTimestamp(),
      });

      tx.update(playerRef, {
        clanId: params.clanId,
        clanName: joinedName,
        updatedAt: serverTimestamp(),
      });
    });

    return { clanId: params.clanId, clanName: joinedName };
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `clans/${params.clanId}`);
  }
}

export async function leaveClan(params: {
  clanId: string;
  uid: string;
  displayName: string;
  level: number;
}): Promise<void> {
  const clanRef = doc(db, 'clans', params.clanId);
  const myMemberRef = doc(db, 'clans', params.clanId, 'members', params.uid);
  const playerRef = doc(db, 'players', params.uid);
  const safeName = params.displayName.trim().slice(0, 50) || 'عضو';
  const safeLevel = Math.max(1, Math.min(100000, Math.floor(params.level || 1)));

  // Pre-fetch candidate next leader in case current leader leaves a multi-member clan
  let candidateUid: string | null = null;
  try {
    const membersSnap = await getDocs(
      query(collection(db, 'clans', params.clanId, 'members'), where('level', '>=', 1), limit(50))
    );
    const others: ClanMemberRecord[] = [];
    membersSnap.forEach((d) => {
      if (d.id !== params.uid) {
        others.push(parseClanMemberRecord(d.id, d.data() as Record<string, unknown>));
      }
    });
    others.sort((a, b) => {
      const rDiff = getClanRoleRank(a.role) - getClanRoleRank(b.role);
      if (rDiff !== 0) return rDiff;
      if (b.level !== a.level) return b.level - a.level;
      return a.joinedAtMs - b.joinedAtMs;
    });
    candidateUid = others[0]?.uid || null;
  } catch {
    candidateUid = null;
  }

  try {
    await runTransaction(db, async (tx) => {
      const [clanSnap, myMemberSnap, playerSnap] = await Promise.all([
        tx.get(clanRef),
        tx.get(myMemberRef),
        tx.get(playerRef),
      ]);

      if (!clanSnap.exists() || !myMemberSnap.exists()) {
        if (playerSnap.exists()) {
          tx.update(playerRef, {
            clanId: null,
            clanName: null,
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      const clanData = clanSnap.data() as Record<string, unknown>;
      const myData = myMemberSnap.data() as Record<string, unknown>;
      const memberCount = typeof clanData.memberCount === 'number' ? clanData.memberCount : 1;
      const myRole: ClanRole =
        myData.role === 'leader' || myData.role === 'coleader' ? myData.role : 'member';

      let successorSnap = null;
      if (myRole === 'leader' && memberCount > 1 && candidateUid) {
        successorSnap = await tx.get(doc(db, 'clans', params.clanId, 'members', candidateUid));
      }

      if (memberCount <= 1 && myRole === 'leader') {
        tx.delete(myMemberRef);
        tx.delete(clanRef);
        if (playerSnap.exists()) {
          tx.update(playerRef, {
            clanId: null,
            clanName: null,
            updatedAt: serverTimestamp(),
          });
        }
        return;
      }

      const leaveMsgRef = doc(collection(db, 'clans', params.clanId, 'messages'));

      if (myRole === 'leader') {
        if (!successorSnap || !successorSnap.exists()) {
          throw new Error('لم يتم العثور على عضو مناسب لنقل القيادة إليه قبل المغادرة.');
        }
        const successorData = successorSnap.data() as Record<string, unknown>;
        const successorName =
          typeof successorData.displayName === 'string' && successorData.displayName.trim()
            ? successorData.displayName.trim().slice(0, 50)
            : 'القائد الجديد';
        const successorRef = doc(db, 'clans', params.clanId, 'members', successorSnap.id);

        tx.set(leaveMsgRef, {
          uid: params.uid,
          clanId: params.clanId,
          senderName: safeName,
          senderLevel: safeLevel,
          senderRole: myRole,
          kind: 'system',
          text: `غادر ${safeName} الكلان ونقل القيادة إلى ${successorName}.`,
          createdAt: serverTimestamp(),
        });

        tx.update(successorRef, {
          role: 'leader',
          updatedAt: serverTimestamp(),
        });

        tx.update(clanRef, {
          memberCount: Math.max(1, memberCount - 1),
          leaderUid: successorSnap.id,
          leaderName: successorName,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(leaveMsgRef, {
          uid: params.uid,
          clanId: params.clanId,
          senderName: safeName,
          senderLevel: safeLevel,
          senderRole: myRole,
          kind: 'system',
          text: `غادر ${safeName} الكلان.`,
          createdAt: serverTimestamp(),
        });

        tx.update(clanRef, {
          memberCount: Math.max(1, memberCount - 1),
          updatedAt: serverTimestamp(),
        });
      }

      tx.delete(myMemberRef);
      if (playerSnap.exists()) {
        tx.update(playerRef, {
          clanId: null,
          clanName: null,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `clans/${params.clanId}`);
  }
}

export async function clearMyOrphanClan(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'players', uid), {
      clanId: null,
      clanName: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
  }
}

export async function syncMyClanMemberStats(params: {
  clanId: string;
  uid: string;
  displayName: string;
  level: number;
  totalPointsEarned: number;
}): Promise<void> {
  try {
    const memberRef = doc(db, 'clans', params.clanId, 'members', params.uid);
    const snap = await getDoc(memberRef);
    if (!snap.exists()) return;
    await updateDoc(memberRef, {
      displayName: params.displayName.trim().slice(0, 50) || 'لاعب',
      level: Math.max(1, Math.min(100000, Math.floor(params.level || 1))),
      totalPointsEarned: Math.max(0, Math.min(1000000000000, Math.floor(params.totalPointsEarned || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical stat sync
  }
}

export async function setClanMemberRole(params: {
  clanId: string;
  targetUid: string;
  targetName: string;
  newRole: 'coleader' | 'member';
  actorUid: string;
  actorName: string;
  actorLevel: number;
  actorRole: ClanRole;
}): Promise<void> {
  const memberRef = doc(db, 'clans', params.clanId, 'members', params.targetUid);
  const msgRef = doc(collection(db, 'clans', params.clanId, 'messages'));
  const safeActorName = params.actorName.trim().slice(0, 50) || 'القائد';
  const safeActorLevel = Math.max(1, Math.min(100000, Math.floor(params.actorLevel || 1)));

  try {
    await runTransaction(db, async (tx) => {
      const targetSnap = await tx.get(memberRef);
      if (!targetSnap.exists()) {
        throw new Error('لم يعد هذا اللاعب عضواً في الكلان.');
      }
      if (targetSnap.data()?.role === 'leader') {
        throw new Error('لا يمكن تغيير رتبة قائد الكلان.');
      }
      tx.update(memberRef, {
        role: params.newRole,
        updatedAt: serverTimestamp(),
      });
      tx.set(msgRef, {
        uid: params.actorUid,
        clanId: params.clanId,
        senderName: safeActorName,
        senderLevel: safeActorLevel,
        senderRole: params.actorRole,
        kind: 'system',
        text:
          params.newRole === 'coleader'
            ? `قام ${safeActorName} بترقية ${params.targetName} إلى نائب القائد.`
            : `أعاد ${safeActorName} رتبة ${params.targetName} إلى عضو.`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `clans/${params.clanId}/members/${params.targetUid}`);
  }
}

export async function kickClanMember(params: {
  clanId: string;
  targetUid: string;
  targetName: string;
  actorUid: string;
  actorName: string;
  actorLevel: number;
  actorRole: ClanRole;
}): Promise<void> {
  const clanRef = doc(db, 'clans', params.clanId);
  const targetRef = doc(db, 'clans', params.clanId, 'members', params.targetUid);
  const msgRef = doc(collection(db, 'clans', params.clanId, 'messages'));
  const safeActorName = params.actorName.trim().slice(0, 50) || 'القائد';
  const safeActorLevel = Math.max(1, Math.min(100000, Math.floor(params.actorLevel || 1)));

  try {
    await runTransaction(db, async (tx) => {
      const [clanSnap, targetSnap] = await Promise.all([tx.get(clanRef), tx.get(targetRef)]);
      if (!clanSnap.exists() || !targetSnap.exists()) {
        throw new Error('لم يعد هذا العضو في الكلان.');
      }
      if (targetSnap.data()?.role === 'leader') {
        throw new Error('لا يمكن طرد قائد الكلان.');
      }
      const memberCount =
        typeof clanSnap.data()?.memberCount === 'number' ? clanSnap.data()?.memberCount : 1;

      tx.delete(targetRef);
      tx.update(clanRef, {
        memberCount: Math.max(1, memberCount - 1),
        updatedAt: serverTimestamp(),
      });
      tx.set(msgRef, {
        uid: params.actorUid,
        clanId: params.clanId,
        senderName: safeActorName,
        senderLevel: safeActorLevel,
        senderRole: params.actorRole,
        kind: 'system',
        text: `قام ${safeActorName} بإخراج ${params.targetName} من الكلان.`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, `clans/${params.clanId}/members/${params.targetUid}`);
  }
}

export async function updateClanSettings(params: {
  clanId: string;
  leaderUid: string;
  name: string;
  description: string;
  emblemId: ClanEmblemId;
  emblemColor: ClanEmblemColor;
  joinType: ClanJoinType;
  minLevel: number;
}): Promise<void> {
  const cleanName = params.name.trim().slice(0, 30);
  if (cleanName.length < 2) {
    throw new Error('يجب أن يتكون اسم الكلان من حرفين على الأقل.');
  }
  const cleanDesc = params.description.trim().slice(0, 160);
  const safeMinLevel = Math.max(1, Math.min(100000, Math.floor(params.minLevel || 1)));
  const clanRef = doc(db, 'clans', params.clanId);
  const playerRef = doc(db, 'players', params.leaderUid);

  try {
    await runTransaction(db, async (tx) => {
      const [clanSnap, playerSnap] = await Promise.all([tx.get(clanRef), tx.get(playerRef)]);
      if (!clanSnap.exists()) {
        throw new Error('الكلان غير موجود.');
      }
      tx.update(clanRef, {
        name: cleanName,
        nameLower: cleanName.toLowerCase(),
        description: cleanDesc,
        emblemId: params.emblemId,
        emblemColor: params.emblemColor,
        joinType: params.joinType,
        minLevel: safeMinLevel,
        updatedAt: serverTimestamp(),
      });
      if (playerSnap.exists() && playerSnap.data()?.clanId === params.clanId) {
        tx.update(playerRef, {
          clanId: params.clanId,
          clanName: cleanName,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `clans/${params.clanId}`);
  }
}

export async function sendClanMessage(params: {
  clanId: string;
  uid: string;
  senderName: string;
  senderLevel: number;
  senderRole: ClanRole;
  text: string;
}): Promise<void> {
  const trimmed = params.text.trim().slice(0, 300);
  if (!trimmed) return;
  const colRef = collection(db, 'clans', params.clanId, 'messages');
  try {
    const newDocRef = doc(colRef);
    await runTransaction(db, async (tx) => {
      tx.set(newDocRef, {
        uid: params.uid,
        clanId: params.clanId,
        senderName: params.senderName.trim().slice(0, 50) || 'عضو',
        senderLevel: Math.max(1, Math.min(100000, Math.floor(params.senderLevel || 1))),
        senderRole: params.senderRole,
        kind: 'chat',
        text: trimmed,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clans/${params.clanId}/messages`);
  }
}

export async function deleteClanMessage(clanId: string, messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clans', clanId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clans/${clanId}/messages/${messageId}`);
  }
}

export function subscribeMyClanInvites(
  uid: string,
  onData: (invites: ClanInviteRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'clanInvites'),
    where('inviteeUid', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ClanInviteRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const emblemId =
          typeof data.emblemId === 'string' && VALID_EMBLEM_SET.has(data.emblemId)
            ? (data.emblemId as ClanEmblemId)
            : 'shield';
        const emblemColor =
          typeof data.emblemColor === 'string' && VALID_COLOR_SET.has(data.emblemColor)
            ? (data.emblemColor as ClanEmblemColor)
            : 'amber';
        const status: ClanInviteStatus =
          data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending';
        if (status === 'pending') {
          list.push({
            id: d.id,
            clanId: typeof data.clanId === 'string' ? data.clanId : '',
            clanName: typeof data.clanName === 'string' ? data.clanName : 'كلان',
            clanTag: typeof data.clanTag === 'string' ? data.clanTag : 'CLAN',
            emblemId,
            emblemColor,
            inviterUid: typeof data.inviterUid === 'string' ? data.inviterUid : '',
            inviterName: typeof data.inviterName === 'string' ? data.inviterName : 'عضو',
            inviteeUid: typeof data.inviteeUid === 'string' ? data.inviteeUid : uid,
            inviteeStarkId: typeof data.inviteeStarkId === 'string' ? data.inviteeStarkId : '',
            inviteeName: typeof data.inviteeName === 'string' ? data.inviteeName : 'لاعب',
            status,
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          });
        }
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function sendClanInvite(params: {
  clan: ClanRecord;
  inviterUid: string;
  inviterName: string;
  inviteeUid: string;
  inviteeStarkId: string;
  inviteeName: string;
}): Promise<void> {
  if (!params.inviteeUid || params.inviteeUid === params.inviterUid) {
    throw new Error('لا يمكنك دعوة حسابك الشخصي.');
  }
  const inviteId = `${params.clan.id}_${params.inviteeUid}`;
  const inviteRef = doc(db, 'clanInvites', inviteId);
  const memberRef = doc(db, 'clans', params.clan.id, 'members', params.inviteeUid);
  const safeInviterName = params.inviterName.trim().slice(0, 50) || 'عضو';
  const safeInviteeName = params.inviteeName.trim().slice(0, 50) || 'لاعب';
  const safeStarkId = String(params.inviteeStarkId || '').replace(/\D/g, '').slice(0, 6);

  try {
    await runTransaction(db, async (tx) => {
      const [memberSnap, inviteSnap] = await Promise.all([
        tx.get(memberRef),
        tx.get(inviteRef),
      ]);
      if (memberSnap.exists()) {
        throw new Error(`${safeInviteeName} عضو في الكلان بالفعل!`);
      }
      if (inviteSnap.exists()) {
        const existingStatus = inviteSnap.data()?.status;
        if (existingStatus === 'pending') {
          throw new Error(`تم إرسال دعوة إلى ${safeInviteeName} بالفعل، بانتظار موافقته.`);
        }
        tx.update(inviteRef, {
          clanName: params.clan.name.slice(0, 30),
          clanTag: params.clan.tag.slice(0, 8),
          emblemId: params.clan.emblemId,
          emblemColor: params.clan.emblemColor,
          inviterUid: params.inviterUid,
          inviterName: safeInviterName,
          inviteeName: safeInviteeName,
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        return;
      }

      tx.set(inviteRef, {
        clanId: params.clan.id,
        clanName: params.clan.name.slice(0, 30),
        clanTag: params.clan.tag.slice(0, 8),
        emblemId: params.clan.emblemId,
        emblemColor: params.clan.emblemColor,
        inviterUid: params.inviterUid,
        inviterName: safeInviterName,
        inviteeUid: params.inviteeUid,
        inviteeStarkId: safeStarkId,
        inviteeName: safeInviteeName,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `clanInvites/${inviteId}`);
  }
}

export async function acceptClanInvite(params: {
  inviteId: string;
  clanId: string;
  uid: string;
  displayName: string;
  level: number;
  totalPointsEarned: number;
}): Promise<{ clanId: string; clanName: string }> {
  const inviteRef = doc(db, 'clanInvites', params.inviteId);
  const clanRef = doc(db, 'clans', params.clanId);
  const memberRef = doc(db, 'clans', params.clanId, 'members', params.uid);
  const playerRef = doc(db, 'players', params.uid);
  const joinMsgRef = doc(collection(db, 'clans', params.clanId, 'messages'));

  const safeName = params.displayName.trim().slice(0, 50) || 'لاعب';
  const safeLevel = Math.max(1, Math.min(100000, Math.floor(params.level || 1)));
  const safePoints = Math.max(0, Math.min(1000000000000, Math.floor(params.totalPointsEarned || 0)));

  try {
    let joinedName = '';
    await runTransaction(db, async (tx) => {
      const [inviteSnap, clanSnap, memberSnap, playerSnap] = await Promise.all([
        tx.get(inviteRef),
        tx.get(clanRef),
        tx.get(memberRef),
        tx.get(playerRef),
      ]);

      if (!inviteSnap.exists() || inviteSnap.data()?.status !== 'pending') {
        throw new Error('هذه الدعوة لم تعد صالحة أو تم الرد عليها مسبقاً.');
      }
      if (!clanSnap.exists()) {
        tx.update(inviteRef, { status: 'declined', updatedAt: serverTimestamp() });
        throw new Error('هذا الكلان لم يعد موجوداً.');
      }
      if (!playerSnap.exists()) {
        throw new Error('يرجى الانتظار لحظة حتى يكتمل حفظ ملفك ثم المحاولة مجدداً.');
      }

      const existingClanId =
        typeof playerSnap.data()?.clanId === 'string' ? playerSnap.data()?.clanId : null;
      if (existingClanId && existingClanId !== params.clanId) {
        const oldMemberSnap = await tx.get(doc(db, 'clans', existingClanId, 'members', params.uid));
        if (oldMemberSnap.exists()) {
          throw new Error('أنت منضم بالفعل إلى كلان آخر. غادر كلانك الحالي أولاً لقبول الدعوة.');
        }
      }

      const clanData = clanSnap.data() as Record<string, unknown>;
      joinedName = String(clanData.name || 'الكلان');

      if (memberSnap.exists()) {
        tx.update(inviteRef, { status: 'accepted', updatedAt: serverTimestamp() });
        tx.update(playerRef, {
          clanId: params.clanId,
          clanName: joinedName,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const memberCount = typeof clanData.memberCount === 'number' ? clanData.memberCount : 1;
      const maxMembers = typeof clanData.maxMembers === 'number' ? clanData.maxMembers : 50;
      if (memberCount >= maxMembers) {
        throw new Error('الكلان ممتلئ بالكامل (50/50 عضو).');
      }

      tx.update(clanRef, {
        memberCount: memberCount + 1,
        updatedAt: serverTimestamp(),
      });

      tx.set(memberRef, {
        uid: params.uid,
        clanId: params.clanId,
        displayName: safeName,
        level: safeLevel,
        totalPointsEarned: safePoints,
        role: 'member',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(joinMsgRef, {
        uid: params.uid,
        clanId: params.clanId,
        senderName: safeName,
        senderLevel: safeLevel,
        senderRole: 'member',
        kind: 'system',
        text: `انضم ${safeName} إلى الكلان عبر دعوة صديق — أهلاً بك!`,
        createdAt: serverTimestamp(),
      });

      tx.update(playerRef, {
        clanId: params.clanId,
        clanName: joinedName,
        updatedAt: serverTimestamp(),
      });

      tx.update(inviteRef, {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
    });

    return { clanId: params.clanId, clanName: joinedName };
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `clanInvites/${params.inviteId}`);
  }
}

export async function declineClanInvite(inviteId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'clanInvites', inviteId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clanInvites/${inviteId}`);
  }
}
