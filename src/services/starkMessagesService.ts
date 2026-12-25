import {
  Timestamp,
  addDoc,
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
import { isAdminUser } from '../utils/cloudSave';
import { PetDefinition } from '../types';

export const GLOBAL_CHAT_ROOM_ID = 'global_main';

export interface ChatMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string | null; // null for global
  roomType: 'global' | 'dm';
  content: string;
  originalContent?: string;
  isRemoved: boolean;
  kind?: 'text' | 'pet_share';
  petCard?: {
    petId: string;
    nameAr: string;
    nameEn: string;
    rarity: string;
    tapMultiplier: number;
    fluent3dUrl: string;
    isGolden: boolean;
  };
  createdAtMs: number;
}

export interface ModerationLogRecord {
  id: string;
  messageId: string;
  senderUid: string;
  senderName: string;
  recipientUid: string | null;
  originalContent: string;
  reason: string;
  createdAtMs: number;
}

// Profanity list for background moderation
const PROFANITY_LIST = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'cock', 'pussy', 'whore', 'slut',
  'قحب', 'منيوك', 'كس', 'طيز', 'متنيك', 'كلب', 'حشاش', 'قحبة', 'عاهر', 'شرموط', 'زبي'
];

export function silentModerationFilter(text: string): { flagged: boolean; reason: string; cleanedText: string } {
  const normalized = text.toLowerCase().replace(/[\u0640\u200b-\u200d\ufeff]/g, '').trim();
  for (const word of PROFANITY_LIST) {
    if (normalized.includes(word.toLowerCase())) {
      return {
        flagged: true,
        reason: `مخالفة قواعد المحتوى (كلمة محظورة: ${word})`,
        cleanedText: 'تم حذف الرسالة',
      };
    }
  }
  return { flagged: false, reason: '', cleanedText: text };
}

export async function sendChatMessage(params: {
  currentUser: FirebaseUser;
  recipientUid: string | null; // null for global
  content: string;
  petCard?: ChatMessageRecord['petCard'];
}): Promise<{ wasFiltered: boolean }> {
  const { currentUser, recipientUid, content, petCard } = params;
  const isGlobal = !recipientUid;
  const roomType = isGlobal ? 'global' : 'dm';

  const cleanContent = content.trim().slice(0, 500);
  if (!cleanContent && !petCard) return { wasFiltered: false };

  const mod = silentModerationFilter(cleanContent);
  const finalContent = mod.flagged ? mod.cleanedText : cleanContent;

  const senderName = currentUser.displayName || currentUser.email?.split('@')[0] || 'لاعب STARK';

  const msgRef = doc(collection(db, 'chatMessages'));
  const msgId = msgRef.id;

  try {
    await runTransaction(db, async (tx) => {
      // Check if global locked or user banned/muted
      if (isGlobal) {
        const settingsRef = doc(db, 'chatSettings', 'singleton');
        const settingsSnap = await tx.get(settingsRef);
        if (settingsSnap.exists() && settingsSnap.data().globalLocked === true && !isAdminUser(currentUser)) {
          throw new Error('الشات العام مقفل حالياً من قبل الإدارة.');
        }
      }

      const playerRef = doc(db, 'players', currentUser.uid);
      const playerSnap = await tx.get(playerRef);
      if (playerSnap.exists()) {
        const pData = playerSnap.data() as Record<string, unknown>;
        if (pData.banned === true) {
          throw new Error('حسابك محظور من الإرسال.');
        }
      }

      tx.set(msgRef, {
        senderUid: currentUser.uid,
        senderName,
        recipientUid: recipientUid || null,
        roomType,
        content: finalContent,
        originalContent: mod.flagged ? cleanContent : null,
        isRemoved: mod.flagged,
        kind: petCard ? 'pet_share' : 'text',
        petCard: petCard || null,
        createdAt: serverTimestamp(),
      });

      if (mod.flagged) {
        const logRef = doc(collection(db, 'moderationLogs'));
        tx.set(logRef, {
          messageId: msgId,
          senderUid: currentUser.uid,
          senderName,
          recipientUid: recipientUid || null,
          originalContent: cleanContent,
          reason: mod.reason,
          createdAt: serverTimestamp(),
        });
      }
    });

    return { wasFiltered: mod.flagged };
  } catch (error) {
    if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, 'chatMessages');
    return { wasFiltered: false };
  }
}

