import React, { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  Crown,
  Wrench,
  Gamepad2,
  Gift,
  X,
  Egg,
  Tag,
  MessageCircle,
} from 'lucide-react';
import { PlayerStats, PetInstance, FloatingTextItem, EggTier, PetDefinition } from './types';
import { PET_DEFINITIONS, INITIAL_QUESTS, VALID_PET_ID_SET, validateFusionSelection } from './data/pets';
import { Header } from './components/Header';
import { Navbar, AppTab } from './components/Navbar';
import { HomeTab } from './components/HomeTab';
import { ExchangeTab } from './components/ExchangeTab';
import { ExchangeShopTab } from './components/ExchangeShopTab';
import { PetsFusionTab, FuseResult } from './components/PetsFusionTab';
import { LeaderboardQuestsTab } from './components/LeaderboardQuestsTab';
import { GameStoreTab, SavedFriendQuickEntry } from './components/GameStoreTab';
import { SettingsModal } from './components/SettingsModal';
import { AccountModal } from './components/AccountModal';
import { AdminPortalPage } from './components/AdminPortalPage';
import { LuckyWheelModal } from './components/LuckyWheelModal';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { SidebarNav } from './components/SidebarNav';
import { UnsupportedDeviceScreen } from './components/UnsupportedDeviceScreen';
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
import { GlobalChatPanel } from './components/GlobalChatPanel';
import { StarkMessagesModal } from './components/StarkMessagesModal';
import { postUnlockedPetShareCard } from './services/starkClanService';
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
  PlayerBanRecord,
  SiteConfigState,
  StarkPublicProfile,
  claimIncomingTransfer,
  clearClaimedTransfersFromHistory,
  createCloudPlayer,
  ensurePlayerStarkId,
  hideTransferFromHistory,
  isAdminUser,
  isValidStarkId,
  loadCloudPlayer,
  removeFriendOrRequest,
  removeLeaderboardEntry,
  respondToFriendRequest,
  sendFriendRequest,
  sendTransferToFriend,
  subscribeIncomingFriendRequests,
  subscribeIncomingTransfers,
  subscribeMyBan,
  subscribeMyCloudPlayer,
  subscribeSelfToInfinityTabOne,
  subscribeSentFriendRequests,
  subscribeSentTransfers,
  subscribeSiteConfig,
  updateCloudPlayer,
} from './utils/cloudSave';
import {
  MarketListingRecord,
  buyMarketListing,
  cancelMarketListing,
  claimSoldListingPayout,
  createMarketListing,
  subscribeMyMarketListings,
} from './utils/petMarket';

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
const FRESH_RESET_KEY = 'infinite_tap_fresh_reset_v4';
const CLOUD_RESET_KEY_PREFIX = 'infinite_tap_cloud_reset_v4_';
const KEEP_PETS_RESET_KEY = 'infinite_tap_keep_pets_reset_v5';
const CLOUD_KEEP_PETS_RESET_PREFIX = 'infinite_tap_cloud_keep_pets_v5_';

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
    // One-time global fresh wipe for the new hard-leveling season
    if (localStorage.getItem(FRESH_RESET_KEY) !== 'done') {
      localStorage.setItem(FRESH_RESET_KEY, 'done');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
      return DEFAULT_STATE;
    }

    const direct = localStorage.getItem(STORAGE_KEY);
    let baseState: PlayerStats = DEFAULT_STATE;
    if (direct) {
      baseState = normalizeState(JSON.parse(direct));
    } else {
      // Migrate previous session save if it exists so progress is preserved
      const legacyEmail = localStorage.getItem(LEGACY_SESSION_KEY);
      if (legacyEmail) {
        const legacySave = localStorage.getItem(`${STORAGE_KEY}_${legacyEmail}`);
        if (legacySave) {
          baseState = normalizeState(JSON.parse(legacySave));
        }
      }
    }

    // One-time v5 reset: zero cash, points, and level while KEEPING ALL Pets!
    if (localStorage.getItem(KEEP_PETS_RESET_KEY) !== 'done') {
      const keepPetsState: PlayerStats = {
        ...baseState,
        points: 0,
        totalPointsEarned: 0,
        cash: 0,
        equippedPetIds: baseState.equippedPetIds.slice(0, 1),
      };
      localStorage.setItem(KEEP_PETS_RESET_KEY, 'done');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keepPetsState));
      return keepPetsState;
    }

    return baseState;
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
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isStarkMessagesOpen, setIsStarkMessagesOpen] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfigState>({
    isClosed: false,
    maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  });
  const [devBypassMaintenance, setDevBypassMaintenance] = useState(false);

  // Firebase Auth & Cloud Sync State
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'unverified'>('idle');
  const [lastSavedText, setLastSavedText] = useState<string | null>(null);
  const [starkId, setStarkId] = useState<string | null>(null);
  const [starkIdLoading, setStarkIdLoading] = useState(false);
  const [justCreatedStarkAccount, setJustCreatedStarkAccount] = useState(false);
  const [incomingTransfers, setIncomingTransfers] = useState<FriendTransferRecord[]>([]);
  const [sentTransfers, setSentTransfers] = useState<FriendTransferRecord[]>([]);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [sentFriendRequests, setSentFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [transferBanner, setTransferBanner] = useState<string | null>(null);
  const [activeBanDoc, setActiveBanDoc] = useState<PlayerBanRecord | null>(null);
  const [localChatMuteLock, setLocalChatMuteLock] = useState<{
    reason: string;
    offendingMessage: string;
  } | null>(null);
  const [localChatWarnings, setLocalChatWarnings] = useState(0);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountEntry[]>(() =>
    loadSavedAccounts()
  );

  const hasCloudDocRef = useRef(false);
  const skipNextCloudSaveRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const maxSaveTimerRef = useRef<number | null>(null);
  const authPromptedRef = useRef(false);
  const locallyRemovedPetIdsRef = useRef<Set<string>>(new Set());
  const claimedTransferIdsRef = useRef<Set<string>>(new Set());
  const locallyCreditedTransferIdsRef = useRef<Set<string>>(new Set());
  const claimingMarketPayoutIdsRef = useRef<Set<string>>(new Set());
  const locallyCreditedMarketIdsRef = useRef<Set<string>>(new Set());
  const lastLocalChangeAtRef = useRef<number>(0);

  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const [comboMultiplier, setComboMultiplier] = useState<number>(1.0);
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

  // Ensure a 6-digit STARK ID is assigned and synced to starkDirectory
  const syncMyStarkId = useCallback(
    async (user: FirebaseUser, existingRawId?: unknown, pointsEarnedOverride?: number) => {
      const cleanExisting = typeof existingRawId === 'string' ? existingRawId.trim() : '';
      if (isValidStarkId(cleanExisting)) {
        setStarkId(cleanExisting);
      }
      setStarkIdLoading(true);
      try {
        const name = user.displayName || user.email?.split('@')[0] || 'لاعب STARK';
        const pts =
          typeof pointsEarnedOverride === 'number'
            ? pointsEarnedOverride
            : latestStateRef.current.totalPointsEarned;
        const playerLevel = getLevelInfo(pts).level;
        const assigned = await ensurePlayerStarkId(user.uid, name, playerLevel);
        setStarkId(assigned);
        return assigned;
      } catch {
        return null;
      } finally {
        setStarkIdLoading(false);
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
        const keepPetsFlag = `${CLOUD_KEEP_PETS_RESET_PREFIX}${user.uid}`;
        let needsKeepPetsReset = false;
        try {
          needsKeepPetsReset = localStorage.getItem(keepPetsFlag) !== 'done';
        } catch {
          needsKeepPetsReset = false;
        }

        if (needsKeepPetsReset) {
          // One-time v5 reset: zero cash, points, and level while KEEPING ALL Pets!
          const keepPetsState: PlayerStats = {
            ...normalized,
            points: 0,
            totalPointsEarned: 0,
            cash: 0,
            equippedPetIds: normalized.equippedPetIds.slice(0, 1),
          };
          skipNextCloudSaveRef.current = true;
          setGameState(keepPetsState);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(keepPetsState));
            localStorage.setItem(CLOUD_RESET_KEY_PREFIX + user.uid, 'done');
            localStorage.setItem(keepPetsFlag, 'done');
          } catch {
            // Ignore storage errors
          }
          await flushCloudSave(user, keepPetsState);
          await syncMyStarkId(user, remoteData.starkId, keepPetsState.totalPointsEarned);
        } else {
          skipNextCloudSaveRef.current = true;
          setGameState(normalized);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
            localStorage.setItem(keepPetsFlag, 'done');
          } catch {
            // Ignore storage errors
          }
          setSyncStatus('saved');
          setLastSavedText(formatTimeShort());
          await syncMyStarkId(user, remoteData.starkId, normalized.totalPointsEarned);
        }
      } else {
        hasCloudDocRef.current = false;
        try {
          localStorage.setItem(`${CLOUD_RESET_KEY_PREFIX}${user.uid}`, 'done');
          localStorage.setItem(`${CLOUD_KEEP_PETS_RESET_PREFIX}${user.uid}`, 'done');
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
        setJustCreatedStarkAccount(false);
        setIncomingTransfers([]);
        setSentTransfers([]);
        setIncomingFriendRequests([]);
        setSentFriendRequests([]);
        setActiveBanDoc(null);
        setLocalChatMuteLock(null);
        setLocalChatWarnings(0);
        claimedTransferIdsRef.current.clear();
        locallyCreditedTransferIdsRef.current.clear();
        claimingMarketPayoutIdsRef.current.clear();
        locallyCreditedMarketIdsRef.current.clear();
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

  // Live subscription to chat-only warning & watch-only mute document (/bans/{uid})
  useEffect(() => {
    if (isAdminRoute || !authReady || !currentUser) return;
    const unsub = subscribeMyBan(currentUser.uid, (ban) => {
      setActiveBanDoc(ban);
      if (!ban || (ban.banned === false && ban.warnings === 0)) {
        setLocalChatMuteLock(null);
        setLocalChatWarnings(0);
        setGameState((prev) => (prev.banned ? { ...prev, banned: false, banReason: '' } : prev));
      } else if (ban.banned === false) {
        setLocalChatMuteLock(null);
        setLocalChatWarnings(ban.warnings);
      }
    });
    return unsub;
  }, [authReady, currentUser, isAdminRoute]);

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

  const showTransferNotification = useCallback((msg: string) => {
    setTransferBanner(msg);
    window.setTimeout(() => {
      setTransferBanner((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const handleClaimIncomingTransfer = useCallback(
    async (transferId: string) => {
      if (!currentUser) return;
      if (saveTimerRef.current || maxSaveTimerRef.current) {
        await flushCloudSave(currentUser, latestStateRef.current);
      }
      const res = await claimIncomingTransfer(currentUser.uid, transferId);
      if (!res || locallyCreditedTransferIdsRef.current.has(res.transfer.id)) return;
      locallyCreditedTransferIdsRef.current.add(res.transfer.id);
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();

      setGameState((prev) => {
        const nextCash =
          res.creditedCash > 0
            ? Math.min(1000000000, Math.round((prev.cash + res.creditedCash) * 100) / 100)
            : prev.cash;
        const nextPets =
          res.creditedPet && !prev.pets.some((p) => p.instanceId === res.creditedPet!.instanceId)
            ? [...prev.pets, res.creditedPet]
            : prev.pets;
        return {
          ...prev,
          cash: nextCash,
          pets: nextPets,
          ...(res.activatedInfinityTabOne
            ? {
                autoTapEnabled: true,
                autoTapExpiresAt: res.infinityExpiresAt ?? null,
                infinityTabOneEnabled: true,
                infinityTabOneExpiresAt: res.infinityExpiresAt ?? null,
              }
            : {}),
        };
      });

      soundManager.playExchange(latestStateRef.current.settings.soundEnabled);
      if (res.transfer.type === 'infinity_tab_one') {
        showTransferNotification(
          `هدية من ${res.transfer.senderName} (#${res.transfer.senderStarkId}): تم تفعيل اشتراك ${INFINITY_TAB_ONE_NAME} (صوت الشات + تكبيس تلقائي + $${INFINITY_TAB_ONE_CASH_BONUS.toLocaleString()})!`
        );
        return;
      }
      const giftLabel =
        res.creditedCash > 0
          ? `$${res.creditedCash.toLocaleString()}`
          : (() => {
              const def = res.creditedPet
                ? PET_DEFINITIONS.find((d) => d.id === res.creditedPet!.petId)
                : null;
              return def?.nameAr || 'Pet';
            })();
      showTransferNotification(
        `هدية من ${res.transfer.senderName} (#${res.transfer.senderStarkId}): تم استلام ${giftLabel}!`
      );
    },
    [currentUser, flushCloudSave, showTransferNotification]
  );

  // Subscribe to real-time friend transfers & friend requests
  useEffect(() => {
    if (isAdminRoute || !authReady || !currentUser || !cloudHydrated) return;
    const unsubIn = subscribeIncomingTransfers(currentUser.uid, (list) => {
      setIncomingTransfers(list);
    });
    const unsubOut = subscribeSentTransfers(currentUser.uid, (list) => {
      setSentTransfers(list);
    });
    const unsubReqIn = subscribeIncomingFriendRequests(currentUser.uid, (list) => {
      setIncomingFriendRequests(list);
    });
    const unsubReqOut = subscribeSentFriendRequests(currentUser.uid, (list) => {
      setSentFriendRequests(list);
    });
    return () => {
      unsubIn();
      unsubOut();
      unsubReqIn();
      unsubReqOut();
    };
  }, [authReady, currentUser, cloudHydrated, isAdminRoute]);

  useEffect(() => {
    if (isAdminRoute || !currentUser || !cloudHydrated) return;
    const pending = incomingTransfers.filter(
      (t) => t.status === 'pending' && !claimedTransferIdsRef.current.has(t.id)
    );
    if (pending.length === 0) return;

    for (const item of pending) {
      claimedTransferIdsRef.current.add(item.id);
      void handleClaimIncomingTransfer(item.id).catch(() => {
        claimedTransferIdsRef.current.delete(item.id);
      });
    }
  }, [incomingTransfers, currentUser, cloudHydrated, isAdminRoute, handleClaimIncomingTransfer]);

  const handleClaimMarketPayout = useCallback(
    async (listingId: string) => {
      if (!currentUser) return;
      if (saveTimerRef.current || maxSaveTimerRef.current) {
        await flushCloudSave(currentUser, latestStateRef.current);
      }
      const res = await claimSoldListingPayout({
        sellerUid: currentUser.uid,
        listingId,
      });
      if (!res) {
        claimingMarketPayoutIdsRef.current.delete(listingId);
        return;
      }
      if (locallyCreditedMarketIdsRef.current.has(listingId)) return;
      locallyCreditedMarketIdsRef.current.add(listingId);
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => ({
        ...prev,
        cash: res.nextCash,
      }));
      soundManager.playExchange(latestStateRef.current.settings.soundEnabled);
      const def = PET_DEFINITIONS.find((d) => d.id === res.petId);
      showTransferNotification(
        `تم بيع ${def?.nameAr || 'Pet'} في سوق البتات واستلام $${res.creditedCash.toLocaleString()} كاش!`
      );
    },
    [currentUser, flushCloudSave, showTransferNotification]
  );

  // Auto-claim cash payouts when another player buys one of our Market listings
  useEffect(() => {
    if (isAdminRoute || !authReady || !currentUser || !cloudHydrated) return;
    return subscribeMyMarketListings(currentUser.uid, (listings) => {
      const pendingPayouts = listings.filter(
        (l) =>
          l.status === 'sold' &&
          !l.payoutClaimed &&
          !claimingMarketPayoutIdsRef.current.has(l.id)
      );
      for (const item of pendingPayouts) {
        claimingMarketPayoutIdsRef.current.add(item.id);
        void handleClaimMarketPayout(item.id).catch(() => {
          claimingMarketPayoutIdsRef.current.delete(item.id);
        });
      }
    });
  }, [authReady, currentUser, cloudHydrated, isAdminRoute, handleClaimMarketPayout]);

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
  const hasVoiceSubscription = isAdminUser(currentUser) || infinityTabOneInfo.isActive;

  const savedFriendsForStore = React.useMemo<SavedFriendQuickEntry[]>(() => {
    if (!currentUser) return [];
    const byUid = new Map<string, SavedFriendQuickEntry>();
    for (const r of incomingFriendRequests) {
      if (r.status === 'accepted' && r.senderUid !== currentUser.uid) {
        byUid.set(r.senderUid, {
          uid: r.senderUid,
          starkId: r.senderStarkId,
          displayName: r.senderName,
          level: r.senderLevel,
        });
      }
    }
    for (const r of sentFriendRequests) {
      if (r.status === 'accepted' && r.recipientUid !== currentUser.uid) {
        byUid.set(r.recipientUid, {
          uid: r.recipientUid,
          starkId: r.recipientStarkId,
          displayName: r.recipientName,
          level: r.recipientLevel,
        });
      }
    }
    return Array.from(byUid.values());
  }, [currentUser, incomingFriendRequests, sentFriendRequests]);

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

  // Subscribe self to Infinity Tab One (Chat Voice + Auto-Tap + $1,000 bonus)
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

  // Gift Infinity Tab One to a Friend via 6-digit STARK ID
  const handleGiftInfinityTabOneById = useCallback(
    async (friend: StarkPublicProfile, duration: SubscriptionDurationKey) => {
      const activeUser = auth.currentUser;
      if (!activeUser || !starkId) {
        throw new Error('يرجى تسجيل الدخول بـ STARK ID أولاً لإهداء الاشتراك لصديق.');
      }
      await flushCloudSave(activeUser, latestStateRef.current);
      const senderName =
        activeUser.displayName || activeUser.email?.split('@')[0] || 'لاعب STARK';
      const res = await sendTransferToFriend({
        senderUid: activeUser.uid,
        senderStarkId: starkId,
        senderName,
        recipientStarkId: friend.starkId,
        type: 'infinity_tab_one',
        subscriptionDuration: duration,
        isAdminSender: isAdminUser(activeUser),
      });
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => ({
        ...prev,
        cash: res.nextSenderCash,
      }));
      soundManager.playExchange(latestStateRef.current.settings.soundEnabled);
    },
    [flushCloudSave, starkId]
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

  // Sell Pet for cash refund
  const handleSellPet = (instanceId: string, cashRefund: number) => {
    locallyRemovedPetIdsRef.current.add(instanceId);
    setGameState(prev => {
      if (!prev.pets.some(p => p.instanceId === instanceId)) return prev;
      return {
        ...prev,
        cash: Math.round((prev.cash + cashRefund) * 100) / 100,
        pets: prev.pets.filter(p => p.instanceId !== instanceId),
        equippedPetIds: prev.equippedPetIds.filter(id => id !== instanceId),
        stats: {
          ...prev.stats,
          petsSold: prev.stats.petsSold + 1,
        },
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

    const fusedPlayerName =
      currentUser?.displayName || currentUser?.email?.split('@')[0] || undefined;
    postUnlockedPetShareCard(rewardDef, currentUser, fusedPlayerName, { isGolden: false });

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

  // Send Cash to a Friend by 6-digit STARK ID
  const handleSendCashToFriend = useCallback(
    async (friend: StarkPublicProfile, amount: number) => {
      if (!currentUser || !starkId) {
        throw new Error('يرجى تسجيل الدخول بـ STARK ID أولاً.');
      }
      await flushCloudSave(currentUser, latestStateRef.current);
      const senderName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'لاعب STARK';
      const res = await sendTransferToFriend({
        senderUid: currentUser.uid,
        senderStarkId: starkId,
        senderName,
        recipientStarkId: friend.starkId,
        type: 'cash',
        cashAmount: amount,
      });
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => ({
        ...prev,
        cash: res.nextSenderCash,
      }));
    },
    [currentUser, flushCloudSave, starkId]
  );

  // List an unequipped Pet in the global Pet Market
  const handleCreateMarketListing = useCallback(
    async (petInstanceId: string, priceCash: number) => {
      if (!currentUser) {
        setIsAccountOpen(true);
        throw new Error('يرجى تسجيل الدخول بحساب STARK لعرض البتات في السوق.');
      }
      await flushCloudSave(currentUser, latestStateRef.current);
      const sellerName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'لاعب STARK';
      locallyRemovedPetIdsRef.current.add(petInstanceId);
      const res = await createMarketListing({
        sellerUid: currentUser.uid,
        sellerName,
        sellerStarkId: starkId || '',
        petInstanceId,
        priceCash,
      });
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => ({
        ...prev,
        pets: res.nextPets,
        equippedPetIds: prev.equippedPetIds.filter((id) => id !== petInstanceId),
      }));
      soundManager.playClick(latestStateRef.current.settings.soundEnabled);
    },
    [currentUser, flushCloudSave, starkId]
  );

  // Cancel an active Pet Market listing and return the Pet to inventory
  const handleCancelMarketListing = useCallback(
    async (listingId: string) => {
      if (!currentUser) {
        setIsAccountOpen(true);
        throw new Error('يرجى تسجيل الدخول أولاً.');
      }
      await flushCloudSave(currentUser, latestStateRef.current);
      const res = await cancelMarketListing({
        sellerUid: currentUser.uid,
        listingId,
      });
      locallyRemovedPetIdsRef.current.delete(res.restoredPet.instanceId);
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => ({
        ...prev,
        pets: res.nextPets,
      }));
      soundManager.playClick(latestStateRef.current.settings.soundEnabled);
    },
    [currentUser, flushCloudSave]
  );

  // Buy any listed Pet from the Market (available for all players without level restriction)
  const handleBuyMarketListing = useCallback(
    async (listing: MarketListingRecord) => {
      if (!currentUser) {
        setIsAccountOpen(true);
        throw new Error('يرجى تسجيل الدخول بحساب STARK للشراء من سوق البتات.');
      }
      await flushCloudSave(currentUser, latestStateRef.current);
      const buyerName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'لاعب STARK';
      const res = await buyMarketListing({
        buyerUid: currentUser.uid,
        buyerName,
        listingId: listing.id,
      });
      skipNextCloudSaveRef.current = true;
      lastLocalChangeAtRef.current = Date.now();
      setGameState((prev) => ({
        ...prev,
        cash: res.nextCash,
        pets: res.nextPets,
        stats: {
          ...prev.stats,
          cashSpent: Math.round(((prev.stats.cashSpent ?? 0) + res.pricePaid) * 100) / 100,
        },
      }));
      soundManager.playExchange(latestStateRef.current.settings.soundEnabled);
      const def = PET_DEFINITIONS.find((d) => d.id === res.boughtPet.petId);
      showTransferNotification(
        `تم شراء ${def?.nameAr || 'Pet'} من السوق مقابل $${res.pricePaid.toLocaleString()} وأضيف لحقيبتك!`
      );
    },
    [currentUser, flushCloudSave, showTransferNotification]
  );

  // Friend Requests & Transfer History Management
  const handleSendFriendRequest = useCallback(
    async (friend: StarkPublicProfile) => {
      if (!currentUser || !starkId) {
        throw new Error('يرجى تسجيل الدخول بـ STARK ID أولاً.');
      }
      const senderName =
        currentUser.displayName || currentUser.email?.split('@')[0] || 'لاعب STARK';
      const senderLevel = getLevelInfo(latestStateRef.current.totalPointsEarned).level;
      await sendFriendRequest({
        senderUid: currentUser.uid,
        senderStarkId: starkId,
        senderName,
        senderLevel,
        recipient: friend,
      });
    },
    [currentUser, starkId]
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

  const handleHideTransfer = useCallback(
    async (transferId: string, direction: 'in' | 'out') => {
      await hideTransferFromHistory(transferId, direction);
    },
    []
  );

  const handleClearClaimedHistory = useCallback(async () => {
    const items = [
      ...incomingTransfers.map((t) => ({ id: t.id, direction: 'in' as const, status: t.status })),
      ...sentTransfers.map((t) => ({ id: t.id, direction: 'out' as const, status: t.status })),
    ];
    await clearClaimedTransfersFromHistory(items);
  }, [incomingTransfers, sentTransfers]);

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

  // Chat-only mute (watch-only) — NEVER locks the player out of the game or account
  const isChatMuted = Boolean(
    currentUser &&
      !isAdminUser(currentUser) &&
      (activeBanDoc?.banned || localChatMuteLock)
  );
  const effectiveChatBanReason =
    activeBanDoc?.reason || localChatMuteLock?.reason || '';
  const effectiveChatWarnings = isChatMuted
    ? Math.max(2, activeBanDoc?.warnings ?? 2)
    : Math.max(activeBanDoc?.warnings ?? 0, localChatWarnings);

  // Site Closed / Maintenance Mode Screen
  if (siteConfig.isClosed && !devBypassMaintenance) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="w-full max-w-[380px] bg-slate-900 border-2 border-amber-400/50 rounded-3xl p-6 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-400 flex items-center justify-center mx-auto">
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
    );
  }

  // Strictly exclude Smart TVs & Game Consoles
  if (unsupportedDevice.blocked) {
    return <UnsupportedDeviceScreen check={unsupportedDevice} />;
  }

  return (
    <div
      className={`h-[100dvh] text-slate-900 font-sans antialiased flex flex-col items-center overflow-hidden selection:bg-amber-400 selection:text-black ${
        christmasActive
          ? 'bg-gradient-to-b from-rose-950 via-red-900 to-emerald-950'
          : 'bg-gradient-to-b from-sky-200 via-sky-100 to-amber-100'
      } ${gameState.settings.highPerformanceMode ? 'reduce-motion' : ''}`}
    >
      {christmasActive && !gameState.settings.highPerformanceMode && <SnowfallOverlay />}

      <div
        className={`relative w-full ${activeEditionSpec.maxWidthClass} h-[100dvh] flex ${
          useDesktopSidebar ? 'flex-row' : 'flex-col'
        } sm:shadow-2xl overflow-hidden transition-[max-width] duration-200 ${
          christmasActive
            ? 'bg-gradient-to-b from-rose-50 via-amber-50 to-emerald-50 sm:border-x-4 sm:border-red-400/70'
            : 'bg-[#FEF3C7] sm:border-x-4 sm:border-amber-300/60'
        }`}
      >
        {useDesktopSidebar && (
          <SidebarNav
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            pendingGiftsCount={
              incomingTransfers.filter((t) => t.status === 'pending').length +
              incomingFriendRequests.filter((r) => r.status === 'pending').length
            }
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
          onOpenChat={() => setIsChatOpen(true)}
          onOpenWheel={() => setIsWheelOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onNavigateToExchange={() => setActiveTab('exchange')}
        />

        {transferBanner && (
          <div className="mx-2.5 mt-1.5 bg-emerald-600 text-white px-3 py-2 rounded-2xl text-[11px] font-black shadow-md flex items-center justify-between gap-2 shrink-0">
            <span className="flex items-center gap-1.5 min-w-0">
              <Gift className="w-4 h-4 shrink-0 text-amber-300" />
              <span className="truncate">{transferBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setTransferBanner(null)}
              aria-label="إغلاق الإشعار"
              className="p-0.5 rounded-full hover:bg-emerald-500 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Tab Content (Real Scroll Container) */}
        <main className="flex-1 min-h-0 w-full px-3 sm:px-4 lg:px-6 py-2.5 sm:py-3 flex flex-col mobile-scroll">
        <div className="w-full max-w-[960px] mx-auto flex-1 flex flex-col min-h-full">
        {(activeTab === 'shop' || activeTab === 'sell') && (
          <div className="grid grid-cols-2 gap-1.5 bg-amber-100 border-2 border-amber-300 p-1.5 rounded-2xl mb-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeTab === 'shop'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-amber-950 hover:bg-amber-200/60'
              }`}
            >
              <Egg className="w-4 h-4 shrink-0" />
              <span>البيض</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sell')}
              className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeTab === 'sell'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-amber-950 hover:bg-amber-200/60'
              }`}
            >
              <Tag className="w-4 h-4 shrink-0" />
              <span>سوق البتات</span>
            </button>
          </div>
        )}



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
            onTap={handleTap}
            floatingTexts={floatingTexts}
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

        {(activeTab === 'shop' || activeTab === 'sell') && (
          <ExchangeShopTab
            mode={activeTab === 'sell' ? 'sell' : 'buy'}
            isSignedIn={Boolean(currentUser)}
            currentUid={currentUser?.uid || null}
            cash={gameState.cash}
            levelInfo={levelInfo}
            pets={gameState.pets}
            equippedPetIds={gameState.equippedPetIds}
            soundEnabled={gameState.settings.soundEnabled}
            hapticEnabled={gameState.settings.hapticEnabled}
            onPurchaseEgg={handlePurchaseEgg}
            onEquipPetInstance={handleEquipPetInstance}
            onSellPet={handleSellPet}
            onOpenAccount={() => setIsAccountOpen(true)}
            onCreateMarketListing={handleCreateMarketListing}
            onCancelMarketListing={handleCancelMarketListing}
            onBuyMarketListing={handleBuyMarketListing}
            onClaimMarketPayout={handleClaimMarketPayout}
            onShareUnlockedPet={(pet) => {
              const name =
                currentUser?.displayName || currentUser?.email?.split('@')[0] || undefined;
              postUnlockedPetShareCard(pet, currentUser, name);
            }}
            onBackToHome={() => setActiveTab('home')}
            onGoToBuyEggs={() => setActiveTab('shop')}
          />
        )}

        {activeTab === 'pets' && (
          <PetsFusionTab
            pets={gameState.pets}
            equippedPetIds={gameState.equippedPetIds}
            levelInfo={levelInfo}
            soundEnabled={gameState.settings.soundEnabled}
            onToggleEquip={handleToggleEquip}
            onSellPet={handleSellPet}
            onFusePets={handleFusePets}
            onBackToHome={() => setActiveTab('home')}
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
            cash={gameState.cash}
            isSignedIn={Boolean(currentUser)}
            myStarkId={starkId}
            savedFriends={savedFriendsForStore}
            autoTapEnabled={effectiveAutoTapActive}
            autoTapExpiresAt={gameState.autoTapExpiresAt ?? null}
            infinityTabOneEnabled={infinityTabOneInfo.isActive}
            infinityTabOneExpiresAt={gameState.infinityTabOneExpiresAt ?? null}
            isFreeStoreOwner={isAdminUser(currentUser)}
            petsCount={gameState.pets.length}
            onBackToHome={() => setActiveTab('home')}
            onOpenAccount={() => setIsAccountOpen(true)}
            onPurchaseStorePet={handlePurchaseStorePet}
            onSubscribeInfinityTabOne={handleSubscribeInfinityTabOne}
            onGiftInfinityTabOneById={handleGiftInfinityTabOneById}
          />
        )}
        </div>
      </main>

      {/* Bottom Navigation (Phone, Foldable, iPad/Tablet, or narrow windows) */}
      {!useDesktopSidebar && (
        <Navbar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          pendingGiftsCount={
            incomingTransfers.filter((t) => t.status === 'pending').length +
            incomingFriendRequests.filter((r) => r.status === 'pending').length
          }
          christmasActive={christmasActive}
        />
      )}
        </div>

        {/* Floating "MESSAGES" Button on Main Screen */}
        {activeTab === 'home' && (
          <button
            type="button"
            onClick={() => {
              soundManager.playClick(gameState.settings.soundEnabled);
              setIsStarkMessagesOpen(true);
            }}
            aria-label="فتح الرسائل MESSAGES"
            className={`fixed sm:absolute z-30 right-3.5 sm:right-5 ${
              useDesktopSidebar ? 'bottom-5' : 'bottom-[78px]'
            } min-h-[48px] px-4 py-2 rounded-2xl border-2 border-[#38bdf8] text-white font-black text-xs sm:text-sm tracking-wider flex items-center gap-2 cursor-pointer active:translate-y-[1px] transition hover:brightness-105`}
            style={{
              background: 'linear-gradient(180deg, #0284c7 0%, #0369a1 55%, #075985 100%)',
              boxShadow:
                '0 6px 18px rgba(0,0,0,0.32), 0 3px 0 #0369A1, inset 0 1px 0 rgba(56,189,248,0.45)',
            }}
            dir="ltr"
          >
            <span className="w-7 h-7 rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border border-[#bae6fd] flex items-center justify-center shadow-inner">
              <MessageCircle className="w-4 h-4 text-white" />
            </span>
            <span>MESSAGES</span>
          </button>
        )}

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
        accountEmail={currentUser?.email || null}
        accountName={currentUser?.displayName || currentUser?.email?.split('@')[0] || null}
        cash={gameState.cash}
        incomingTransfers={incomingTransfers}
        sentTransfers={sentTransfers}
        incomingFriendRequests={incomingFriendRequests}
        sentFriendRequests={sentFriendRequests}
        onSendCash={handleSendCashToFriend}
        onManualClaimTransfer={handleClaimIncomingTransfer}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onRemoveFriend={handleRemoveFriend}
        onHideTransfer={handleHideTransfer}
        onClearClaimedHistory={handleClearClaimedHistory}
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
        justCreatedStarkAccount={justCreatedStarkAccount}
        syncStatus={syncStatus}
        lastSavedText={lastSavedText}
        soundEnabled={gameState.settings.soundEnabled}
        onManualCloudSave={async () => {
          await flushCloudSave(currentUser, latestStateRef.current);
          if (currentUser && !starkId) {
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

      {/* Full-Screen Clans Panel (Infinite Tap · STARK) */}
      <GlobalChatPanel
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        currentUid={currentUser?.uid || null}
        currentDisplayName={
          currentUser?.displayName || currentUser?.email?.split('@')[0] || 'لاعب STARK'
        }
        currentEmail={currentUser?.email || null}
        currentLevel={levelInfo.level}
        currentTotalPoints={gameState.totalPointsEarned}
        clanId={gameState.clanId ?? null}
        clanName={gameState.clanName ?? null}
        savedFriends={savedFriendsForStore}
        onClanUpdated={(nextClanId, nextClanName) => {
          skipNextCloudSaveRef.current = true;
          setGameState((prev) => ({
            ...prev,
            clanId: nextClanId,
            clanName: nextClanName,
          }));
        }}
        isAdmin={isAdminUser(currentUser)}
        hasVoiceSubscription={hasVoiceSubscription}
        isBanned={isChatMuted}
        banReason={effectiveChatBanReason}
        chatWarnings={effectiveChatWarnings}
        soundEnabled={gameState.settings.soundEnabled}
        onOpenAccount={() => setIsAccountOpen(true)}
        onGoToInfinityStore={() => {
          setIsChatOpen(false);
          setActiveTab('store');
        }}
        onWarningIssued={(_reason, _msg, warnings) => {
          setLocalChatWarnings(warnings);
        }}
        onChatMuted={(reason, offendingMessage) => {
          setLocalChatMuteLock({ reason, offendingMessage });
          setLocalChatWarnings(2);
        }}
      />

      {/* Telegram-Style Messaging System & Stark Admin Console */}
      <StarkMessagesModal
        isOpen={isStarkMessagesOpen}
        onClose={() => setIsStarkMessagesOpen(false)}
        currentUser={currentUser}
        authReady={authReady}
        currentPlayerName={
          currentUser?.displayName || currentUser?.email?.split('@')[0] || undefined
        }
        soundEnabled={gameState.settings.soundEnabled}
        savedFriends={savedFriendsForStore}
        myStarkId={starkId}
        incomingFriendRequests={incomingFriendRequests}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onRemoveFriend={handleRemoveFriend}
        onOpenAccount={() => setIsAccountOpen(true)}
      />
      </div>
    </div>
  );
}
