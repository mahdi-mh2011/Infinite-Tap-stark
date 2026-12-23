import React, { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { Ban, Wrench, LogOut, Gamepad2 } from 'lucide-react';
import { PlayerStats, PetInstance, FloatingTextItem, EggTier, PetDefinition } from './types';
import { PET_DEFINITIONS, INITIAL_QUESTS, VALID_PET_ID_SET } from './data/pets';
import { Header } from './components/Header';
import { Navbar, AppTab } from './components/Navbar';
import { HomeTab } from './components/HomeTab';
import { ExchangeTab } from './components/ExchangeTab';
import { ExchangeShopTab } from './components/ExchangeShopTab';
import { PetsFusionTab } from './components/PetsFusionTab';
import { LeaderboardQuestsTab } from './components/LeaderboardQuestsTab';
import { GameStoreTab } from './components/GameStoreTab';
import { SettingsModal } from './components/SettingsModal';
import { AccountModal } from './components/AccountModal';
import { AdminPortalPage } from './components/AdminPortalPage';
import { soundManager } from './utils/audio';
import { getLevelInfo, MAX_PET_SLOTS, getUnlockedPetSlots } from './utils/level';
import { getAutoTapSubscriptionInfo } from './utils/subscription';
import { auth } from './firebase';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  SiteConfigState,
  createCloudPlayer,
  isAdminUser,
  loadCloudPlayer,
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

  const hasCloudDocRef = useRef(false);
  const skipNextCloudSaveRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const authPromptedRef = useRef(false);

  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const [comboMultiplier, setComboMultiplier] = useState<number>(1.0);
  const [autoTapRunning, setAutoTapRunning] = useState<boolean>(true);
  const [subNowMs, setSubNowMs] = useState<number>(() => Date.now());

  const comboCountRef = useRef<number>(0);
  const comboTimerRef = useRef<number | null>(null);

  // Load game state directly from localStorage immediately so UI is instant
  const [gameState, setGameState] = useState<PlayerStats>(loadInitialState);
  const latestStateRef = useRef<PlayerStats>(gameState);
  useEffect(() => {
    latestStateRef.current = gameState;
  }, [gameState]);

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
        }
      } else {
        hasCloudDocRef.current = false;
        try {
          localStorage.setItem(`${CLOUD_RESET_KEY_PREFIX}${user.uid}`, 'done');
          localStorage.setItem(`${CLOUD_KEEP_PETS_RESET_PREFIX}${user.uid}`, 'done');
        } catch {
          // Ignore storage errors
        }
        // Immediately create cloud account doc so the player shows up in Admin Panel right away
        await flushCloudSave(user, latestStateRef.current);
      }
    } catch {
      setSyncStatus('error');
    } finally {
      setCloudHydrated(true);
    }
  }, [flushCloudSave]);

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
        if (!isAdminPortalRoute()) {
          void hydrateUserFromCloud(user);
        }
      } else {
        hasCloudDocRef.current = false;
        setCloudHydrated(false);
        setSyncStatus('idle');
        setLastSavedText(null);
        // Open account modal once on first visit to the game when signed out
        if (!isAdminPortalRoute() && !authPromptedRef.current) {
          authPromptedRef.current = true;
          setIsAccountOpen(true);
        }
      }
    });
    return unsubscribe;
  }, [hydrateUserFromCloud]);

  // Auto-save game state to localStorage immediately
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    } catch {
      // Ignore storage errors
    }

    // Debounced quota-friendly cloud save (>= 2.5s) for all signed-in non-banned accounts inside the game
    if (isAdminRoute || gameState.banned) return;
    if (!authReady || !currentUser || !cloudHydrated) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushCloudSave(currentUser, latestStateRef.current);
    }, 2500);
  }, [gameState, authReady, currentUser, cloudHydrated, flushCloudSave, isAdminRoute]);

  // Flush cloud save when app goes to background
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && saveTimerRef.current && auth.currentUser) {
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
    };
  }, []);

  // Compute total multiplier from equipped pets (golden pets = ×3 power)
  const totalTapMultiplier = React.useMemo(() => {
    return gameState.equippedPetIds.reduce((sum, id) => {
      const inst = gameState.pets.find(p => p.instanceId === id);
      const def = inst ? PET_DEFINITIONS.find(p => p.id === inst.petId) : null;
      if (!def) return sum;
      const mult = def.tapMultiplier - 1;
      return sum + (inst?.isGolden ? mult * 3 : mult);
    }, 1);
  }, [gameState.equippedPetIds, gameState.pets]);

  // Player Level & Egg Evolution based on total points earned (never drops when spending)
  const levelInfo = React.useMemo(() => {
    return getLevelInfo(gameState.totalPointsEarned);
  }, [gameState.totalPointsEarned]);

  // Live Auto-Tap subscription expiry check (ticks only when user has a timed subscription)
  useEffect(() => {
    if (!gameState.autoTapEnabled || !gameState.autoTapExpiresAt) return;
    setSubNowMs(Date.now());
    const id = window.setInterval(() => setSubNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [gameState.autoTapEnabled, gameState.autoTapExpiresAt]);

  const autoTapSubInfo = React.useMemo(
    () => getAutoTapSubscriptionInfo(gameState.autoTapEnabled, gameState.autoTapExpiresAt, subNowMs),
    [gameState.autoTapEnabled, gameState.autoTapExpiresAt, subNowMs]
  );

  // Gifted Auto-Tapper (ONLY active while subscription is active & not expired & inside game)
  useEffect(() => {
    if (isAdminRoute || gameState.banned || (siteConfig.isClosed && !devBypassMaintenance)) return;
    if (!autoTapSubInfo.isActive || !autoTapRunning) return;
    const id = window.setInterval(() => {
      const gain = Math.round(totalTapMultiplier * 10) / 10;
      setGameState((prev) => ({
        ...prev,
        points: prev.points + gain,
        totalPointsEarned: prev.totalPointsEarned + gain,
        quests: prev.quests.map((q) =>
          q.id === 'quest_1' && !q.completed
            ? { ...q, currentCount: q.currentCount + 1 }
            : q
        ),
        stats: {
          ...prev.stats,
          totalClicks: prev.stats.totalClicks + 1,
        },
      }));
    }, 350);
    return () => window.clearInterval(id);
  }, [autoTapSubInfo.isActive, gameState.banned, autoTapRunning, totalTapMultiplier, isAdminRoute, siteConfig.isClosed, devBypassMaintenance]);

  // Handle Manual Button Tap (locked while Auto-Tap is actively running)
  const handleTap = (coords: { x: number; y: number }) => {
    if (autoTapSubInfo.isActive && autoTapRunning) return;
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

    const baseTap = 1;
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

  // Purchase Pet directly from Real-Money Store (adds pet immediately to inventory & cloud save)
  const handlePurchaseStorePet = (petDef: PetDefinition, priceIqd: number, instanceId: string) => {
    const newInstance: PetInstance = {
      instanceId,
      petId: petDef.id,
      obtainedAt: Date.now(),
    };

    setGameState((prev) => {
      const updatedPets = [...prev.pets, newInstance];
      const nextState: PlayerStats = {
        ...prev,
        pets: updatedPets,
        stats: {
          ...prev.stats,
          eggsHatched: prev.stats.eggsHatched + 1,
          cashSpent: Math.round(((prev.stats.cashSpent ?? 0) + priceIqd / 100) * 100) / 100,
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
  };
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

  // Pet Fusion Lab (Combine 3 identical pets -> 1 Golden version)
  const handleFusePets = (petDefId: string): boolean => {
    const matchedInstances = gameState.pets.filter(
      p => p.petId === petDefId && !gameState.equippedPetIds.includes(p.instanceId) && !p.isGolden
    );
    if (matchedInstances.length < 3) return false;

    const toRemoveIds = matchedInstances.slice(0, 3).map(p => p.instanceId);

    const newGoldenInstance: PetInstance = {
      instanceId: 'golden_' + Math.random().toString(36).substring(2, 9),
      petId: petDefId,
      isGolden: true,
      obtainedAt: Date.now(),
    };

    setGameState(prev => {
      const remainingPets = prev.pets.filter(p => !toRemoveIds.includes(p.instanceId));
      const updatedPets = [...remainingPets, newGoldenInstance];

      const updatedQuests = prev.quests.map(q => {
        if (q.id === 'quest_3' && !q.completed) {
          return { ...q, currentCount: q.currentCount + 1 };
        }
        return q;
      });

      return {
        ...prev,
        pets: updatedPets,
        quests: updatedQuests,
        stats: {
          ...prev.stats,
          petsFused: prev.stats.petsFused + 1,
        },
      };
    });

    return true;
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

  // Refresh user profile / emailVerified flag (and ensure cloud doc gets updated displayName)
  const handleRefreshVerified = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setCurrentUser(refreshed);
    await flushCloudSave(refreshed, latestStateRef.current);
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

  // Banned Player Screen
  if (currentUser && gameState.banned) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-gradient-to-b from-slate-950 via-rose-950/60 to-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="w-full max-w-[380px] bg-slate-900 border-2 border-rose-500/60 rounded-3xl p-6 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
            <Ban className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">تم حظر حسابك</h1>
            <p className="text-xs text-slate-300 font-semibold mt-1.5 leading-relaxed">
              لا يمكنك متابعة اللعب بهذا الحساب حالياً.
            </p>
          </div>
          {gameState.banReason && (
            <div className="rounded-2xl bg-rose-950/70 border border-rose-500/30 p-3 text-xs font-bold text-rose-200">
              السبب: {gameState.banReason}
            </div>
          )}
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    );
  }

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

  return (
    <div className={`h-[100dvh] bg-gradient-to-b from-sky-200 via-sky-100 to-amber-100 text-slate-900 font-sans antialiased flex flex-col items-center overflow-hidden selection:bg-amber-400 selection:text-black ${gameState.settings.highPerformanceMode ? 'reduce-motion' : ''}`}>
      <div className="w-full max-w-[420px] h-[100dvh] flex flex-col bg-[#FEF3C7] sm:shadow-2xl sm:border-x-4 sm:border-amber-300/60 overflow-hidden">
        {/* Top Header */}
        <Header
          points={gameState.points}
          cash={gameState.cash}
          level={levelInfo.level}
          isSignedIn={Boolean(currentUser)}
          onOpenAccount={() => setIsAccountOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onNavigateToExchange={() => setActiveTab('exchange')}
        />

        {/* Main Tab Content (Real Scroll Container) */}
        <main className={`flex-1 min-h-0 w-full px-2.5 py-2 flex flex-col ${activeTab === 'home' ? 'overflow-hidden' : 'mobile-scroll'}`}>
        {activeTab === 'home' && (
          <HomeTab
            totalTapPower={totalTapMultiplier}
            equippedPets={gameState.pets.filter(p => gameState.equippedPetIds.includes(p.instanceId))}
            comboMultiplier={comboMultiplier}
            levelInfo={levelInfo}
            autoTapEnabled={autoTapSubInfo.isActive}
            autoTapRunning={autoTapRunning}
            autoTapRemainingLabel={
              autoTapSubInfo.status === 'active_timed' ? autoTapSubInfo.formattedShort : null
            }
            onToggleAutoTap={() => setAutoTapRunning((v) => !v)}
            onTap={handleTap}
            floatingTexts={floatingTexts}
          />
        )}

        {activeTab === 'exchange' && (
          <ExchangeTab
            points={gameState.points}
            cash={gameState.cash}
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
            pets={gameState.pets}
            equippedPetIds={gameState.equippedPetIds}
            soundEnabled={gameState.settings.soundEnabled}
            hapticEnabled={gameState.settings.hapticEnabled}
            onPurchaseEgg={handlePurchaseEgg}
            onEquipPetInstance={handleEquipPetInstance}
            onSellPet={handleSellPet}
            onBackToHome={() => setActiveTab('home')}
            onGoToExchange={() => setActiveTab('exchange')}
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
            onClaimQuest={handleClaimQuest}
            onBackToHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'store' && (
          <GameStoreTab
            soundEnabled={gameState.settings.soundEnabled}
            autoTapEnabled={autoTapSubInfo.isActive}
            autoTapExpiresAt={gameState.autoTapExpiresAt ?? null}
            onBackToHome={() => setActiveTab('home')}
            onPurchaseStorePet={handlePurchaseStorePet}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
      />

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
        accountName={currentUser?.displayName || currentUser?.email || null}
        onOpenAccount={() => setIsAccountOpen(true)}
        onGoToStore={() => setActiveTab('store')}
        onRefreshGame={handleRefreshGame}
      />

      {/* Account Login / Sign Up Modal */}
      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        user={currentUser}
        syncStatus={syncStatus}
        lastSavedText={lastSavedText}
        soundEnabled={gameState.settings.soundEnabled}
        onManualCloudSave={async () => {
          await flushCloudSave(currentUser, latestStateRef.current);
        }}
        onUserVerifiedRefresh={handleRefreshVerified}
        allowGuestClose
      />
      </div>
    </div>
  );
}
