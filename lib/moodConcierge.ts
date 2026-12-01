// On-device Personalization, Meal-Shift Cadence & Sponsor Warm-Cache Engine (MPB Task 6)
// 100% local computation — zero personal data is ever transmitted to merchants.

import { readAndPrunePendingOffers, readValidPendingQr } from './pendingOffers';

export type StartupViewPref = 'mood' | 'all_deals';
export type TimeSlotId = 'morning' | 'lunch' | 'afternoon' | 'dinner' | 'night';
export type GenderBucket = 'Female' | 'Male' | 'Neutral';

export const PF_STARTUP_VIEW_PREF_KEY = 'pf_startup_view_pref';
export const PF_MOOD_LAST_SHOWN_KEY = 'pf_mood_last_shown';
export const PF_CACHED_APP_SPONSORS_KEY = 'pf_cached_app_sponsors';
export const PF_MOOD_SPONSOR_IDX_KEY = 'pf_mood_sponsor_idx';
export const PF_HOME_FILTER_SESSION_KEY = 'pf_home_filter_session';

export interface MoodBoxConfig {
  id: 'food' | 'self_care' | 'shopping' | 'services' | 'family_pets_fun' | 'all';
  icon: string;
  title: string;
  subtitle: string;
  categories: string[]; // Empty array means unfiltered ("Show all deals")
  bgLight: string;
  bgDark: string;
  borderLight: string;
  borderDark: string;
}

export interface MoodViewModel {
  slot: TimeSlotId;
  greeting: string;
  headline: string;
  boxes: MoodBoxConfig[];
}

interface MoodLastShownRecord {
  dateKey: string;
  slot: TimeSlotId;
  timestamp: number;
}

function getLocalDateKey(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTimeSlot(now: Date = new Date()): TimeSlotId {
  const mins = now.getHours() * 60 + now.getMinutes();
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  const morningEnd = isWeekend ? 11 * 60 + 29 : 10 * 60 + 29; // 11:29 AM weekends, 10:29 AM weekdays

  if (mins >= 5 * 60 && mins <= morningEnd) return 'morning';
  if (mins > morningEnd && mins <= 14 * 60 + 29) return 'lunch';
  if (mins >= 14 * 60 + 30 && mins <= 16 * 60 + 29) return 'afternoon';
  if (mins >= 16 * 60 + 30 && mins <= 20 * 60 + 59) return 'dinner';
  return 'night';
}

export function extractCleanFirstName(rawFullName?: string | null): string | null {
  if (!rawFullName || typeof rawFullName !== 'string') return null;
  const trimmed = rawFullName.trim();
  if (!trimmed || trimmed.includes('@')) return null;
  if (/^(apple\s*user|perkfinity\s*member|guest|user|member)$/i.test(trimmed)) return null;

  const firstToken = trimmed.split(/\s+/)[0]?.replace(/[^a-zA-ZÀ-ÿ'-]/g, '') || '';
  if (firstToken.length < 2) return null;

  if (firstToken === firstToken.toLowerCase()) {
    return firstToken.charAt(0).toUpperCase() + firstToken.slice(1);
  }
  return firstToken;
}

export function resolveGenderBucket(rawGender?: string | null): GenderBucket {
  const g = (rawGender || '').trim().toLowerCase();
  if (g === 'female') return 'Female';
  if (g === 'male') return 'Male';
  return 'Neutral';
}

export function getStartupViewPref(): StartupViewPref {
  if (typeof window === 'undefined') return 'mood';
  try {
    const val = localStorage.getItem(PF_STARTUP_VIEW_PREF_KEY);
    return val === 'all_deals' ? 'all_deals' : 'mood';
  } catch {
    return 'mood';
  }
}

export function setStartupViewPref(pref: StartupViewPref): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PF_STARTUP_VIEW_PREF_KEY, pref);
  } catch {
    /* ignore storage errors */
  }
}

export function shouldShowMoodConcierge(now: Date = new Date()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    // 1. Only show to signed-in users who have completed initial onboarding/permissions
    const token = localStorage.getItem('pf_user_token');
    const setupComplete = localStorage.getItem('pf_setup_complete');
    if (!token || setupComplete !== 'true') return false;

    // 2. Respect Profile opt-out preference
    if (getStartupViewPref() !== 'mood') return false;

    // 3. Mandatory Checkout / Register Auto-Bypass: never block active Pending Offers or QR scans
    if (localStorage.getItem('pending_cancel')) return false;
    if (readValidPendingQr()) return false;
    if (readAndPrunePendingOffers().length > 0) return false;

    // 4. Pure Meal-Shift Transition Check: show at most once per (dateKey, slot) window
    const currentSlot = getTimeSlot(now);
    const todayKey = getLocalDateKey(now);
    const rawLast = localStorage.getItem(PF_MOOD_LAST_SHOWN_KEY);
    if (rawLast) {
      const parsed = JSON.parse(rawLast) as MoodLastShownRecord;
      if (parsed && parsed.dateKey === todayKey && parsed.slot === currentSlot) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

export function markMoodConciergeShown(now: Date = new Date()): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: MoodLastShownRecord = {
      dateKey: getLocalDateKey(now),
      slot: getTimeSlot(now),
      timestamp: now.getTime(),
    };
    localStorage.setItem(PF_MOOD_LAST_SHOWN_KEY, JSON.stringify(payload));
  } catch {
    /* ignore storage errors */
  }
}

