export type DeviceEditionId =
  | 'phone'
  | 'foldable'
  | 'tablet'
  | 'laptop'
  | 'chromebook'
  | 'desktop';

export type DeviceEditionPreference = 'auto' | DeviceEditionId;

export interface DeviceEditionSpec {
  id: DeviceEditionId;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  screenRangeAr: string;
  useSidebar: boolean;
  supportsKeyboardTap: boolean;
  maxWidthClass: string;
  headerMaxWidthClass: string;
  tapButtonSizeClass: string;
  outerRingSizeClass: string;
  innerRingSizeClass: string;
}

export const DEVICE_EDITION_SPECS: Record<DeviceEditionId, DeviceEditionSpec> = {
  phone: {
    id: 'phone',
    labelAr: 'نسخة الهاتف',
    shortLabelAr: 'هاتف',
    descriptionAr: 'واجهة مريحة بيد واحدة مع أزرار كبيرة وشريط تنقل واضح',
    screenRangeAr: 'حتى 639px',
    useSidebar: false,
    supportsKeyboardTap: false,
    maxWidthClass: 'max-w-[460px]',
    headerMaxWidthClass: 'max-w-[460px]',
    tapButtonSizeClass: 'w-[min(56vw,210px)] h-[min(56vw,210px)]',
    outerRingSizeClass: 'w-[min(68vw,254px)] h-[min(68vw,254px)]',
    innerRingSizeClass: 'w-[min(62vw,232px)] h-[min(62vw,232px)]',
  },
  foldable: {
    id: 'foldable',
    labelAr: 'نسخة الأجهزة القابلة للطي',
    shortLabelAr: 'قابل للطي',
    descriptionAr: 'مساحة متوازنة تناسب شاشات Fold و Flip عند الفتح',
    screenRangeAr: '640px – 767px',
    useSidebar: false,
    supportsKeyboardTap: false,
    maxWidthClass: 'max-w-[680px]',
    headerMaxWidthClass: 'max-w-[680px]',
    tapButtonSizeClass: 'w-[224px] h-[224px]',
    outerRingSizeClass: 'w-[274px] h-[274px]',
    innerRingSizeClass: 'w-[248px] h-[248px]',
  },
  tablet: {
    id: 'tablet',
    labelAr: 'نسخة الآيباد والتابلت',
    shortLabelAr: 'آيباد / تابلت',
    descriptionAr: 'تصميم واسع ومريح باللمس لشاشات iPad وجميع الأجهزة اللوحية',
    screenRangeAr: '768px – 1023px',
    useSidebar: false,
    supportsKeyboardTap: false,
    maxWidthClass: 'max-w-[860px]',
    headerMaxWidthClass: 'max-w-[860px]',
    tapButtonSizeClass: 'w-[244px] h-[244px]',
    outerRingSizeClass: 'w-[298px] h-[298px]',
    innerRingSizeClass: 'w-[270px] h-[270px]',
  },
  laptop: {
    id: 'laptop',
    labelAr: 'نسخة اللابتوب',
    shortLabelAr: 'لابتوب',
    descriptionAr: 'تخطيط منظم بعمودين مع قائمة جانبية سريعة للتحكم بالماوس واللمس',
    screenRangeAr: '1024px – 1279px',
    useSidebar: true,
    supportsKeyboardTap: false,
    maxWidthClass: 'max-w-[1100px]',
    headerMaxWidthClass: 'max-w-full',
    tapButtonSizeClass: 'w-[258px] h-[258px]',
    outerRingSizeClass: 'w-[316px] h-[316px]',
    innerRingSizeClass: 'w-[286px] h-[286px]',
  },
  chromebook: {
    id: 'chromebook',
    labelAr: 'نسخة كروم بوك',
    shortLabelAr: 'كروم بوك',
    descriptionAr: 'تخطيط منظم وخفيف لأجهزة ChromeOS بالماوس واللمس',
    screenRangeAr: 'ChromeOS',
    useSidebar: true,
    supportsKeyboardTap: false,
    maxWidthClass: 'max-w-[1120px]',
    headerMaxWidthClass: 'max-w-full',
    tapButtonSizeClass: 'w-[258px] h-[258px]',
    outerRingSizeClass: 'w-[316px] h-[316px]',
    innerRingSizeClass: 'w-[286px] h-[286px]',
  },
  desktop: {
    id: 'desktop',
    labelAr: 'نسخة الكمبيوتر',
    shortLabelAr: 'كمبيوتر',
    descriptionAr: 'واجهة كمبيوتر منظمة بعمودين وقائمة جانبية للتحكم السهل بالماوس',
    screenRangeAr: '1280px+',
    useSidebar: true,
    supportsKeyboardTap: false,
    maxWidthClass: 'max-w-[1260px]',
    headerMaxWidthClass: 'max-w-full',
    tapButtonSizeClass: 'w-[276px] h-[276px]',
    outerRingSizeClass: 'w-[338px] h-[338px]',
    innerRingSizeClass: 'w-[306px] h-[306px]',
  },
};

