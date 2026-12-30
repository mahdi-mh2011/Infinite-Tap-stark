import React, { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  Gift,
  Wrench,
  Gamepad2,
  Headphones,
  X,
} from 'lucide-react';
import { PlayerStats, PetInstance, FloatingTextItem, EggTier, PetDefinition } from './types';
import { PET_DEFINITIONS, INITIAL_QUESTS, VALID_PET_ID_SET, validateFusionSelection } from './data/pets';
import { Header } from './components/Header';
import { Navbar, AppTab } from './components/Navbar';
import { HomeTab } from './components/HomeTab';
import { ExchangeTab } from './components/ExchangeTab';
import { ExchangeShopTab } from './components/ExchangeShopTab';
import { PetsFusionTab, FuseResult } from './components/PetsFusionTab';
import { FriendsTransfersTab } from './components/FriendsTransfersTab';
import { LeaderboardQuestsTab } from './components/LeaderboardQuestsTab';
import { GameStoreTab } from './components/GameStoreTab';
import { SettingsModal } from './components/SettingsModal';
import { AccountModal } from './components/AccountModal';
import { MagicAiSupportModal } from './components/MagicAiSupportModal';
import { AdminPortalPage } from './components/AdminPortalPage';
import { LuckyWheelModal } from './components/LuckyWheelModal';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { SidebarNav } from './components/SidebarNav';
import { UnsupportedDeviceScreen } from './components/UnsupportedDeviceScreen';
import { VersionWelcomeModal } from './components/VersionWelcomeModal';
import {
  ActiveHeroCameo,
  HeroCameoType,
  createHeroCameo,
} from './components/TapHeroCameos';
import { soundManager } from './utils/audio';
import { getLevelInfo, MAX_PET_SLOTS, getUnlockedPetSlots } from './utils/level';
import { CHRISTMAS_EVENT_END_MS, isChristmasEventActive } from './utils/events';
import {
  DEVICE_EDITION_SPECS,
  detectHardwareEdition,
  detectUnsupportedDevice,
} from './utils/deviceEdition';
import {
  AUTO_TAP_CLICKS_PER_SECOND,
  INFINITY_TAB_ONE_CASH_BONUS,
  INFINITY_TAB_ONE_NAME,
  SubscriptionDurationKey,
  getAutoTapSubscriptionInfo,
  getInfinityTabOneStatus,
} from './utils/subscription';
import {
  WHEEL_COOLDOWN_MS,
  WheelLocalState,
  WheelSlice,
  loadWheelState,
  saveWheelState,
} from './utils/wheel';
import { auth } from './firebase';
import {
  SavedAccountEntry,
  loadSavedAccounts,
  removeSavedAccount,
  upsertSavedAccount,
} from './utils/savedAccounts';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  FriendRequestRecord,
  FriendTransferRecord,
  SiteConfigState,
  StarkPublicProfile,
  claimIncomingTransfer,
  clearClaimedTransfersFromHistory,
  createCloudPlayer,
  ensurePlayerPrivateStarkId,
  ensurePlayerStarkId,
  hideTransferFromHistory,
  isAdminUser,
  isValidPrivateStarkId,
  isValidStarkId,
  loadCloudPlayer,
  removeFriendOrRequest,
  removeLeaderboardEntry,
  respondToFriendRequest,
  sendFriendRequest,
  sendTransferToFriend,
  subscribeIncomingFriendRequests,
  subscribeIncomingTransfers,
  subscribeMyCloudPlayer,
  subscribeSelfToInfinityTabOne,
  subscribeSentFriendRequests,
  subscribeSentTransfers,
  subscribeSiteConfig,
  updateCloudPlayer,
} from './utils/cloudSave';

function isAdminPortalRoute(): boolean {
  try {
    const pathname = (window.location.pathname || '').toLowerCase();
    const params = new URLSearchParams(window.location.search || '');
    const hash = (window.location.hash || '').toLowerCase();
    return (
      pathname.startsWith('/admin') ||
      params.has('admin') ||
      hash === '#admin' ||
      hash === '#/admin'
    );
  } catch {
    return false;
  }
}

const STORAGE_KEY = 'infinite_tap_stark_roblox_v1';
const LEGACY_SESSION_KEY = 'infinite_tap_stark_session_roblox_v1';
const FULL_RESET_KEY = 'infinite_tap_full_reset_v6';
const CLOUD_FULL_RESET_PREFIX = 'infinite_tap_cloud_full_reset_v6_';
const GLOBAL_RESET_EPOCH_MS = Date.parse('2026-12-26T02:20:00Z');

const DEFAULT_STATE: PlayerStats = {
  points: 0,
  totalPointsEarned: 0,
  cash: 0,
  pets: [],
  equippedPetIds: [],
  quests: INITIAL_QUESTS,
  settings: {
    soundEnabled: true,
    musicEnabled: true,
    hapticEnabled: true,
    floatingNumbersEnabled: true,
    highPerformanceMode: false,
  },
  stats: {
    totalClicks: 0,
    eggsHatched: 0,
    petsSold: 0,
    totalExchanged: 0,
    petsFused: 0,
    cashSpent: 0,
    pointsSpent: 0,
  },
};

function normalizeState(raw: Record<string, unknown> | null): PlayerStats {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const parsed = raw as Partial<PlayerStats> & {
    energy?: unknown;
    maxEnergy?: unknown;
    lastEnergyTimestamp?: unknown;
  };
  // Automatically reset/strip all old legacy pets so everyone starts fresh with the new pets
  const rawPets = Array.isArray(parsed.pets) ? parsed.pets : [];
  const validPets = rawPets.filter(
    (p): p is PetInstance =>
      Boolean(p) && typeof p === 'object' && typeof p.petId === 'string' && VALID_PET_ID_SET.has(p.petId)
  );
  const validIds = new Set(validPets.map((p) => p.instanceId));
  const rawEquipped = Array.isArray(parsed.equippedPetIds) ? parsed.equippedPetIds : [];
  const parsedPointsEarned = typeof parsed.totalPointsEarned === 'number' ? parsed.totalPointsEarned : 0;
  const maxAllowedSlots = Math.min(MAX_PET_SLOTS, getUnlockedPetSlots(getLevelInfo(parsedPointsEarned).level));
  const validEquipped = rawEquipped
    .filter((id) => typeof id === 'string' && validIds.has(id))
    .slice(0, maxAllowedSlots);

  return {
    ...DEFAULT_STATE,
    points: typeof parsed.points === 'number' ? parsed.points : 0,
    totalPointsEarned: parsedPointsEarned,
    cash: typeof parsed.cash === 'number' ? parsed.cash : 0,
    pets: validPets,
    equippedPetIds: validEquipped,
    autoTapEnabled: Boolean(parsed.autoTapEnabled),
    autoTapExpiresAt:
      typeof parsed.autoTapExpiresAt === 'number' && Number.isFinite(parsed.autoTapExpiresAt) && parsed.autoTapExpiresAt > 0
        ? parsed.autoTapExpiresAt
        : null,
    infinityTabOneEnabled: Boolean(parsed.infinityTabOneEnabled),
    infinityTabOneExpiresAt:
      typeof parsed.infinityTabOneExpiresAt === 'number' &&
      Number.isFinite(parsed.infinityTabOneExpiresAt) &&
      parsed.infinityTabOneExpiresAt > 0
        ? parsed.infinityTabOneExpiresAt
        : null,
    clanId:
      typeof parsed.clanId === 'string' && parsed.clanId.trim() ? parsed.clanId.trim() : null,
    clanName:
      typeof parsed.clanName === 'string' && parsed.clanName.trim() ? parsed.clanName.trim() : null,
    banned: Boolean(parsed.banned),
    banReason: typeof parsed.banReason === 'string' ? parsed.banReason : '',
    quests: Array.isArray(parsed.quests) && parsed.quests.length > 0 ? parsed.quests : INITIAL_QUESTS,
    settings: {
      ...DEFAULT_STATE.settings,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    },
    stats: {
      ...DEFAULT_STATE.stats,
      ...(parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {}),
      cashSpent:
        parsed.stats && typeof parsed.stats === 'object' && typeof parsed.stats.cashSpent === 'number' && Number.isFinite(parsed.stats.cashSpent)
          ? Math.max(0, parsed.stats.cashSpent)
          : 0,
      pointsSpent:
        parsed.stats && typeof parsed.stats === 'object' && typeof parsed.stats.pointsSpent === 'number' && Number.isFinite(parsed.stats.pointsSpent)
          ? Math.max(0, parsed.stats.pointsSpent)
          : 0,
    },
  };
}