// 0ms Warm-Cache helpers for App Sponsored Carousel (zero new API endpoints)
export function readCachedAppSponsors<T = any>(): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PF_CACHED_APP_SPONSORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.data)) {
      return parsed.data as T[];
    }
    return [];
  } catch {
    return [];
  }
}

export function writeCachedAppSponsors<T = any>(data: T[]): void {
  if (typeof window === 'undefined' || !Array.isArray(data)) return;
  try {
    localStorage.setItem(
      PF_CACHED_APP_SPONSORS_KEY,
      JSON.stringify({ updatedAt: Date.now(), data })
    );
  } catch {
    /* ignore quota errors */
  }
}

// Fair Round-Robin Starting Sponsor Index across all active App Sponsors
export function nextMoodSponsorStartIndex(sponsorCount: number): number {
  if (typeof window === 'undefined' || sponsorCount <= 1) return 0;
  try {
    const prevRaw = localStorage.getItem(PF_MOOD_SPONSOR_IDX_KEY);
    const prev = prevRaw !== null ? Number(prevRaw) : -1;
    const next = Number.isFinite(prev) && prev >= 0 ? (prev + 1) % sponsorCount : 0;
    localStorage.setItem(PF_MOOD_SPONSOR_IDX_KEY, String(next));
    return next;
  } catch {
    return 0;
  }
}

