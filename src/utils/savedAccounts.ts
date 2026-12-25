export interface SavedAccountEntry {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  starkId: string | null;
  providerId: 'google.com' | 'password';
  lastUsedAt: number;
}

const STORAGE_KEY = 'infinite_tap_saved_accounts_v1';
export const MAX_SAVED_ACCOUNTS = 2;

export function loadSavedAccounts(): SavedAccountEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedAccountEntry =>
          Boolean(item) &&
          typeof item.uid === 'string' &&
          typeof item.email === 'string' &&
          item.email.includes('@')
      )
      .slice(0, MAX_SAVED_ACCOUNTS);
  } catch {
    return [];
  }
}

export function saveSavedAccounts(list: SavedAccountEntry[]): SavedAccountEntry[] {
  const trimmed = list
    .filter((a) => Boolean(a.uid) && Boolean(a.email))
    .slice(0, MAX_SAVED_ACCOUNTS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
  return trimmed;
}

export function upsertSavedAccount(entry: Omit<SavedAccountEntry, 'lastUsedAt'>): SavedAccountEntry[] {
  const current = loadSavedAccounts();
  const nextEntry: SavedAccountEntry = {
    ...entry,
    email: entry.email.trim().toLowerCase(),
    displayName: entry.displayName.trim().slice(0, 50) || entry.email.split('@')[0] || 'لاعب STARK',
    photoURL: entry.photoURL || '',
    starkId: entry.starkId || null,
    lastUsedAt: Date.now(),
  };

  const withoutMatch = current.filter(
    (a) => a.uid !== nextEntry.uid && a.email.toLowerCase() !== nextEntry.email
  );

  // Keep the most recent other account + the active one (max 2)
  const merged = [nextEntry, ...withoutMatch].slice(0, MAX_SAVED_ACCOUNTS);
  return saveSavedAccounts(merged);
}

export function removeSavedAccount(uid: string): SavedAccountEntry[] {
  const next = loadSavedAccounts().filter((a) => a.uid !== uid);
  return saveSavedAccounts(next);
}