function loadInitialState(): PlayerStats {
  try {
    // One-time full global wipe (v6): reset everyone to zero for the new ultra-hard season
    if (localStorage.getItem(FULL_RESET_KEY) !== 'done') {
      localStorage.setItem(FULL_RESET_KEY, 'done');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
      return DEFAULT_STATE;
    }

    const direct = localStorage.getItem(STORAGE_KEY);
    if (direct) {
      return normalizeState(JSON.parse(direct));
    }

    const legacyEmail = localStorage.getItem(LEGACY_SESSION_KEY);
    if (legacyEmail) {
      const legacySave = localStorage.getItem(`${STORAGE_KEY}_${legacyEmail}`);
      if (legacySave) {
        return normalizeState(JSON.parse(legacySave));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_STATE;
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(isAdminPortalRoute);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfigState>({
    isClosed: false,
    maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  });
  const [devBypassMaintenance, setDevBypassMaintenance] = useState(false);
  const [isMaintenanceSupportOpen, setIsMaintenanceSupportOpen] = useState(false);

  // Firebase Auth & Cloud Sync State
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'unverified'>('idle');
  const [lastSavedText, setLastSavedText] = useState<string | null>(null);
  const [starkId, setStarkId] = useState<string | null>(null);
  const [starkIdLoading, setStarkIdLoading] = useState(false);
  const [privateStarkId, setPrivateStarkId] = useState<string | null>(null);
  const [privateStarkIdLoading, setPrivateStarkIdLoading] = useState(false);
  const [justCreatedStarkAccount, setJustCreatedStarkAccount] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountEntry[]>(() =>
    loadSavedAccounts()
  );
  const [showVersionWelcome, setShowVersionWelcome] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('infinite_tap_seen_v2_1') !== '1';
    } catch {
      return true;
    }
  });
  const [incomingTransfers, setIncomingTransfers] = useState<FriendTransferRecord[]>([]);
  const [sentTransfers, setSentTransfers] = useState<FriendTransferRecord[]>([]);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [sentFriendRequests, setSentFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [transferBanner, setTransferBanner] = useState<string | null>(null);

  const hasCloudDocRef = useRef(false);
  const skipNextCloudSaveRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const maxSaveTimerRef = useRef<number | null>(null);
  const authPromptedRef = useRef(false);
  const locallyRemovedPetIdsRef = useRef<Set<string>>(new Set());
  const lastLocalChangeAtRef = useRef<number>(0);
  const claimedTransferIdsRef = useRef<Set<string>>(new Set());
  const locallyCreditedTransferIdsRef = useRef<Set<string>>(new Set());

  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const [heroCameos, setHeroCameos] = useState<ActiveHeroCameo[]>([]);
  const [comboMultiplier, setComboMultiplier] = useState<number>(1.0);
  const lastHeroTypeRef = useRef<HeroCameoType | null>(null);
  const lastHeroSpawnAtRef = useRef<number>(0);
  const heroTapCountRef = useRef<number>(0);
  const autoTapPausedStartRef = useRef<number | null>(null);
  const handleToggleAutoTap = () => {
    setAutoTapRunning((prevRunning) => {
      const nextRunning = !prevRunning;
      if (!nextRunning) {
        autoTapPausedStartRef.current = Date.now();
      } else {
        if (autoTapPausedStartRef.current) {
          const pausedDuration = Date.now() - autoTapPausedStartRef.current;
          autoTapPausedStartRef.current = null;
          if (pausedDuration > 0) {
            setGameState((prev) => ({
              ...prev,
              autoTapExpiresAt: prev.autoTapExpiresAt ? prev.autoTapExpiresAt + pausedDuration : null,
              infinityTabOneExpiresAt: prev.infinityTabOneExpiresAt ? prev.infinityTabOneExpiresAt + pausedDuration : null,
            }));
          }
        }
      }
      return nextRunning;
    });
  };

  const [autoTapRunning, setAutoTapRunning] = useState<boolean>(true);
  const [wheelState, setWheelState] = useState<WheelLocalState>(() => loadWheelState(null));
  const [wheelNowMs, setWheelNowMs] = useState<number>(() => Date.now());
  const [subNowMs, setSubNowMs] = useState<number>(() => Date.now());

  const comboCountRef = useRef<number>(0);
  const comboTimerRef = useRef<number | null>(null);
  const lastManualTapAtRef = useRef<number>(0);

  // Load game state directly from localStorage immediately so UI is instant
  const [gameState, setGameState] = useState<PlayerStats>(loadInitialState);
  const [christmasActive, setChristmasActive] = useState<boolean>(() => isChristmasEventActive());
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 420
  );
  const [unsupportedDevice] = useState(() => detectUnsupportedDevice());
  const activeDeviceEdition = detectHardwareEdition(viewportWidth);
  const activeEditionSpec = DEVICE_EDITION_SPECS[activeDeviceEdition];
  const useDesktopSidebar = activeEditionSpec.useSidebar && viewportWidth >= 900;

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const latestStateRef = useRef<PlayerStats>(gameState);
  useEffect(() => {
    latestStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    const remaining = CHRISTMAS_EVENT_END_MS - Date.now();
    if (remaining <= 0) {
      setChristmasActive(false);
      return;
    }
    const timeoutMs = Math.min(remaining, 2147483000);
    const id = window.setTimeout(() => {
      setChristmasActive(isChristmasEventActive());
    }, timeoutMs);
    return () => window.clearTimeout(id);
  }, [christmasActive]);

  const formatTimeShort = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  // Persist current state to Firestore immediately for ANY signed-in user (Google or Email/Password)
  const flushCloudSave = useCallback(async (userOverride?: FirebaseUser | null, stateOverride?: PlayerStats) => {
    const user = userOverride ?? auth.currentUser;
    const stateToSave = stateOverride ?? latestStateRef.current;
    if (!user) return;

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (maxSaveTimerRef.current) {
      window.clearTimeout(maxSaveTimerRef.current);
      maxSaveTimerRef.current = null;
    }

    setSyncStatus('saving');
    try {
      const name = user.displayName || user.email?.split('@')[0] || 'لاعب STARK';
      if (!hasCloudDocRef.current) {
        await createCloudPlayer(user.uid, name, stateToSave, user.email);
        hasCloudDocRef.current = true;
      } else {
        await updateCloudPlayer(user.uid, name, stateToSave, user.email);
      }
      setSyncStatus('saved');
      setLastSavedText(formatTimeShort());
    } catch {
      setSyncStatus('error');
    }
  }, []);

  // Ensure a 6-digit Infinite Tap Game ID and a strictly private 4-digit Admin STARK ID are assigned
  const syncMyStarkId = useCallback(
    async (
      user: FirebaseUser,
      existingRawId?: unknown,
      pointsEarnedOverride?: number,
      existingRawPrivateId?: unknown
    ) => {
      const cleanExisting = typeof existingRawId === 'string' ? existingRawId.trim() : '';
      if (isValidStarkId(cleanExisting)) {
        setStarkId(cleanExisting);
      }
      const cleanExistingPriv =
        typeof existingRawPrivateId === 'string' ? existingRawPrivateId.trim() : '';
      if (isValidPrivateStarkId(cleanExistingPriv)) {
        setPrivateStarkId(cleanExistingPriv);
      }
      setStarkIdLoading(true);
      setPrivateStarkIdLoading(true);
      try {
        const name = user.displayName || user.email?.split('@')[0] || 'لاعب STARK';
        const pts =
          typeof pointsEarnedOverride === 'number'
            ? pointsEarnedOverride
            : latestStateRef.current.totalPointsEarned;
        const playerLevel = getLevelInfo(pts).level;
        const [assignedGameId, assignedPrivateId] = await Promise.all([
          ensurePlayerStarkId(user.uid, name, playerLevel),
          ensurePlayerPrivateStarkId(user.uid).catch(() => null),
        ]);
        setStarkId(assignedGameId);
        if (assignedPrivateId) {
          setPrivateStarkId(assignedPrivateId);
        }
        return assignedGameId;
      } catch {
        return null;
      } finally {
        setStarkIdLoading(false);
        setPrivateStarkIdLoading(false);
      }
    },
    []
  );

  // Load or initialize cloud save when auth user changes
  const hydrateUserFromCloud = useCallback(async (user: FirebaseUser) => {
    setCloudHydrated(false);
    try {
      const remoteData = await loadCloudPlayer(user.uid);
      if (remoteData) {
        hasCloudDocRef.current = true;
        const normalized = normalizeState(remoteData);
        const fullResetFlag = `${CLOUD_FULL_RESET_PREFIX}${user.uid}`;
        let needsLocalResetFlag = false;
        try {
          needsLocalResetFlag = localStorage.getItem(fullResetFlag) !== 'done';
        } catch {
          needsLocalResetFlag = false;
        }
        const rawUpdatedAt = remoteData.updatedAt as
          | { toMillis?: () => number; seconds?: number }
          | number
          | undefined;
        const updatedAtMs =
          typeof rawUpdatedAt === 'number'
            ? rawUpdatedAt
            : rawUpdatedAt && typeof rawUpdatedAt.toMillis === 'function'
              ? rawUpdatedAt.toMillis()
              : rawUpdatedAt && typeof rawUpdatedAt.seconds === 'number'
                ? rawUpdatedAt.seconds * 1000
                : 0;
        const needsFullReset =
          needsLocalResetFlag || (updatedAtMs > 0 && updatedAtMs < GLOBAL_RESET_EPOCH_MS);

        if (needsFullReset) {
          // One-time full global wipe (v6): reset points, cash, pets, quests, stats, and leaderboard
          const resetState: PlayerStats = {
            ...DEFAULT_STATE,
            settings: normalized.settings,
            banned: normalized.banned,
            banReason: normalized.banReason,
          };
          skipNextCloudSaveRef.current = true;
          setGameState(resetState);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(resetState));
            localStorage.setItem(FULL_RESET_KEY, 'done');
            localStorage.setItem(fullResetFlag, 'done');
          } catch {
            // Ignore storage errors
          }
          await flushCloudSave(user, resetState);
          await syncMyStarkId(user, remoteData.starkId, 0, remoteData.privateStarkId);
        } else {
          skipNextCloudSaveRef.current = true;
          setGameState(normalized);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
            localStorage.setItem(fullResetFlag, 'done');
          } catch {
            // Ignore storage errors
          }
          setSyncStatus('saved');
          setLastSavedText(formatTimeShort());
          await syncMyStarkId(
            user,
            remoteData.starkId,
            normalized.totalPointsEarned,
            remoteData.privateStarkId
          );
        }
      } else {
        hasCloudDocRef.current = false;
        try {
          localStorage.setItem(FULL_RESET_KEY, 'done');
          localStorage.setItem(`${CLOUD_FULL_RESET_PREFIX}${user.uid}`, 'done');
        } catch {
          // Ignore storage errors
        }
        // Brand-new STARK Account: create cloud doc, assign 6-digit STARK ID, and surface it right away
        await flushCloudSave(user, latestStateRef.current);
        await syncMyStarkId(user);
        setJustCreatedStarkAccount(true);
        if (!isAdminPortalRoute()) {
          setIsAccountOpen(true);
        }
      }
    } catch {
      setSyncStatus('error');
    } finally {
      setCloudHydrated(true);
    }
  }, [flushCloudSave, syncMyStarkId]);

  // Track admin portal route changes (popstate / hashchange)
  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isAdminPortalRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Subscribe to real-time site open/close (maintenance mode) config
  useEffect(() => {
    const unsubscribe = subscribeSiteConfig((cfg) => {
      setSiteConfig(cfg);
    });
    return unsubscribe;
  }, []);

  // Subscribe to Firebase Auth readiness
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (user) {
        if (isAdminUser(user)) {
          void removeLeaderboardEntry(user.uid);
        }
        if (!isAdminPortalRoute()) {
          void hydrateUserFromCloud(user);
        }
      } else {
        hasCloudDocRef.current = false;
        setCloudHydrated(false);
        setSyncStatus('idle');
        setLastSavedText(null);
        setStarkId(null);
        setStarkIdLoading(false);
        setPrivateStarkId(null);
        setPrivateStarkIdLoading(false);
        setJustCreatedStarkAccount(false);
        setIncomingTransfers([]);
        setSentTransfers([]);
        setIncomingFriendRequests([]);
        setSentFriendRequests([]);
        setTransferBanner(null);
        claimedTransferIdsRef.current.clear();
        locallyCreditedTransferIdsRef.current.clear();
      }
    });
    return unsubscribe;
  }, [hydrateUserFromCloud]);

  // Save current signed-in account metadata (non-secret) into the 2-account quick switcher list
  useEffect(() => {
    if (!currentUser || !currentUser.email) return;
    const isGoogle = currentUser.providerData.some((p) => p.providerId === 'google.com');
    const updated = upsertSavedAccount({
      uid: currentUser.uid,
      email: currentUser.email,
      displayName: currentUser.displayName || currentUser.email.split('@')[0] || 'لاعب STARK',
      photoURL: currentUser.photoURL || '',
      starkId,
      providerId: isGoogle ? 'google.com' : 'password',
    });
    setSavedAccounts(updated);
  }, [currentUser, starkId]);

  // Subscribe to real-time Firestore player document so admin gifts (pets/cash/autoTap) and unbans apply live
  useEffect(() => {
    if (isAdminRoute || !authReady || !currentUser || !cloudHydrated) return;
    const unsubscribe = subscribeMyCloudPlayer(currentUser.uid, (cloudData, hasPendingWrites) => {
      if (hasPendingWrites) return;
      const cloudNorm = normalizeState(cloudData);
      setGameState((prev) => {
        const existingIds = new Set(prev.pets.map((p) => p.instanceId));
        const giftedOrRemotePets = cloudNorm.pets.filter(
          (p) => !existingIds.has(p.instanceId) && !locallyRemovedPetIdsRef.current.has(p.instanceId)
        );
        const idleLongEnough = Date.now() - lastLocalChangeAtRef.current > 4000;
        const adminClearedPets =
          idleLongEnough && cloudNorm.pets.length === 0 && prev.pets.length > 0;

        const nextPets = adminClearedPets
          ? []
          : giftedOrRemotePets.length > 0
            ? [...prev.pets, ...giftedOrRemotePets]
            : prev.pets;

        const nextEquipped = adminClearedPets ? [] : prev.equippedPetIds;

        const adminChangedAutoTap =
          Boolean(cloudNorm.autoTapEnabled) !== Boolean(prev.autoTapEnabled) ||
          (cloudNorm.autoTapExpiresAt ?? null) !== (prev.autoTapExpiresAt ?? null);
        const adminChangedInfinityTabOne =
          Boolean(cloudNorm.infinityTabOneEnabled) !== Boolean(prev.infinityTabOneEnabled) ||
          (cloudNorm.infinityTabOneExpiresAt ?? null) !== (prev.infinityTabOneExpiresAt ?? null);
        const clanChanged =
          (cloudNorm.clanId ?? null) !== (prev.clanId ?? null) ||
          (cloudNorm.clanName ?? null) !== (prev.clanName ?? null);
        const adminChangedBan =
          Boolean(cloudNorm.banned) !== Boolean(prev.banned) ||
          (cloudNorm.banReason || '') !== (prev.banReason || '');
        const adminChangedCurrency =
          !saveTimerRef.current &&
          idleLongEnough &&
          (Math.abs(cloudNorm.cash - prev.cash) > 0.01 ||
            Math.abs(cloudNorm.points - prev.points) > 0.5 ||
            Math.abs(cloudNorm.totalPointsEarned - prev.totalPointsEarned) > 0.5);

        if (
          giftedOrRemotePets.length === 0 &&
          !adminClearedPets &&
          !adminChangedAutoTap &&
          !adminChangedInfinityTabOne &&
          !clanChanged &&
          !adminChangedBan &&
          !adminChangedCurrency
        ) {
          return prev;
        }

        skipNextCloudSaveRef.current = true;
        return {
          ...prev,
          pets: nextPets,
          equippedPetIds: nextEquipped,
          autoTapEnabled: Boolean(cloudNorm.autoTapEnabled),
          autoTapExpiresAt: cloudNorm.autoTapExpiresAt ?? null,
          infinityTabOneEnabled: Boolean(cloudNorm.infinityTabOneEnabled),
          infinityTabOneExpiresAt: cloudNorm.infinityTabOneExpiresAt ?? null,
          clanId: cloudNorm.clanId ?? null,
          clanName: cloudNorm.clanName ?? null,
          banned: Boolean(cloudNorm.banned),
          banReason: cloudNorm.banReason || '',
          ...(adminChangedCurrency
            ? {
                cash: cloudNorm.cash,
                points: cloudNorm.points,
                totalPointsEarned: cloudNorm.totalPointsEarned,
              }
            : {}),
        };
      });
    });
    return unsubscribe;
  }, [authReady, currentUser, cloudHydrated, isAdminRoute]);

  const handleClaimIncomingTransfer = useCallback(
    async (transferId: string) => {
      const user = auth.currentUser;
      if (!user || !transferId) return;
      if (claimedTransferIdsRef.current.has(transferId)) return;
      claimedTransferIdsRef.current.add(transferId);

      try {
        const res = await claimIncomingTransfer(user.uid, transferId);
        if (!res) return;
        if (locallyCreditedTransferIdsRef.current.has(transferId)) return;
        locallyCreditedTransferIdsRef.current.add(transferId);

        skipNextCloudSaveRef.current = true;
        lastLocalChangeAtRef.current = Date.now();

        let bannerMessage = '';
        setGameState((prev) => {
          let nextCash = prev.cash;
          let nextPets = prev.pets;
          let nextAutoTapEnabled = prev.autoTapEnabled;
          let nextAutoTapExpiresAt = prev.autoTapExpiresAt ?? null;
          let nextInfinityEnabled = prev.infinityTabOneEnabled;
          let nextInfinityExpiresAt = prev.infinityTabOneExpiresAt ?? null;

          if (res.activatedInfinityTabOne) {
            nextCash = Math.round((prev.cash + res.creditedCash) * 100) / 100;
            nextAutoTapEnabled = true;
            nextAutoTapExpiresAt = res.infinityExpiresAt ?? null;
            nextInfinityEnabled = true;
            nextInfinityExpiresAt = res.infinityExpiresAt ?? null;
            bannerMessage = `استلمت هدية ${INFINITY_TAB_ONE_NAME} + $${res.creditedCash.toLocaleString()} من ${res.transfer.senderName}`;
          } else if (res.creditedCash > 0) {
            nextCash = Math.round((prev.cash + res.creditedCash) * 100) / 100;
            bannerMessage = `استلمت $${res.creditedCash.toLocaleString()} كاش من ${res.transfer.senderName}`;
          } else if (res.creditedPet) {
            const exists = prev.pets.some((p) => p.instanceId === res.creditedPet!.instanceId);
            if (!exists) {
              nextPets = [...prev.pets, res.creditedPet];
            }
            const def = PET_DEFINITIONS.find((d) => d.id === res.creditedPet!.petId);
            bannerMessage = `استلمت بت ${def ? def.nameAr : 'جديد'} من ${res.transfer.senderName}`;
          }

          const nextState: PlayerStats = {
            ...prev,
            cash: nextCash,
            pets: nextPets,
            autoTapEnabled: nextAutoTapEnabled,
            autoTapExpiresAt: nextAutoTapExpiresAt,
            infinityTabOneEnabled: nextInfinityEnabled,
            infinityTabOneExpiresAt: nextInfinityExpiresAt,
          };
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
          } catch {
            // Ignore storage errors
          }
          return nextState;
        });

        if (bannerMessage) {
          setTransferBanner(bannerMessage);
          soundManager.playClick(latestStateRef.current.settings.soundEnabled);
        }
      } catch (err) {
        claimedTransferIdsRef.current.delete(transferId);
        const message = err instanceof Error ? err.message : '';
        if (message) {
          setTransferBanner(message);
        }
      }
    },
    []
  );

  // Subscribe to real-time Friend Requests & Transfers
  useEffect(() => {
    if (isAdminRoute || !authReady || !currentUser || !cloudHydrated) return;

    const unsubInTransfers = subscribeIncomingTransfers(currentUser.uid, (list) => {
      setIncomingTransfers(list);
      list.forEach((t) => {
        if (t.status === 'pending' && !claimedTransferIdsRef.current.has(t.id)) {
          void handleClaimIncomingTransfer(t.id);
        }
      });
    });
    const unsubOutTransfers = subscribeSentTransfers(currentUser.uid, setSentTransfers);
    const unsubInFriends = subscribeIncomingFriendRequests(
      currentUser.uid,
      setIncomingFriendRequests
    );
    const unsubOutFriends = subscribeSentFriendRequests(currentUser.uid, setSentFriendRequests);

    return () => {
      unsubInTransfers();
      unsubOutTransfers();
      unsubInFriends();
      unsubOutFriends();
    };
  }, [authReady, currentUser, cloudHydrated, isAdminRoute, handleClaimIncomingTransfer]);

  const handleSendFriendRequest = useCallback(
    async (friend: StarkPublicProfile) => {
      const user = auth.currentUser;
      if (!user || !starkId) {
        throw new Error('يرجى تسجيل الدخول وانتظار تجهيز STARK ID الخاص بك.');
      }
      const name = user.displayName || user.email?.split('@')[0] || 'لاعب STARK';
      const playerLevel = getLevelInfo(latestStateRef.current.totalPointsEarned).level;
      await sendFriendRequest({
        senderUid: user.uid,
        senderStarkId: starkId,
        senderName: name,
        senderLevel: playerLevel,
        recipient: friend,
      });
    },
    [starkId]
  );

  const handleRespondFriendRequest = useCallback(
    async (requestId: string, status: 'accepted' | 'rejected') => {
      await respondToFriendRequest(requestId, status);
    },
    []
  );

  const handleRemoveFriend = useCallback(async (requestId: string) => {
    await removeFriendOrRequest(requestId);
  }, []);

  const handleSendCashToFriend = useCallback(
    async (friend: StarkPublicProfile, amount: number) => {
      const user = auth.currentUser;
      if (!user || !starkId) {
        throw new Error('يرجى تسجيل الدخول وانتظار تجهيز STARK ID الخاص بك.');
      }
      if (saveTimerRef.current || maxSaveTimerRef.current || !hasCloudDocRef.current) {
        await flushCloudSave(user, latestStateRef.current);
      }
      const name = user.displayName || user.email?.split('@')[0] || 'لاعب STARK';
      const res = await sendTransferToFriend({
        senderUid: user.uid,
        senderStarkId: starkId,
        senderName: name,
        recipientStarkId: friend.starkId,
        type: 'cash',
        cashAmount: amount,
        isAdminSender: isAdminUser(user),
      });

      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => {
        const nextState: PlayerStats = {
          ...prev,
          cash: res.nextSenderCash,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
        } catch {
          // Ignore storage errors
        }
        return nextState;
      });
    },
    [starkId, flushCloudSave]
  );

  const handleSendPetToFriend = useCallback(
    async (friend: StarkPublicProfile, petInstanceId: string) => {
      const user = auth.currentUser;
      if (!user || !starkId) {
        throw new Error('يرجى تسجيل الدخول وانتظار تجهيز STARK ID الخاص بك.');
      }
      if (saveTimerRef.current || maxSaveTimerRef.current || !hasCloudDocRef.current) {
        await flushCloudSave(user, latestStateRef.current);
      }
      const name = user.displayName || user.email?.split('@')[0] || 'لاعب STARK';
      const res = await sendTransferToFriend({
        senderUid: user.uid,
        senderStarkId: starkId,
        senderName: name,
        recipientStarkId: friend.starkId,
        type: 'pet',
        petInstanceId,
        isAdminSender: isAdminUser(user),
      });

      locallyRemovedPetIdsRef.current.add(petInstanceId);
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => {
        const nextState: PlayerStats = {
          ...prev,
          pets: res.nextSenderPets,
          equippedPetIds: prev.equippedPetIds.filter((id) => id !== petInstanceId),
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
        } catch {
          // Ignore storage errors
        }
        return nextState;
      });
    },
    [starkId, flushCloudSave]
  );

  const handleHideTransfer = useCallback(async (transferId: string, direction: 'in' | 'out') => {
    await hideTransferFromHistory(transferId, direction);
  }, []);

  const handleClearClaimedHistory = useCallback(async () => {
    const items = [
      ...incomingTransfers.map((t) => ({ id: t.id, direction: 'in' as const, status: t.status })),
      ...sentTransfers.map((t) => ({ id: t.id, direction: 'out' as const, status: t.status })),
    ];
    await clearClaimedTransfersFromHistory(items);
  }, [incomingTransfers, sentTransfers]);

  const pendingGiftsCount = React.useMemo(() => {
    const pendingInTransfers = incomingTransfers.filter((t) => t.status === 'pending').length;
    const pendingInRequests = incomingFriendRequests.filter((r) => r.status === 'pending').length;
    return pendingInTransfers + pendingInRequests;
  }, [incomingTransfers, incomingFriendRequests]);

  // Auto-save game state to localStorage immediately
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    } catch {
      // Ignore storage errors
    }

    // Debounced quota-friendly cloud save (>= 2.5s) for all signed-in accounts (chat mute never locks gameplay)
    if (isAdminRoute) return;
    if (!authReady || !currentUser || !cloudHydrated) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    lastLocalChangeAtRef.current = Date.now();

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushCloudSave(currentUser, latestStateRef.current);
    }, 2500);

    // Guarantee periodic cloud sync every 8s while auto-tap runs continuously
    if (!maxSaveTimerRef.current) {
      maxSaveTimerRef.current = window.setTimeout(() => {
        void flushCloudSave(currentUser, latestStateRef.current);
      }, 8000);
    }
  }, [gameState, authReady, currentUser, cloudHydrated, flushCloudSave, isAdminRoute]);

  // Flush cloud save when app goes to background
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && (saveTimerRef.current || maxSaveTimerRef.current) && auth.currentUser) {
        void flushCloudSave(auth.currentUser, latestStateRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [flushCloudSave]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (maxSaveTimerRef.current) window.clearTimeout(maxSaveTimerRef.current);
    };
  }, []);

  // Reload Lucky Wheel cooldown & temporary boost when account changes
  useEffect(() => {
    setWheelState(loadWheelState(currentUser?.uid));
    setWheelNowMs(Date.now());
  }, [currentUser?.uid]);

  const isUnlimitedWheelOwner = isAdminUser(currentUser);
  const wheelCooldownRemainingMs = isUnlimitedWheelOwner
    ? 0
    : Math.max(0, WHEEL_COOLDOWN_MS - (wheelNowMs - wheelState.lastSpinAt));
  const wheelBoostRemainingMs = Math.max(0, wheelState.boostExpiresAt - wheelNowMs);
  const activeWheelBoostMultiplier =
    wheelBoostRemainingMs > 0 && wheelState.boostMultiplier > 1
      ? wheelState.boostMultiplier
      : 1;

  // Tick wheel timers once per second only when cooldown, boost, or modal is active
  useEffect(() => {
    if (
      !isWheelOpen &&
      wheelCooldownRemainingMs <= 0 &&
      wheelBoostRemainingMs <= 0
    ) {
      return;
    }
    const id = window.setInterval(() => setWheelNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isWheelOpen, wheelCooldownRemainingMs, wheelBoostRemainingMs]);

  // Compute total multiplier from equipped pets (golden pets = ×3 power) + active Wheel Boost
  const totalTapMultiplier = React.useMemo(() => {
    const petMultiplier = gameState.equippedPetIds.reduce((sum, id) => {
      const inst = gameState.pets.find(p => p.instanceId === id);
      const def = inst ? PET_DEFINITIONS.find(p => p.id === inst.petId) : null;
      if (!def) return sum;
      const mult = def.tapMultiplier - 1;
      return sum + (inst?.isGolden ? mult * 3 : mult);
    }, 1);
    return Math.round(petMultiplier * activeWheelBoostMultiplier * 100) / 100;
  }, [gameState.equippedPetIds, gameState.pets, activeWheelBoostMultiplier]);

  const handleWheelSpinStart = useCallback(() => {
    if (isAdminUser(auth.currentUser)) {
      return;
    }
    const now = Date.now();
    setWheelState((prev) => {
      const nextWheel: WheelLocalState = {
        ...prev,
        lastSpinAt: now,
      };
      saveWheelState(auth.currentUser?.uid, nextWheel);
      return nextWheel;
    });
    setWheelNowMs(now);
  }, []);

  const handleWheelReward = useCallback(
    (slice: WheelSlice) => {
      const now = Date.now();
      const isUnlimitedOwner = isAdminUser(auth.currentUser);
      const nextWheel: WheelLocalState = {
        lastSpinAt: isUnlimitedOwner ? 0 : now,
        boostMultiplier:
          slice.type === 'boost'
            ? Math.max(
                wheelState.boostExpiresAt > now ? wheelState.boostMultiplier : 1,
                slice.amount
              )
            : wheelState.boostExpiresAt > now
            ? wheelState.boostMultiplier
            : 1,
        boostExpiresAt:
          slice.type === 'boost'
            ? now + (slice.durationSec ?? 45) * 1000
            : wheelState.boostExpiresAt,
      };
      setWheelState(nextWheel);
      setWheelNowMs(now);
      saveWheelState(auth.currentUser?.uid, nextWheel);

      if (slice.type === 'points' || slice.type === 'cash') {
        setGameState((prev) => {
          const nextState: PlayerStats = {
            ...prev,
            points:
              slice.type === 'points'
                ? Math.round((prev.points + slice.amount) * 10) / 10
                : prev.points,
            totalPointsEarned:
              slice.type === 'points'
                ? Math.round((prev.totalPointsEarned + slice.amount) * 10) / 10
                : prev.totalPointsEarned,
            cash:
              slice.type === 'cash'
                ? Math.round((prev.cash + slice.amount) * 100) / 100
                : prev.cash,
          };
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
          } catch {
            // Ignore storage errors
          }
          if (auth.currentUser) {
            void flushCloudSave(auth.currentUser, nextState);
          }
          return nextState;
        });
      }
    },
    [wheelState.boostExpiresAt, wheelState.boostMultiplier, flushCloudSave]
  );

  // Player Level & Egg Evolution based on total points earned (never drops when spending)
  const levelInfo = React.useMemo(() => {
    return getLevelInfo(gameState.totalPointsEarned);
  }, [gameState.totalPointsEarned]);

  // Live Auto-Tap & Infinity Tab One subscription expiry check (ticks only when user has a timed subscription)
  useEffect(() => {
    const hasTimedAutoTap = Boolean(gameState.autoTapEnabled && gameState.autoTapExpiresAt);
    const hasTimedInfinity = Boolean(
      gameState.infinityTabOneEnabled && gameState.infinityTabOneExpiresAt
    );
    if (!hasTimedAutoTap && !hasTimedInfinity) return;
    setSubNowMs(Date.now());
    const id = window.setInterval(() => setSubNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [
    gameState.autoTapEnabled,
    gameState.autoTapExpiresAt,
    gameState.infinityTabOneEnabled,
    gameState.infinityTabOneExpiresAt,
  ]);

  const autoTapSubInfo = React.useMemo(
    () => getAutoTapSubscriptionInfo(gameState.autoTapEnabled, gameState.autoTapExpiresAt, subNowMs),
    [gameState.autoTapEnabled, gameState.autoTapExpiresAt, subNowMs]
  );

  const infinityTabOneInfo = React.useMemo(
    () =>
      getInfinityTabOneStatus(
        gameState.infinityTabOneEnabled,
        gameState.infinityTabOneExpiresAt,
        subNowMs
      ),
    [gameState.infinityTabOneEnabled, gameState.infinityTabOneExpiresAt, subNowMs]
  );

  const effectiveAutoTapActive = autoTapSubInfo.isActive || infinityTabOneInfo.isActive;

  const BASE_TAP_POWER = 2;

  // Gifted / Infinity Tab One Auto-Tapper (balanced 5 clicks/sec via delta-time accumulator on 200ms UI ticks)
  useEffect(() => {
    if (isAdminRoute || (siteConfig.isClosed && !devBypassMaintenance)) return;
    if (!effectiveAutoTapActive || !autoTapRunning) return;

    let lastTickAt = performance.now();
    let fractionalClicks = 0;

    const id = window.setInterval(() => {
      const now = performance.now();
      const elapsedSec = Math.max(0, Math.min((now - lastTickAt) / 1000, 1));
      lastTickAt = now;

      const rawClicks = elapsedSec * AUTO_TAP_CLICKS_PER_SECOND + fractionalClicks;
      const wholeClicks = Math.floor(rawClicks);
      fractionalClicks = rawClicks - wholeClicks;

      if (wholeClicks <= 0) return;

      const perTapGain = Math.round(BASE_TAP_POWER * totalTapMultiplier * 10) / 10;
      const gain = Math.round(perTapGain * wholeClicks * 10) / 10;

      setGameState((prev) => ({
        ...prev,
        points: Math.round((prev.points + gain) * 10) / 10,
        totalPointsEarned: Math.round((prev.totalPointsEarned + gain) * 10) / 10,
        quests: prev.quests.map((q) =>
          q.id === 'quest_1' && !q.completed
            ? { ...q, currentCount: q.currentCount + wholeClicks }
            : q
        ),
        stats: {
          ...prev.stats,
          totalClicks: prev.stats.totalClicks + wholeClicks,
        },
      }));
    }, 200);

    return () => window.clearInterval(id);
  }, [effectiveAutoTapActive, autoTapRunning, totalTapMultiplier, isAdminRoute, siteConfig.isClosed, devBypassMaintenance]);

  // Handle Manual Button Tap (locked while Auto-Tap is actively running)
  const handleTap = (coords: { x: number; y: number }) => {
    if (effectiveAutoTapActive && autoTapRunning) return;
    const now = Date.now();
    if (now - lastManualTapAtRef.current < 125) return;
    lastManualTapAtRef.current = now;
    soundManager.playTap(gameState.settings.soundEnabled, gameState.settings.hapticEnabled);

    comboCountRef.current += 1;
    const nextComboCount = comboCountRef.current;
    let nextMultiplier = 1.05;
    if (nextComboCount >= 15) {
      nextMultiplier = 1.25;
    } else if (nextComboCount >= 8) {
      nextMultiplier = 1.15;
    }
    setComboMultiplier(nextMultiplier);

    if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
    comboTimerRef.current = window.setTimeout(() => {
      comboCountRef.current = 0;
      setComboMultiplier(1.0);
    }, 5000);

    const baseTap = BASE_TAP_POWER;
    const finalGain = Math.round(baseTap * totalTapMultiplier * nextMultiplier * 10) / 10;

    setGameState(prev => {
      const updatedQuests = prev.quests.map(q => {
        if (q.id === 'quest_1' && !q.completed) {
          return { ...q, currentCount: q.currentCount + 1 };
        }
        return q;
      });

      return {
        ...prev,
        points: prev.points + finalGain,
        totalPointsEarned: prev.totalPointsEarned + finalGain,
        quests: updatedQuests,
        stats: {
          ...prev.stats,
          totalClicks: prev.stats.totalClicks + 1,
        },
      };
    });

    // Realistic random hero cameo in small corner pocket (independent of floating numbers toggle)
    if (!gameState.settings.highPerformanceMode) {
      heroTapCountRef.current += 1;
      const isFirstTap = heroTapCountRef.current === 1;
      const sinceLastSpawn = now - lastHeroSpawnAtRef.current;
      const shouldSpawn = isFirstTap || sinceLastSpawn >= 700;
      if (shouldSpawn) {
        const cameo = createHeroCameo(lastHeroTypeRef.current);
        lastHeroTypeRef.current = cameo.type;
        lastHeroSpawnAtRef.current = now;
        setHeroCameos((prev) => [...prev.slice(-1), cameo]);
        window.setTimeout(() => {
          setHeroCameos((prev) => prev.filter((c) => c.id !== cameo.id));
        }, cameo.durationMs + 120);
      }
    }

    if (!gameState.settings.floatingNumbersEnabled) return;

    const newId = Math.random().toString(36).substring(2, 9);
    const jitterX = (Math.random() - 0.5) * 32;
    const newItem: FloatingTextItem = {
      id: newId,
      text: `+${finalGain}`,
      x: coords.x + jitterX,
      y: coords.y,
      color: nextMultiplier > 1.05 ? '#F59E0B' : '#0284C7',
    };

    setFloatingTexts(prev => [...prev.slice(-10), newItem]);
    window.setTimeout(() => {
      setFloatingTexts(prev => prev.filter(item => item.id !== newId));
    }, 750);
  };

  const handleTapRef = useRef(handleTap);
  handleTapRef.current = handleTap;

  // Exchange Points to Cash (100 points = $1, safe integer math)
  const handleExchange = (pointsToExchange: number) => {
    const cleanPts = Math.floor(pointsToExchange / 100) * 100;
    if (cleanPts < 100) return;

    setGameState(prev => {
      const available = Math.floor(prev.points);
      if (available < cleanPts) return prev;
      const cashYield = Math.floor(cleanPts / 100);
      return {
        ...prev,
        points: Math.round((prev.points - cleanPts) * 10) / 10,
        cash: Math.round((prev.cash + cashYield) * 100) / 100,
        stats: {
          ...prev.stats,
          totalExchanged: prev.stats.totalExchanged + 1,
          pointsSpent: (prev.stats.pointsSpent ?? 0) + cleanPts,
        },
      };
    });
  };

  // Free Unlimited Store Pet Claim (STRICTLY restricted to verified jafarmhmd04@gmail.com)
  const handlePurchaseStorePet = (petDef: PetDefinition, _priceIqd: number, instanceId: string): boolean => {
    const activeUser = auth.currentUser;
    if (!isAdminUser(activeUser)) {
      return false;
    }

    const newInstance: PetInstance = {
      instanceId,
      petId: petDef.id,
      obtainedAt: Date.now(),
    };

    setGameState((prev) => {
      if (prev.pets.length >= 200) return prev;
      const updatedPets = [...prev.pets, newInstance];
      const nextState: PlayerStats = {
        ...prev,
        pets: updatedPets,
        stats: {
          ...prev.stats,
          eggsHatched: prev.stats.eggsHatched + 1,
        },
      };

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore storage errors
      }
      if (activeUser) {
        void flushCloudSave(activeUser, nextState);
      }

      return nextState;
    });

    return true;
  };

  // Owner-only instant store Points/Cash claim (STRICTLY restricted to verified jafarmhmd04@gmail.com)
  const handleGrantStoreCurrency = useCallback(
    (type: 'points' | 'cash', amount: number): boolean => {
      const activeUser = auth.currentUser;
      if (!isAdminUser(activeUser) || !Number.isFinite(amount) || amount <= 0) {
        return false;
      }

      setGameState((prev) => {
        const nextState: PlayerStats =
          type === 'points'
            ? {
                ...prev,
                points: Math.min(1_000_000_000_000, prev.points + amount),
                totalPointsEarned: Math.min(1_000_000_000_000, prev.totalPointsEarned + amount),
              }
            : {
                ...prev,
                cash: Math.min(1_000_000_000, Math.round((prev.cash + amount) * 100) / 100),
              };

        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
        } catch {
          // Ignore storage errors
        }
        if (activeUser) {
          void flushCloudSave(activeUser, nextState);
        }
        return nextState;
      });
      return true;
    },
    [flushCloudSave]
  );

  // Subscribe self to Infinity Tab One (Auto-Tap + $1,000 bonus)
  const handleSubscribeInfinityTabOne = useCallback(
    async (
      duration: SubscriptionDurationKey
    ): Promise<{ bonusCash: number; nextExpiresAt: number | null }> => {
      const activeUser = auth.currentUser;
      if (!activeUser) {
        throw new Error('يرجى تسجيل الدخول بـ STARK ID أولاً للاشتراك.');
      }
      if (saveTimerRef.current || maxSaveTimerRef.current || !hasCloudDocRef.current) {
        await flushCloudSave(activeUser, latestStateRef.current);
      }

      const res = await subscribeSelfToInfinityTabOne({
        uid: activeUser.uid,
        duration,
        isAdmin: isAdminUser(activeUser),
      });

      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => {
        const nextState: PlayerStats = {
          ...prev,
          cash: res.nextCash,
          autoTapEnabled: true,
          autoTapExpiresAt: res.nextExpiresAt,
          infinityTabOneEnabled: true,
          infinityTabOneExpiresAt: res.nextExpiresAt,
          stats: {
            ...prev.stats,
            cashSpent: Math.round(((prev.stats.cashSpent ?? 0) + res.pricePaid) * 100) / 100,
          },
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
        } catch {
          // Ignore storage errors
        }
        return nextState;
      });
      soundManager.playExchange(latestStateRef.current.settings.soundEnabled);
      return {
        bonusCash: res.bonusCash,
        nextExpiresAt: res.nextExpiresAt,
      };
    },
    [flushCloudSave]
  );

  const handlePurchaseEgg = (tier: EggTier, hatchedPet: PetDefinition, instanceId: string) => {
    const newInstance: PetInstance = {
      instanceId,
      petId: hatchedPet.id,
      obtainedAt: Date.now(),
    };

    setGameState((prev) => {
      if (prev.cash < tier.priceCash) return prev;
      const updatedPets = [...prev.pets, newInstance];
      const updatedQuests = prev.quests.map((q) => {
        if (q.id === 'quest_2' && !q.completed) {
          return { ...q, currentCount: q.currentCount + 1 };
        }
        return q;
      });

      const nextState: PlayerStats = {
        ...prev,
        cash: Math.round((prev.cash - tier.priceCash) * 100) / 100,
        pets: updatedPets,
        quests: updatedQuests,
        stats: {
          ...prev.stats,
          eggsHatched: prev.stats.eggsHatched + 1,
          cashSpent: Math.round(((prev.stats.cashSpent ?? 0) + tier.priceCash) * 100) / 100,
        },
      };

      // Immediately flush egg purchase to localStorage + cloud so closing/reloading cannot undo it
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore storage errors
      }
      if (auth.currentUser) {
        void flushCloudSave(auth.currentUser, nextState);
      }

      return nextState;
    });
  };

  // Equip an already-owned pet instance (used from reveal modal)
  const handleEquipPetInstance = (instanceId: string) => {
    setGameState((prev) => {
      if (!prev.pets.some((p) => p.instanceId === instanceId)) return prev;
      if (prev.equippedPetIds.includes(instanceId)) return prev;
      const maxSlots = getUnlockedPetSlots(getLevelInfo(prev.totalPointsEarned).level);
      const newEquipped = [...prev.equippedPetIds].slice(0, maxSlots);
      if (maxSlots <= 0) return prev;
      if (newEquipped.length >= maxSlots) {
        newEquipped.shift();
      }
      newEquipped.push(instanceId);
      return {
        ...prev,
        equippedPetIds: newEquipped,
      };
    });
  };

  // Toggle Equip Pet (enforces up to 4 level-gated slots)
  const handleToggleEquip = (instanceId: string) => {
    setGameState(prev => {
      const isEquipped = prev.equippedPetIds.includes(instanceId);
      const maxSlots = getUnlockedPetSlots(getLevelInfo(prev.totalPointsEarned).level);
      let newEquipped = [...prev.equippedPetIds];

      if (isEquipped) {
        newEquipped = newEquipped.filter(id => id !== instanceId);
      } else {
        if (maxSlots <= 0) return prev;
        newEquipped = newEquipped.slice(0, maxSlots);
        if (newEquipped.length >= maxSlots) {
          newEquipped.shift();
        }
        newEquipped.push(instanceId);
      }

      return {
        ...prev,
        equippedPetIds: newEquipped,
      };
    });
  };

  // Pet Fusion Lab (Strictly 3 identical unequipped Pets -> next tier Pet; blocks mixing & Steve)
  const handleFusePets = (instanceIds: string[]): FuseResult => {
    const uniqueIds = Array.from(new Set(instanceIds));
    if (uniqueIds.length !== 3) {
      return { ok: false, error: 'اختر 3 بتات من نفس النوع لإتمام الدمج.' };
    }

    const currentSnapshot = latestStateRef.current;
    const matchedInstances = uniqueIds
      .map((id) => currentSnapshot.pets.find((p) => p.instanceId === id))
      .filter(
        (p): p is PetInstance =>
          Boolean(p) && !currentSnapshot.equippedPetIds.includes(p!.instanceId)
      );

    if (matchedInstances.length !== 3) {
      return { ok: false, error: 'تأكد من أن الـ 3 بتات غير مجهزة وموجودة في الحقيبة.' };
    }

    const validation = validateFusionSelection(matchedInstances);
    if (!validation.ok) {
      return { ok: false, error: validation.reason };
    }

    const rewardDef = validation.nextPet;
    uniqueIds.forEach((id) => locallyRemovedPetIdsRef.current.add(id));

    const newFusedInstance: PetInstance = {
      instanceId:
        'fused_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      petId: rewardDef.id,
      isGolden: false,
      obtainedAt: Date.now(),
    };

    setGameState((prev) => {
      const remainingPets = prev.pets.filter((p) => !uniqueIds.includes(p.instanceId));
      const updatedPets = [...remainingPets, newFusedInstance];

      const updatedQuests = prev.quests.map((q) => {
        if (q.id === 'quest_3' && !q.completed) {
          return { ...q, currentCount: q.currentCount + 1 };
        }
        return q;
      });

      const nextState: PlayerStats = {
        ...prev,
        pets: updatedPets,
        quests: updatedQuests,
        stats: {
          ...prev.stats,
          petsFused: prev.stats.petsFused + 1,
        },
      };

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore storage errors
      }
      if (auth.currentUser) {
        void flushCloudSave(auth.currentUser, nextState);
      }

      return nextState;
    });

    return { ok: true, pet: rewardDef };
  };

  // Claim Quest Reward
  const handleClaimQuest = (questId: string) => {
    setGameState(prev => {
      const quest = prev.quests.find(q => q.id === questId);
      if (!quest || quest.completed) return prev;

      let newPoints = prev.points;
      let newCash = prev.cash;

      if (quest.rewardType === 'points') {
        newPoints += quest.rewardAmount;
      } else {
        newCash += quest.rewardAmount;
      }

      const updatedQuests = prev.quests.map(q => q.id === questId ? { ...q, completed: true } : q);

      return {
        ...prev,
        points: newPoints,
        totalPointsEarned: prev.totalPointsEarned + (quest.rewardType === 'points' ? quest.rewardAmount : 0),
        cash: newCash,
        quests: updatedQuests,
      };
    });
  };

  // Manual Save (local + cloud if signed in & verified)
  const handleManualSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    } catch {
      // Ignore storage errors
    }
    if (currentUser) {
      void flushCloudSave(currentUser, gameState);
    }
  };

  // Safe Game Restart / Update (saves EVERYTHING locally & in cloud, clears stale static caches if any, reloads page WITHOUT resetting any progress)
  const handleRefreshGame = useCallback(async () => {
    const snapshot = latestStateRef.current;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage errors
    }

    if (auth.currentUser && !snapshot.banned) {
      try {
        await Promise.race([
          flushCloudSave(auth.currentUser, snapshot),
          new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
        ]);
      } catch {
        // Proceed to reload safely even if offline
      }
    }

    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch {
      // Ignore cache API errors
    }

    window.location.reload();
  }, [flushCloudSave]);

  // Refresh user profile / emailVerified flag (and ensure cloud doc & 6-digit STARK ID stay synced)
  const handleRefreshVerified = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setCurrentUser(refreshed);
    await flushCloudSave(refreshed, latestStateRef.current);
    await syncMyStarkId(refreshed);
    setJustCreatedStarkAccount(true);
  };

  // Import Save
  const handleImportSave = (code: string): boolean => {
    try {
      const decoded = JSON.parse(atob(code));
      if (decoded && typeof decoded.points === 'number') {
        setGameState(normalizeState(decoded));
        return true;
      }
    } catch {
      // Invalid save code
    }
    return false;
  };

  // Reset Progress
  const handleResetProgress = () => {
    setGameState(DEFAULT_STATE);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
    } catch {
      // Ignore storage errors
    }
  };

  // Standalone Private Admin Portal Route (/admin, ?admin=1, or #admin)
  if (isAdminRoute) {
    return (
      <AdminPortalPage
        user={currentUser}
        authReady={authReady}
        onOpenGame={() => {
          window.history.pushState({}, '', '/');
          setIsAdminRoute(false);
          if (currentUser) {
            void hydrateUserFromCloud(currentUser);
          }
        }}
      />
    );
  }

  // Site Closed / Maintenance Mode Screen (Support stays always open!)
  if (siteConfig.isClosed && !devBypassMaintenance) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="w-full max-w-[380px] bg-slate-900 border border-amber-400/40 rounded-3xl p-6 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-400 flex items-center justify-center mx-auto">
            <Wrench className="w-8 h-8" />
          </div>
          <div>
            <span className="text-[11px] font-black tracking-wider text-amber-400">
              Infinite Tap • STARK
            </span>
            <h1 className="text-xl font-black text-white mt-1">الموقع مغلق مؤقتاً</h1>
            <p className="text-xs text-slate-300 font-semibold mt-2 leading-relaxed">
              {siteConfig.maintenanceMessage}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => setIsMaintenanceSupportOpen(true)}
              className="w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition shadow-lg shadow-emerald-500/20"
            >
              <Headphones className="w-4 h-4" />
              <span>تواصل مع الدعم الفني</span>
            </button>

            {isAdminUser(currentUser) && (
              <button
                type="button"
                onClick={() => setDevBypassMaintenance(true)}
                className="w-full py-2.5 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>دخول للتجربة (المطور)</span>
              </button>
            )}
          </div>
        </div>

        <MagicAiSupportModal
          isOpen={isMaintenanceSupportOpen}
          onClose={() => setIsMaintenanceSupportOpen(false)}
          userUid={currentUser?.uid || null}
          userEmail={currentUser?.email || null}
          userName={currentUser?.displayName || currentUser?.email?.split('@')[0] || 'لاعب STARK'}
          privateStarkId={privateStarkId}
          gameStarkId={starkId}
          isSignedIn={Boolean(currentUser)}
          syncStatus={syncStatus}
          lastSavedText={lastSavedText}
          autoTapRunning={autoTapRunning}
          gameState={gameState}
          levelInfo={levelInfo}
          soundEnabled={gameState.settings.soundEnabled}
          isMaintenanceMode
          onOpenAccount={() => setIsAccountOpen(true)}
        />

        <AccountModal
          isOpen={isAccountOpen}
          onClose={() => {
            setIsAccountOpen(false);
            setJustCreatedStarkAccount(false);
          }}
          user={currentUser}
          starkId={starkId}
          starkIdLoading={starkIdLoading}
          privateStarkId={privateStarkId}
          privateStarkIdLoading={privateStarkIdLoading}
          justCreatedStarkAccount={justCreatedStarkAccount}
          syncStatus={syncStatus}
          lastSavedText={lastSavedText}
          soundEnabled={gameState.settings.soundEnabled}
          onManualCloudSave={async () => {
            await flushCloudSave(currentUser, latestStateRef.current);
            if (currentUser && (!starkId || !privateStarkId)) {
              await syncMyStarkId(currentUser);
            }
          }}
          onUserVerifiedRefresh={handleRefreshVerified}
          allowGuestClose
        />
      </div>
    );
  }

  // Strictly exclude Smart TVs & Game Consoles
  if (unsupportedDevice.blocked) {
    return <UnsupportedDeviceScreen check={unsupportedDevice} />;
  }

  return (
    <div
      className={`h-[100dvh] text-slate-900 font-sans antialiased flex flex-col items-center overflow-hidden selection:bg-slate-900 selection:text-white ${
        christmasActive
          ? 'bg-gradient-to-b from-slate-950 via-rose-950 to-emerald-950'
          : 'bg-gradient-to-b from-slate-200 via-slate-100 to-slate-200'
      } ${gameState.settings.highPerformanceMode ? 'reduce-motion' : ''}`}
    >
      {christmasActive && !gameState.settings.highPerformanceMode && <SnowfallOverlay />}

      <div
        className={`relative w-full ${activeEditionSpec.maxWidthClass} h-[100dvh] flex ${
          useDesktopSidebar ? 'flex-row' : 'flex-col'
        } sm:shadow-[0_24px_60px_-15px_rgba(15,23,42,0.18)] overflow-hidden transition-[max-width] duration-200 ${
          christmasActive
            ? 'bg-gradient-to-b from-rose-50/90 via-white to-emerald-50/90 sm:border-x sm:border-rose-200/70'
            : 'bg-[#F4F6F9] sm:border-x sm:border-slate-200/90'
        }`}
      >
        {useDesktopSidebar && (
          <SidebarNav
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            pendingGiftsCount={pendingGiftsCount}
            christmasActive={christmasActive}
            editionId={activeDeviceEdition}
          />
        )}

        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Top Header */}
        <Header
          points={gameState.points}
          cash={gameState.cash}
          level={levelInfo.level}
          isSignedIn={Boolean(currentUser)}
          wheelCooldownRemainingMs={wheelCooldownRemainingMs}
          wheelBoostMultiplier={activeWheelBoostMultiplier}
          christmasActive={christmasActive}
          maxWidthClass={activeEditionSpec.headerMaxWidthClass}
          onOpenWheel={() => setIsWheelOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onNavigateToExchange={() => setActiveTab('exchange')}
        />

        {transferBanner && (
          <div
            dir="rtl"
            className="mx-3 mt-2 px-3.5 py-2 rounded-2xl bg-emerald-600 text-white border border-emerald-400 shadow-lg flex items-center justify-between gap-2 text-xs font-black shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Gift className="w-4 h-4 shrink-0" />
              <span className="truncate">{transferBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setTransferBanner(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 rounded-lg hover:bg-white/20 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Tab Content (Real Scroll Container) */}
        <main className="flex-1 min-h-0 w-full px-3 sm:px-4 lg:px-6 py-2.5 sm:py-3 flex flex-col mobile-scroll">
        <div className="w-full max-w-[960px] mx-auto flex-1 flex flex-col min-h-full">

        {activeTab === 'home' && (
          <HomeTab
            totalTapPower={totalTapMultiplier}
            baseTapPower={BASE_TAP_POWER}
            equippedPets={gameState.pets.filter(p => gameState.equippedPetIds.includes(p.instanceId))}
            comboMultiplier={comboMultiplier}
            levelInfo={levelInfo}
            autoTapEnabled={effectiveAutoTapActive}
            autoTapRunning={autoTapRunning}
            autoTapRemainingLabel={
              infinityTabOneInfo.status === 'active_timed'
                ? infinityTabOneInfo.formattedShort
                : autoTapSubInfo.status === 'active_timed'
                  ? autoTapSubInfo.formattedShort
                  : null
            }
            wheelBoostMultiplier={activeWheelBoostMultiplier}
            wheelBoostRemainingMs={wheelBoostRemainingMs}
            christmasActive={christmasActive}
            tapButtonSizeClass={activeEditionSpec.tapButtonSizeClass}
            outerRingSizeClass={activeEditionSpec.outerRingSizeClass}
            innerRingSizeClass={activeEditionSpec.innerRingSizeClass}
            onToggleAutoTap={handleToggleAutoTap}
            onNavigateToExchange={() => setActiveTab('exchange')}
            onNavigateToShop={() => setActiveTab('shop')}
            onTap={handleTap}
            floatingTexts={floatingTexts}
            heroCameos={heroCameos}
            disableHeroCameos={
              gameState.settings.highPerformanceMode ||
              isSettingsOpen ||
              isAccountOpen ||
              isWheelOpen ||
              showVersionWelcome
            }
          />
        )}

        {activeTab === 'exchange' && (
          <ExchangeTab
            points={gameState.points}
            cash={gameState.cash}
            totalExchanged={gameState.stats.totalExchanged}
            soundEnabled={gameState.settings.soundEnabled}
            onExchange={handleExchange}
            onBackToHome={() => setActiveTab('home')}
            onGoToShop={() => setActiveTab('shop')}
          />
        )}

        {activeTab === 'shop' && (
          <ExchangeShopTab
            cash={gameState.cash}
            levelInfo={levelInfo}
            soundEnabled={gameState.settings.soundEnabled}
            hapticEnabled={gameState.settings.hapticEnabled}
            onPurchaseEgg={handlePurchaseEgg}
            onEquipPetInstance={handleEquipPetInstance}
            onBackToHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'pets' && (
          <PetsFusionTab
            pets={gameState.pets}
            equippedPetIds={gameState.equippedPetIds}
            levelInfo={levelInfo}
            soundEnabled={gameState.settings.soundEnabled}
            onToggleEquip={handleToggleEquip}
            onFusePets={handleFusePets}
            onBackToHome={() => setActiveTab('home')}
          />
        )}



        {activeTab === 'friends' && (
          <FriendsTransfersTab
            isSignedIn={Boolean(currentUser)}
            myUid={currentUser?.uid || null}
            myStarkId={starkId}
            cash={gameState.cash}
            pets={gameState.pets}
            equippedPetIds={gameState.equippedPetIds}
            incomingFriendRequests={incomingFriendRequests}
            sentFriendRequests={sentFriendRequests}
            incomingTransfers={incomingTransfers}
            sentTransfers={sentTransfers}
            soundEnabled={gameState.settings.soundEnabled}
            onBackToHome={() => setActiveTab('home')}
            onOpenAccount={() => setIsAccountOpen(true)}
            onSendFriendRequest={handleSendFriendRequest}
            onRespondFriendRequest={handleRespondFriendRequest}
            onRemoveFriend={handleRemoveFriend}
            onSendCash={handleSendCashToFriend}
            onSendPet={handleSendPetToFriend}
            onManualClaimTransfer={handleClaimIncomingTransfer}
            onHideTransfer={handleHideTransfer}
            onClearClaimedHistory={handleClearClaimedHistory}
          />
        )}

        {activeTab === 'rank' && (
          <LeaderboardQuestsTab
            totalPointsEarned={gameState.totalPointsEarned}
            levelInfo={levelInfo}
            quests={gameState.quests}
            soundEnabled={gameState.settings.soundEnabled}
            currentUid={currentUser?.uid || null}
            currentDisplayName={
              currentUser?.displayName || currentUser?.email?.split('@')[0] || null
            }
            currentStarkId={starkId}
            isAdmin={isAdminUser(currentUser)}
            onClaimQuest={handleClaimQuest}
            onBackToHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'store' && (
          <GameStoreTab
            soundEnabled={gameState.settings.soundEnabled}
            points={gameState.points}
            cash={gameState.cash}
            isSignedIn={Boolean(currentUser)}
            starkId={starkId}
            autoTapEnabled={effectiveAutoTapActive}
            autoTapExpiresAt={gameState.autoTapExpiresAt ?? null}
            infinityTabOneEnabled={infinityTabOneInfo.isActive}
            infinityTabOneExpiresAt={gameState.infinityTabOneExpiresAt ?? null}
            isFreeStoreOwner={isAdminUser(currentUser)}
            petsCount={gameState.pets.length}
            onBackToHome={() => setActiveTab('home')}
            onOpenAccount={() => setIsAccountOpen(true)}
            onPurchaseStorePet={handlePurchaseStorePet}
            onGrantStoreCurrency={handleGrantStoreCurrency}
            onSubscribeInfinityTabOne={handleSubscribeInfinityTabOne}
          />
        )}
        </div>
      </main>

      {/* Bottom Navigation (Phone, Foldable, iPad/Tablet, or narrow windows) */}
      {!useDesktopSidebar && (
        <Navbar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          pendingGiftsCount={pendingGiftsCount}
          christmasActive={christmasActive}
        />
      )}
        </div>

      {/* Settings Modal with Changelog & STARK Credit */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        gameState={gameState}
        levelInfo={levelInfo}
        onUpdateSettings={newSets => setGameState(prev => ({ ...prev, settings: newSets }))}
        onManualSave={handleManualSave}
        onImportSave={handleImportSave}
        onResetProgress={handleResetProgress}
        soundEnabled={gameState.settings.soundEnabled}
        isSignedIn={Boolean(currentUser)}
        accountUid={currentUser?.uid || null}
        accountStarkId={starkId}
        accountPrivateStarkId={privateStarkId}
        accountEmail={currentUser?.email || null}
        accountName={currentUser?.displayName || currentUser?.email?.split('@')[0] || null}
        syncStatus={syncStatus}
        lastSavedText={lastSavedText}
        autoTapRunning={autoTapRunning}
        isOwnerAccount={isAdminUser(currentUser)}
        christmasActive={christmasActive}
        activeDeviceEdition={activeDeviceEdition}
        onOpenAccount={() => setIsAccountOpen(true)}
        onGoToStore={() => setActiveTab('store')}
        onRefreshGame={handleRefreshGame}
        savedAccounts={savedAccounts}
        onRemoveSavedAccount={(uid) => setSavedAccounts(removeSavedAccount(uid))}
      />

      {/* STARK Account Login / Sign Up Modal */}
      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => {
          setIsAccountOpen(false);
          setJustCreatedStarkAccount(false);
        }}
        user={currentUser}
        starkId={starkId}
        starkIdLoading={starkIdLoading}
        privateStarkId={privateStarkId}
        privateStarkIdLoading={privateStarkIdLoading}
        justCreatedStarkAccount={justCreatedStarkAccount}
        syncStatus={syncStatus}
        lastSavedText={lastSavedText}
        soundEnabled={gameState.settings.soundEnabled}
        onManualCloudSave={async () => {
          await flushCloudSave(currentUser, latestStateRef.current);
          if (currentUser && (!starkId || !privateStarkId)) {
            await syncMyStarkId(currentUser);
          }
        }}
        onUserVerifiedRefresh={handleRefreshVerified}
        allowGuestClose
      />

      {/* Lucky Wheel Modal (10-minute cooldown, Points / Cash / Tap Power Boost) */}
      <LuckyWheelModal
        isOpen={isWheelOpen}
        onClose={() => setIsWheelOpen(false)}
        cooldownRemainingMs={wheelCooldownRemainingMs}
        activeBoostMultiplier={activeWheelBoostMultiplier}
        boostRemainingMs={wheelBoostRemainingMs}
        soundEnabled={gameState.settings.soundEnabled}
        isUnlimitedSpin={isUnlimitedWheelOwner}
        onSpinStart={handleWheelSpinStart}
        onSpinReward={handleWheelReward}
      />

      {/* Version 2.1 Welcome Splash */}
      <VersionWelcomeModal
        isOpen={
          !isAdminRoute &&
          !unsupportedDevice.blocked &&
          !(siteConfig.isClosed && !devBypassMaintenance) &&
          showVersionWelcome
        }
        onEnterGame={() => {
          try {
            sessionStorage.setItem('infinite_tap_seen_v2_1', '1');
          } catch {
            // Ignore storage errors
          }
          setShowVersionWelcome(false);
        }}
      />
      </div>
    </div>
  );
}