export function buildMoodViewModel(
  user: Record<string, any> | null | undefined,
  now: Date = new Date()
): MoodViewModel {
  const slot = getTimeSlot(now);
  const firstName = extractCleanFirstName(user?.full_name);
  const gender = resolveGenderBucket(user?.gender);
  const day = now.getDay();
  const isWeekend = day === 0 || day === 6;
  const weekendDayName = day === 6 ? 'Saturday' : 'Sunday';

  // 1. Dynamic Time-of-Day Greeting, Headline & Food Box (#1)
  let greeting = firstName ? `Welcome, ${firstName}!` : 'Welcome!';
  let headline = 'What are you looking for today?';
  let foodIcon = '🥪🥗';
  let foodTitle = 'Time for lunch?';
  let foodSubtitle = 'Quick bites, bowls & cafes';
  let foodBgLight = '#FEF9C3';
  let foodBgDark = 'rgba(250, 204, 21, 0.15)';
  let foodBorderLight = '#FDE047';
  let foodBorderDark = 'rgba(250, 204, 21, 0.36)';

  if (slot === 'morning') {
    if (isWeekend) {
      greeting = firstName ? `Happy ${weekendDayName}, ${firstName}!` : `Happy ${weekendDayName}!`;
      headline = 'Weekend brunch or coffee?';
      foodIcon = '🥞☕';
      foodTitle = 'Coffee & brunch?';
      foodSubtitle = 'Brunch, cafes & bakeries';
    } else {
      greeting = firstName ? `Good morning, ${firstName}!` : 'Good morning!';
      headline = 'Starting your morning?';
      foodIcon = '☕🥐';
      foodTitle = 'Coffee & breakfast?';
      foodSubtitle = 'Cafes, bakeries & brunch';
    }
    foodBgLight = '#FEF3C7';
    foodBgDark = 'rgba(251, 191, 36, 0.15)';
    foodBorderLight = '#FCD34D';
    foodBorderDark = 'rgba(245, 158, 11, 0.38)';
  } else if (slot === 'lunch') {
    greeting = firstName ? `Hey ${firstName}!` : 'Welcome!';
    headline = 'Time for lunch?';
    foodIcon = '🥪🥗';
    foodTitle = 'Time for lunch?';
    foodSubtitle = 'Quick bites, bowls & cafes';
  } else if (slot === 'afternoon') {
    greeting = firstName ? `Good afternoon, ${firstName}!` : 'Good afternoon!';
    headline = 'Need a pick-me-up?';
    foodIcon = '🧋🍪';
    foodTitle = 'Afternoon treat?';
    foodSubtitle = 'Boba, smoothies, tea & sweets';
    foodBgLight = '#FEF3C7';
    foodBgDark = 'rgba(251, 191, 36, 0.15)';
    foodBorderLight = '#FCD34D';
    foodBorderDark = 'rgba(245, 158, 11, 0.38)';
  } else if (slot === 'dinner') {
    greeting = firstName ? `Good evening, ${firstName}!` : 'Good evening!';
    headline = 'Dinner time?';
    foodIcon = '🍕🍝';
    foodTitle = 'Dinner time?';
    foodSubtitle = 'Restaurants, pizza & takeout';
    foodBgLight = '#FFEDD5';
    foodBgDark = 'rgba(249, 115, 22, 0.17)';
    foodBorderLight = '#FDBA74';
    foodBorderDark = 'rgba(249, 115, 22, 0.40)';
  } else {
    greeting = firstName ? `Evening, ${firstName}!` : 'Good evening!';
    headline = 'Late-night browsing?';
    foodIcon = '🍽️🛒';
    foodTitle = 'Food & gourmet';
    foodSubtitle = 'Local dining & specialty pantry';
    foodBgLight = '#E0E7FF';
    foodBgDark = 'rgba(99, 102, 241, 0.18)';
    foodBorderLight = '#A5B4FC';
    foodBorderDark = 'rgba(99, 102, 241, 0.40)';
  }

  // 2. Gender-Tailored Icons & Subtitles Across Shared 15/15 Category Mapping
  const careConfig =
    gender === 'Female'
      ? {
          icon: '💅✨',
          title: 'Self-care',
          subtitle: 'Med spa, hair, nails & dental',
          bgLight: '#FCE7F3',
          bgDark: 'rgba(236, 72, 153, 0.15)',
          borderLight: '#F9A8D4',
          borderDark: 'rgba(236, 72, 153, 0.36)',
        }
      : gender === 'Male'
      ? {
          icon: '💈💪',
          title: 'Self-care',
          subtitle: 'Barbers, B12, dental & gym',
          bgLight: '#DBEAFE',
          bgDark: 'rgba(59, 130, 246, 0.15)',
          borderLight: '#93C5FD',
          borderDark: 'rgba(59, 130, 246, 0.38)',
        }
      : {
          icon: '✨🧘',
          title: 'Self-care',
          subtitle: 'Spa, haircuts, health & gym',
          bgLight: '#FCE7F3',
          bgDark: 'rgba(236, 72, 153, 0.14)',
          borderLight: '#F9A8D4',
          borderDark: 'rgba(236, 72, 153, 0.35)',
        };

  const shopConfig =
    gender === 'Female'
      ? { icon: '👜🛍️', title: 'Shopping', subtitle: 'Boutiques, bags & gourmet' }
      : gender === 'Male'
      ? { icon: '👕🛍️', title: 'Shopping', subtitle: 'Apparel, shirts & gourmet' }
      : { icon: '🛍️🎨', title: 'Shopping', subtitle: 'Boutiques, apparel & gourmet' };

  const servicesConfig =
    gender === 'Female'
      ? { icon: '🏡🚗', title: 'Home, auto & other services', subtitle: 'Home, car, health & pro' }
      : gender === 'Male'
      ? { icon: '🚗🔧', title: 'Auto, home & other services', subtitle: 'Auto, HVAC, health & pro' }
      : { icon: '🚗🏡', title: 'Auto, home & other services', subtitle: 'Auto, home, health & pro' };

  // Complete 15/15 Signup Category Coverage (with 4 approved natural overlaps)
  const boxes: MoodBoxConfig[] = [
    {
      id: 'food',
      icon: foodIcon,
      title: foodTitle,
      subtitle: foodSubtitle,
      categories: [
        'Restaurants & Dining',
        'Cafes, Bakery & Desserts',
        'Grocery & Gourmet Market',
      ],
      bgLight: foodBgLight,
      bgDark: foodBgDark,
      borderLight: foodBorderLight,
      borderDark: foodBorderDark,
    },
    {
      id: 'self_care',
      ...careConfig,
      categories: [
        'Beauty, Spa & Wellness',
        'Hair & Barber Shops',
        'Fitness & Movement',
        'Health & Medical',
      ],
    },
    {
      id: 'shopping',
      ...shopConfig,
      categories: [
        'Retail & Boutiques',
        'Grocery & Gourmet Market',
      ],
      bgLight: '#F3E8FF',
      bgDark: 'rgba(168, 85, 247, 0.15)',
      borderLight: '#D8B4FE',
      borderDark: 'rgba(168, 85, 247, 0.36)',
    },
    {
      id: 'services',
      ...servicesConfig,
      categories: [
        'Home, Auto & Trade',
        'Professional & Financial',
        'Health & Medical',
        'Photography & Creative',
        'Other',
      ],
      bgLight: '#DCFCE7',
      bgDark: 'rgba(34, 197, 94, 0.14)',
      borderLight: '#86EFAC',
      borderDark: 'rgba(34, 197, 94, 0.36)',
    },
    {
      id: 'family_pets_fun',
      icon: '🐾🎈',
      title: 'Family, pets & fun',
      subtitle: 'Pets, kids/STEM, photo & fun',
      categories: [
        'Pet Care & Services',
        'Education & Learning',
        'Entertainment & Recreation',
        'Photography & Creative',
        'Fitness & Movement',
      ],
      bgLight: '#E0F2FE',
      bgDark: 'rgba(14, 165, 233, 0.15)',
      borderLight: '#7DD3FC',
      borderDark: 'rgba(14, 165, 233, 0.36)',
    },
    {
      id: 'all',
      icon: '🎟️',
      title: 'Show all deals',
      subtitle: 'Browse every category',
      categories: [],
      bgLight: '#EDE9FE',
      bgDark: 'rgba(139, 92, 246, 0.20)',
      borderLight: '#C4B5FD',
      borderDark: 'rgba(139, 92, 246, 0.44)',
    },
  ];

  return {
    slot,
    greeting,
    headline,
    boxes,
  };
}