export const DEVICE_EDITION_LIST: DeviceEditionSpec[] = [
  DEVICE_EDITION_SPECS.phone,
  DEVICE_EDITION_SPECS.foldable,
  DEVICE_EDITION_SPECS.tablet,
  DEVICE_EDITION_SPECS.laptop,
  DEVICE_EDITION_SPECS.chromebook,
  DEVICE_EDITION_SPECS.desktop,
];

export const EXCLUDED_DEVICES = [
  { id: 'tv', labelAr: 'أجهزة التلفاز الذكية (Smart TV / Android TV / Apple TV)' },
  { id: 'console', labelAr: 'أجهزة الكونسول (PlayStation / Xbox / Nintendo Switch)' },
];

export interface UnsupportedDeviceCheck {
  blocked: boolean;
  reason: 'tv' | 'console' | null;
  deviceName: string;
}

const TV_PATTERNS: RegExp[] = [
  /smart[- ]?tv/i,
  /tizen/i,
  /web0s|webos/i,
  /android tv/i,
  /google tv/i,
  /apple ?tv/i,
  /fire ?tv|aft[a-z0-9]+/i,
  /roku/i,
  /chromecast/i,
  /hbbtv/i,
  /netcast/i,
  /viera/i,
  /bravia/i,
  /hisense/i,
  /shield android tv/i,
  /mibox/i,
];

const CONSOLE_PATTERNS: RegExp[] = [
  /playstation|ps4|ps5|ps3|psvita|psp/i,
  /xbox/i,
  /nintendo|switch|wii u|wii|3ds/i,
];

export function detectUnsupportedDevice(): UnsupportedDeviceCheck {
  if (typeof navigator === 'undefined') {
    return { blocked: false, reason: null, deviceName: '' };
  }
  const ua = navigator.userAgent || '';

  for (const re of CONSOLE_PATTERNS) {
    if (re.test(ua)) {
      let name = 'جهاز كونسول';
      if (/playstation|ps[345]/i.test(ua)) name = 'PlayStation';
      else if (/xbox/i.test(ua)) name = 'Xbox';
      else if (/nintendo|switch/i.test(ua)) name = 'Nintendo Switch';
      return { blocked: true, reason: 'console', deviceName: name };
    }
  }

  for (const re of TV_PATTERNS) {
    if (re.test(ua)) {
      let name = 'تلفاز ذكي';
      if (/tizen/i.test(ua)) name = 'Samsung Smart TV';
      else if (/web0s|webos/i.test(ua)) name = 'LG Smart TV';
      else if (/apple ?tv/i.test(ua)) name = 'Apple TV';
      else if (/fire ?tv/i.test(ua)) name = 'Fire TV';
      else if (/roku/i.test(ua)) name = 'Roku TV';
      else if (/android tv|google tv/i.test(ua)) name = 'Android TV';
      return { blocked: true, reason: 'tv', deviceName: name };
    }
  }

  return { blocked: false, reason: null, deviceName: '' };
}

export function detectHardwareEdition(viewportWidth?: number): DeviceEditionId {
  const width =
    typeof viewportWidth === 'number'
      ? viewportWidth
      : typeof window !== 'undefined'
        ? window.innerWidth
        : 420;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  if (/CrOS/i.test(ua)) {
    return 'chromebook';
  }

  const isIPad =
    /iPad/i.test(ua) ||
    (typeof navigator !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      navigator.maxTouchPoints > 1);

  if (isIPad) {
    return 'tablet';
  }

  if (width >= 1280) return 'desktop';
  if (width >= 1024) return 'laptop';
  if (width >= 768) return 'tablet';
  if (width >= 640) return 'foldable';
  return 'phone';
}

const STORAGE_KEY = 'infinite_tap_device_edition_v1';

export function loadDeviceEditionPreference(): DeviceEditionPreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'phone' ||
      raw === 'foldable' ||
      raw === 'tablet' ||
      raw === 'laptop' ||
      raw === 'chromebook' ||
      raw === 'desktop'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'auto';
}

export function saveDeviceEditionPreference(pref: DeviceEditionPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore storage write errors
  }
}

export function resolveActiveEdition(
  pref: DeviceEditionPreference,
  viewportWidth: number
): DeviceEditionId {
  if (pref === 'auto') {
    return detectHardwareEdition(viewportWidth);
  }
  return pref;
}