export function subscribeGlobalMessages(
  onData: (msgs: ChatMessageRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'chatMessages'),
    where('roomType', '==', 'global'),
    limit(80)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessageRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | null;
        items.push({
          id: d.id,
          senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
          senderName: typeof data.senderName === 'string' ? data.senderName : 'لاعب STARK',
          recipientUid: null,
          roomType: 'global',
          content: typeof data.content === 'string' ? data.content : '',
          originalContent: typeof data.originalContent === 'string' ? data.originalContent : undefined,
          isRemoved: Boolean(data.isRemoved),
          kind: data.kind === 'pet_share' ? 'pet_share' : 'text',
          petCard: data.petCard || undefined,
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        });
      });
      items.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeDmMessages(
  myUid: string,
  peerUid: string,
  onData: (msgs: ChatMessageRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q1 = query(
    collection(db, 'chatMessages'),
    where('roomType', '==', 'dm'),
    where('senderUid', '==', myUid),
    where('recipientUid', '==', peerUid),
    limit(60)
  );
  const q2 = query(
    collection(db, 'chatMessages'),
    where('roomType', '==', 'dm'),
    where('senderUid', '==', peerUid),
    where('recipientUid', '==', myUid),
    limit(60)
  );

  let list1: ChatMessageRecord[] = [];
  let list2: ChatMessageRecord[] = [];

  const update = () => {
    const combined = [...list1, ...list2];
    combined.sort((a, b) => a.createdAtMs - b.createdAtMs);
    const unique = Array.from(new Map(combined.map(m => [m.id, m])).values());
    onData(unique.slice(-80));
  };

  const unsub1 = onSnapshot(q1, (snap) => {
    list1 = [];
    snap.forEach((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | null;
      list1.push({
        id: d.id,
        senderUid: data.senderUid,
        senderName: data.senderName || 'لاعب STARK',
        recipientUid: data.recipientUid,
        roomType: 'dm',
        content: data.content || '',
        isRemoved: Boolean(data.isRemoved),
        kind: data.kind === 'pet_share' ? 'pet_share' : 'text',
        petCard: data.petCard || undefined,
        createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
      });
    });
    update();
  }, (err) => { if (onError) onError(err); });

  const unsub2 = onSnapshot(q2, (snap) => {
    list2 = [];
    snap.forEach((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | null;
      list2.push({
        id: d.id,
        senderUid: data.senderUid,
        senderName: data.senderName || 'لاعب STARK',
        recipientUid: data.recipientUid,
        roomType: 'dm',
        content: data.content || '',
        isRemoved: Boolean(data.isRemoved),
        kind: data.kind === 'pet_share' ? 'pet_share' : 'text',
        petCard: data.petCard || undefined,
        createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
      });
    });
    update();
  }, (err) => { if (onError) onError(err); });

  return () => {
    unsub1();
    unsub2();
  };
}

export async function adminExecuteCommand(command: string): Promise<{ reply: string; success: boolean }> {
  const raw = command.trim();
  const cmd = raw.toLowerCase();

  try {
    if (cmd === '/lock' || cmd.includes('اقفل الشات') || cmd.includes('قفل الشات')) {
      const settingsRef = doc(db, 'chatSettings', 'singleton');
      await setDoc(settingsRef, { globalLocked: true, updatedAt: serverTimestamp() }, { merge: true });
      return { reply: 'تم قفل الشات العام بنجاح ✓', success: true };
    }
    if (cmd === '/unlock' || cmd.includes('افتح الشات') || cmd.includes('فتح الشات')) {
      const settingsRef = doc(db, 'chatSettings', 'singleton');
      await setDoc(settingsRef, { globalLocked: false, updatedAt: serverTimestamp() }, { merge: true });
      return { reply: 'تم فتح الشات العام بنجاح ✓', success: true };
    }
    if (cmd === '/bans' || cmd.includes('المحظورين') || cmd.includes('محظور')) {
      const snap = await getDocs(query(collection(db, 'players'), where('banned', '==', true), limit(30)));
      if (snap.empty) return { reply: 'لا يوجد أي لاعب محظور حالياً.', success: true };
      const names: string[] = [];
      snap.forEach(d => {
        const dat = d.data();
        names.push(`• ${dat.displayName || 'لاعب'} (STARK ID: ${dat.starkId || '—'})`);
      });
      return { reply: `قائمة المحظورين:\n${names.join('\n')}`, success: true };
    }
    if (cmd === '/flagged' || cmd.includes('مخالفة') || cmd.includes('الرسائل المخالفة')) {
      const snap = await getDocs(query(collection(db, 'moderationLogs'), limit(25)));
      if (snap.empty) return { reply: 'لا توجد رسائل مخالفة مسجلة.', success: true };
      const logs: string[] = [];
      snap.forEach(d => {
        const dat = d.data();
        logs.push(`• ${dat.senderName}: "${dat.originalContent}" (${dat.reason})`);
      });
      return { reply: `آخر الرسائل المخالفة المرصودة بواسطة Magic AI:\n${logs.join('\n')}`, success: true };
    }
    if (cmd.includes('دردشات') || cmd.includes('محادثات') || cmd.includes('chats') || cmd.includes('conversations') || cmd === '/chats') {
      const snap = await getDocs(query(collection(db, 'chatMessages'), limit(25)));
      if (snap.empty) return { reply: 'لا توجد رسائل أو دردشات مسجلة في قاعدة البيانات بعد.', success: true };
      const msgs: string[] = [];
      snap.forEach(d => {
        const dat = d.data();
        msgs.push(`• [${dat.roomType?.toUpperCase()}] ${dat.senderName}: "${dat.content}"`);
      });
      return { reply: `آخر المحادثات والرسائل النشطة في النظام:\n${msgs.join('\n')}`, success: true };
    }
    if (cmd.startsWith('احظر ') || cmd.startsWith('حظر ') || cmd.startsWith('ban ')) {
      const target = raw.replace(/^(احظر|حظر|ban)\s+/i, '').trim();
      const playersSnap = await getDocs(query(collection(db, 'players'), limit(100)));
      let foundUid: string | null = null;
      let foundName = target;
      playersSnap.forEach(d => {
        const dat = d.data();
        const dName = (dat.displayName || '').toLowerCase();
        const sId = dat.starkId || '';
        if (dName.includes(target.toLowerCase()) || sId === target) {
          foundUid = d.id;
          foundName = dat.displayName || target;
        }
      });
      if (foundUid) {
        await updateDoc(doc(db, 'players', foundUid), { banned: true, banReason: 'حظر بأمر Magic AI' });
        return { reply: `تم حظر اللاعب "${foundName}" بنجاح بواسطة Magic AI ✓`, success: true };
      }
      return { reply: `لم أتمكن من العثور على لاعب يطابق "${target}" لحظره.`, success: false };
    }

    // Natural conversation / Magic AI reply
    return {
      reply: `مرحباً بك يا مدير STARK. بصفتي مساعد Magic AI، فهمت طلبك: "${command}". يمكنك أن تطلب مني: "اعرض الدردشات"، "اعرض المحظورين"، "احظر [اسم اللاعب]"، أو قفل/فتح الشات.`,
      success: true,
    };
  } catch (err) {
    return {
      reply: `خطأ في تنفيذ الأمر: ${err instanceof Error ? err.message : 'Unknown error'}`,
      success: false,
    };
  }
}
