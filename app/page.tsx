"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import {
  PendingOfferItem,
  clearAllPendingOffers,
  readAndPrunePendingOffers,
  readValidPendingQr,
  restoreCancelledPendingOffer,
} from "@/lib/pendingOffers";
import { getUserData } from "@/lib/user";
import { clearAgeSessionCache } from "@/lib/ageSignals";
import { getPostLoginRoute } from "@/lib/postLoginRoute";
import { getMerchantInitials } from "@/lib/utils";
import { useTheme } from "./components/ThemeProvider";
import {
  IconSearch,
  IconSparkles,
  IconBookOpen,
  IconGift,
  IconGlobe,
  IconBuilding,
  IconStore,
  IconMapPin,
  IconPhone,
  IconMail,
  IconCart,
  IconShoppingBag,
  IconCheckCircle,
  IconLightbulb,
  IconHandshake,
  IconClock,
  IconPartyPopper,
  IconBan,
  IconAlertTriangle,
  IconStar,
  IconEdit,
  IconTag,
  IconUtensils,
  IconCoffee,
  IconScissors,
  IconHeartPulse,
  IconDumbbell,
  IconBriefcase,
  IconWrench,
  IconPaw,
  IconGamepad,
  IconCamera,
  IconChevronRight,
  IconTruck,
  IconSmartphone,
  IconX
} from "./components/Icons";
import MerchantsMapView from "./components/MerchantsMapView";
import MoodConcierge from "./components/MoodConcierge";
import {
  MoodBoxConfig,
  MoodViewModel,
  PF_HOME_FILTER_SESSION_KEY,
  buildMoodViewModel,
  markMoodConciergeShown,
  readCachedAppSponsors,
  shouldShowMoodConcierge,
  writeCachedAppSponsors,
} from "@/lib/moodConcierge";
import {
  LatLng,
  formatDistanceMiles,
  getZipFallbackCoords,
  haversineMiles,
  isFiniteCoord,
} from "@/lib/geo";

export const dynamic = 'force-dynamic';

interface Merchant {
  id: string;
  campaign_id?: string;
  merchant_name: string;
  discount: string;
  logo_url: string | null;
  zip_code: string | null;
  qr_code: string | null;
  offer_count?: number;
  store_address?: string;
  website?: string;
  business_presence?: string;
  business_category?: string | null;
  latest_offer_title?: string;
  latest_offer_condition?: string;
  latest_offer_at?: string | null;
  offer_expires_at?: string;
  is_member?: boolean;
  promo_code?: string | null;
  review_url?: string | null;
  order_url?: string | null;
  is_fullpage_sponsored?: boolean;
  fullpage_sponsored_until?: string | null;
  cover_photo_url?: string | null;
  promo_banner_url?: string | null;
  promo_description?: string | null;
  rating_score?: string | null;
  rating_count?: string | null;
  rating_platform?: string | null;
  public_phone?: string | null;
  public_email?: string | null;
  business_name?: string;
  address_line1?: string;
  welcome_offer_text?: string | null;
  location_id?: string | null;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  geocode_precision?: string | null;
  locations?: Array<{
    location_id?: string;
    city?: string | null;
    state?: string | null;
    postal_code?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    geocode_precision?: string | null;
    store_address?: string;
  }>;
}

interface CampaignOffer {
  campaign_id: string;
  title: string;
  discount_percentage: number | null;
  terms: string | null;
  end_at: string | null;
  campaign_type: string;
  business_presence: string;
  promo_code: string | null;
  redemption_id: string | null;
  redemption_status: string | null;
  claimed_at: string | null;
  redeemed: boolean;
  redeemed_at: string | null;
}

function getReviewSocialBtnLabel(url?: string | null, ratingPlatform?: string | null, ratingScore?: number | string | null, isCompact = false): string {
  if (!url && !ratingPlatform) return isCompact ? 'Reviews' : 'View Reviews';
  const u = (url || '').toLowerCase();
  if (u.includes('instagram.com') || u.includes('instagr.am')) return 'Follow on Instagram';
  if (u.includes('facebook.com') || u.includes('fb.me') || u.includes('fb.com')) return 'Follow on Facebook';
  if (u.includes('tiktok.com')) return 'Follow on TikTok';
  if (u.includes('twitter.com') || u.includes('x.com')) return 'Follow on X';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'Watch on YouTube';
  if (u.includes('linkedin.com')) return 'Connect on LinkedIn';
  if (u.includes('pinterest.com') || u.includes('pin.it')) return 'Follow on Pinterest';
  if (u.includes('threads.net')) return 'Follow on Threads';
  if (u.includes('nextdoor.com')) return 'View on Nextdoor';
  if (u.includes('bbb.org')) return 'View BBB Profile';
  if (u.includes('tripadvisor.com')) return isCompact ? 'TripAdvisor Reviews' : 'View TripAdvisor Reviews';
  if (u.includes('trustpilot.com')) return isCompact ? 'Trustpilot Reviews' : 'View Trustpilot Reviews';
  if (u.includes('yelp.com') || ratingPlatform === 'Yelp') return isCompact ? 'Yelp Reviews' : 'View Yelp Reviews';
  if (u.includes('google.com') || u.includes('g.page') || u.includes('maps.app.goo.gl') || ratingPlatform === 'Google') return isCompact ? 'Google Reviews' : 'View Google Reviews';
  if (ratingPlatform && ratingScore) return `View ${ratingPlatform} Reviews`;
  return isCompact ? 'Visit Social Page' : 'View Reviews / Social Page';
}

function buildAttributedUrl(rawUrl?: string | null, medium = 'app_referral', campaign = 'merchant_directory'): string {
  if (!rawUrl) return '';
  try {
    const url = new URL(rawUrl.startsWith('http') ? rawUrl : 'https://' + rawUrl);
    url.searchParams.set('utm_source', 'perkfinity');
    url.searchParams.set('utm_medium', medium);
    url.searchParams.set('utm_campaign', campaign);
    return url.toString();
  } catch {
    return rawUrl;
  }
}

function trackOutboundClick(merchantId?: string | null, actionType?: string, targetUrl?: string | null, source = 'app_discovery', platform = 'app') {
  if (!merchantId || !actionType) return;
  fetchApi('/analytics/outbound-click', {
    method: 'POST',
    body: JSON.stringify({
      merchant_id: merchantId,
      platform,
      source,
      action_type: actionType,
      target_url: targetUrl || null
    })
  }).catch(() => {});
}

function getCategoryIcon(cat: string) {
  switch (cat) {
    case 'Restaurants & Dining': return <IconUtensils size={14} />;
    case 'Cafes, Bakery & Desserts': return <IconCoffee size={14} />;
    case 'Grocery & Gourmet Market': return <IconCart size={14} />;
    case 'Hair & Barber Shops': return <IconScissors size={14} />;
    case 'Beauty, Spa & Wellness': return <IconSparkles size={14} />;
    case 'Fitness & Movement': return <IconDumbbell size={14} />;
    case 'Education & Learning': return <IconBookOpen size={14} />;
    case 'Health & Medical': return <IconHeartPulse size={14} />;
    case 'Retail & Boutiques': return <IconShoppingBag size={14} />;
    case 'Professional & Financial': return <IconBriefcase size={14} />;
    case 'Home, Auto & Trade': return <IconWrench size={14} />;
    case 'Pet Care & Services': return <IconPaw size={14} />;
    case 'Entertainment & Recreation': return <IconGamepad size={14} />;
    case 'Photography & Creative': return <IconCamera size={14} />;
    default: return <IconTag size={14} />;
  }
}

const SPLIT_VIEW_MEDIA_QUERY =
  '(horizontal-viewport-segments: 2), (min-width: 760px) and (min-height: 320px) and (orientation: landscape), (min-width: 900px) and (min-height: 500px)';
const HOME_VIEW_SESSION_KEY = 'pf_home_view_session';
const HOME_HIDDEN_AT_KEY = 'pf_home_hidden_at';
const HOME_SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes background inactivity resets to fresh Home

interface HomeViewSessionState {
  viewMode: 'list' | 'map';
  isMapExpanded: boolean;
  userToggled: boolean;
  updatedAt: number;
}

function readHomeViewSession(): HomeViewSessionState | null {
  if (typeof window === 'undefined') return null;
  try {
    const hiddenAtRaw = sessionStorage.getItem(HOME_HIDDEN_AT_KEY);
    if (hiddenAtRaw && Date.now() - Number(hiddenAtRaw) > HOME_SESSION_TTL_MS) {
      sessionStorage.removeItem(HOME_VIEW_SESSION_KEY);
      sessionStorage.removeItem(HOME_HIDDEN_AT_KEY);
      return null;
    }
    const raw = sessionStorage.getItem(HOME_VIEW_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HomeViewSessionState;
    if (!parsed || (parsed.viewMode !== 'list' && parsed.viewMode !== 'map')) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeHomeViewSession(viewMode: 'list' | 'map', isMapExpanded: boolean, userToggled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    const payload: HomeViewSessionState = {
      viewMode,
      isMapExpanded,
      userToggled,
      updatedAt: Date.now(),
    };
    sessionStorage.setItem(HOME_VIEW_SESSION_KEY, JSON.stringify(payload));
  } catch {
    /* ignore storage errors */
  }
}

function clearHomeViewSession() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(HOME_VIEW_SESSION_KEY);
    sessionStorage.removeItem(HOME_HIDDEN_AT_KEY);
  } catch {
    /* ignore storage errors */
  }
}

interface HomeFilterSessionState {
  categories: string[];
  activeFilters: string[];
  searchQuery: string;
  updatedAt: number;
}

function readHomeFilterSession(): HomeFilterSessionState | null {
  if (typeof window === 'undefined') return null;
  try {
    const hiddenAtRaw = sessionStorage.getItem(HOME_HIDDEN_AT_KEY);
    if (hiddenAtRaw && Date.now() - Number(hiddenAtRaw) > HOME_SESSION_TTL_MS) {
      sessionStorage.removeItem(PF_HOME_FILTER_SESSION_KEY);
      return null;
    }
    const raw = sessionStorage.getItem(PF_HOME_FILTER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HomeFilterSessionState;
    if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.activeFilters)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeHomeFilterSession(categories: Set<string>, activeFilters: Set<string>, searchQuery: string) {
  if (typeof window === 'undefined') return;
  try {
    if (categories.size === 0 && activeFilters.size === 0 && !searchQuery.trim()) {
      sessionStorage.removeItem(PF_HOME_FILTER_SESSION_KEY);
      return;
    }
    const payload: HomeFilterSessionState = {
      categories: Array.from(categories),
      activeFilters: Array.from(activeFilters),
      searchQuery,
      updatedAt: Date.now(),
    };
    sessionStorage.setItem(PF_HOME_FILTER_SESSION_KEY, JSON.stringify(payload));
  } catch {
    /* ignore storage errors */
  }
}

function clearHomeFilterSession() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(PF_HOME_FILTER_SESSION_KEY);
  } catch {
    /* ignore storage errors */
  }
}

export default function Home() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const [mounted, setMounted] = useState(false);
  const [pendingQr, setPendingQr] = useState<string | null>(null);
  const [pendingOffers, setPendingOffers] = useState<PendingOfferItem[]>([]);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const rawMerchantsRef = useRef<Merchant[]>([]);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'web'>('ios');
  const [joinModal, setJoinModal] = useState<Merchant | null>(null);
  const [joinState, setJoinState] = useState<'confirm' | 'loading' | 'success' | 'error'>('confirm');
  const [joinError, setJoinError] = useState('');
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const [merchantCampaigns, setMerchantCampaigns] = useState<CampaignOffer[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [revealedCodes, setRevealedCodes] = useState<Record<string, string>>({});
  const [copyLabels, setCopyLabels] = useState<Record<string, string>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [showMoodConcierge, setShowMoodConcierge] = useState(false);
  const [moodModel, setMoodModel] = useState<MoodViewModel | null>(null);
  const filterHydratedRef = useRef(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [isWideViewport, setIsWideViewport] = useState(false);
  const [isTallViewport, setIsTallViewport] = useState(false);
  const userToggledMapRef = useRef(false);
  const prevSplitEligibleRef = useRef<boolean | null>(null);
  const [gpsCoords, setGpsCoords] = useState<LatLng | null>(null);
  const [hoveredMerchantId, setHoveredMerchantId] = useState<string | null>(null);
  const [sponsoredMerchants, setSponsoredMerchants] = useState<Merchant[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [failedBannerLogoUrl, setFailedBannerLogoUrl] = useState<string | null>(null);

  const requestUserGps = async (promptIfNeeded = false) => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const { Geolocation } = await import('@capacitor/geolocation');
        const isAndroid = Capacitor.getPlatform() === 'android';
        const perm = await Geolocation.checkPermissions();
        const granted = isAndroid
          ? perm.coarseLocation === 'granted'
          : perm.location === 'granted' || perm.coarseLocation === 'granted';
        if (!granted && !promptIfNeeded) return;
        if (!granted && promptIfNeeded) {
          const reqPerm = isAndroid
            ? await Geolocation.requestPermissions({ permissions: ['coarseLocation'] })
            : await Geolocation.requestPermissions();
          const reqGranted = isAndroid
            ? reqPerm.coarseLocation === 'granted'
            : reqPerm.location === 'granted' || reqPerm.coarseLocation === 'granted';
          if (!reqGranted) return;
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 6000, maximumAge: 180000 });
        if (pos?.coords) {
          setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }
      } else if (promptIfNeeded && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => {},
          { enableHighAccuracy: false, timeout: 6000, maximumAge: 180000 }
        );
      }
    } catch {
      /* ignore location errors silently */
    }
  };

  const applyUserViewChoice = (nextMode: 'list' | 'map', nextExpanded = false) => {
    const splitDefault =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia(SPLIT_VIEW_MEDIA_QUERY).matches
        : false;
    const defaultMode: 'list' | 'map' = splitDefault ? 'map' : 'list';
    const isCustom = nextMode !== defaultMode || nextExpanded;

    userToggledMapRef.current = isCustom;
    setIsMapExpanded(nextExpanded);
    setViewMode(nextMode);

    if (isCustom) {
      writeHomeViewSession(nextMode, nextExpanded, true);
    } else {
      clearHomeViewSession();
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Default 50/50 Split View on Horizontal Duo, Desktop, Tablets, and regular iPhones/Androids in landscape
    // (excludes portrait phones and very short/compact screens < 760px wide or < 320px tall).
    const splitMq = window.matchMedia(SPLIT_VIEW_MEDIA_QUERY);

    // Restore active tab-switch session preference if within 15-minute session window
    const savedSession = readHomeViewSession();
    const savedFilterSession = readHomeFilterSession();
    try { sessionStorage.removeItem(HOME_HIDDEN_AT_KEY); } catch { /* ignore */ }
    if (savedSession && savedSession.userToggled) {
      userToggledMapRef.current = true;
      const hasDuo = Boolean(window.matchMedia && window.matchMedia('(horizontal-viewport-segments: 2)').matches);
      const currentlyWide = hasDuo || (window.innerWidth >= 760 && window.innerHeight >= 320);
      setIsMapExpanded(currentlyWide ? Boolean(savedSession.isMapExpanded) : false);
      setViewMode(savedSession.viewMode);
      writeHomeViewSession(savedSession.viewMode, currentlyWide ? Boolean(savedSession.isMapExpanded) : false, true);
    }
    if (savedFilterSession) {
      if (savedFilterSession.categories.length > 0) {
        setSelectedCategories(new Set(savedFilterSession.categories));
      }
      if (savedFilterSession.activeFilters.length > 0) {
        setActiveFilters(new Set(savedFilterSession.activeFilters));
      }
      if (savedFilterSession.searchQuery) {
        setSearchQuery(savedFilterSession.searchQuery);
      }
    }
    filterHydratedRef.current = true;

    const syncViewport = () => {
      const hasDuoSegments = Boolean(window.matchMedia && window.matchMedia('(horizontal-viewport-segments: 2)').matches);
      const wide = hasDuoSegments || (window.innerWidth >= 760 && window.innerHeight >= 320);
      const splitEligible = splitMq.matches;
      setIsWideViewport(wide);
      setIsTallViewport(window.innerHeight >= 540);
      if (!wide) {
        setIsMapExpanded(false);
      }
      if (prevSplitEligibleRef.current !== splitEligible) {
        prevSplitEligibleRef.current = splitEligible;
        if (!userToggledMapRef.current) {
          setIsMapExpanded(false);
          setViewMode(splitEligible ? 'map' : 'list');
        }
      }
    };

    const resetHomeToDefault = (scrollTop = false, reason?: string) => {
      clearHomeViewSession();
      clearHomeFilterSession();
      userToggledMapRef.current = false;
      setIsMapExpanded(false);
      setSearchQuery('');
      setActiveFilters(new Set());
      setSelectedCategories(new Set());
      setShowFilters(false);
      setCurrentSlide(0);
      setViewMode(splitMq.matches ? 'map' : 'list');

      if (reason === 'background_resume') {
        const now = new Date();
        if (shouldShowMoodConcierge(now)) {
          setMoodModel(buildMoodViewModel(getUserData(), now));
          setShowMoodConcierge(true);
          markMoodConciergeShown(now);
          return;
        }
      } else {
        setShowMoodConcierge(false);
      }

      if (scrollTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    const onHomeTabReset = (ev: Event) => {
      const reason = (ev as CustomEvent)?.detail?.reason;
      resetHomeToDefault(true, reason);
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.addEventListener('pf-home-tab-reset', onHomeTabReset);
    if (typeof splitMq.addEventListener === 'function') {
      splitMq.addEventListener('change', syncViewport);
    }
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.removeEventListener('pf-home-tab-reset', onHomeTabReset);
      if (typeof splitMq.removeEventListener === 'function') {
        splitMq.removeEventListener('change', syncViewport);
      }
    };
  }, []);

  const sortInitialMerchants = (data: Merchant[], activeQrCode: string | null, userZip: string | null): Merchant[] => {
    return [...data].sort((a, b) => {
      const aIsScanned = activeQrCode && a.qr_code === activeQrCode ? 1 : 0;
      const bIsScanned = activeQrCode && b.qr_code === activeQrCode ? 1 : 0;
      if (aIsScanned !== bIsScanned) return bIsScanned - aIsScanned;
      const aHasOffer = (a.offer_count ?? 0) > 0 ? 1 : 0;
      const bHasOffer = (b.offer_count ?? 0) > 0 ? 1 : 0;
      if (aHasOffer !== bHasOffer) return bHasOffer - aHasOffer;
      const aZipMatch = userZip && a.zip_code === userZip ? 1 : 0;
      const bZipMatch = userZip && b.zip_code === userZip ? 1 : 0;
      return bZipMatch - aZipMatch;
    });
  };

  const handleDismissPendingOffers = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearAllPendingOffers();
    setPendingOffers([]);
    setPendingQr(null);
    if (rawMerchantsRef.current.length > 0) {
      const userDataRaw = localStorage.getItem('pf_user_data');
      const userZip = userDataRaw ? (JSON.parse(userDataRaw)?.zip_code || null) : null;
      setMerchants(sortInitialMerchants(rawMerchantsRef.current, null, userZip));
    }
  };

  const toggleFilter = (key: string) => {
    if (key === 'all') { setActiveFilters(new Set()); return; }
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(key)) { next.delete(key); }
      else {
        if (key === 'joined') next.delete('notjoined');
        if (key === 'notjoined') next.delete('joined');
        next.add(key);
      }
      return next;
    });
  };

  const handleResetAllFilters = () => {
    setSearchQuery('');
    setActiveFilters(new Set());
    setSelectedCategories(new Set());
    setShowFilters(false);
    clearHomeFilterSession();
  };

  const handleMoodSelectBox = (box: MoodBoxConfig) => {
    setSearchQuery('');
    setActiveFilters(new Set());
    setSelectedCategories(new Set(box.categories));
    setShowFilters(false);
    setCurrentSlide(0);
    setShowMoodConcierge(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleMoodSkipToAll = () => {
    setSearchQuery('');
    setActiveFilters(new Set());
    setSelectedCategories(new Set());
    setShowFilters(false);
    setCurrentSlide(0);
    setShowMoodConcierge(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Persist active filter state across tab switches within the 15-minute session
  useEffect(() => {
    if (!filterHydratedRef.current) return;
    writeHomeFilterSession(selectedCategories, activeFilters, searchQuery);
  }, [selectedCategories, activeFilters, searchQuery]);


  useEffect(() => {
    const init = async () => {
      setMounted(true);
      import('@capacitor/core').then(({ Capacitor }) => {
        setPlatform(Capacitor.getPlatform() as 'ios' | 'android' | 'web');
      }).catch(() => setPlatform('web'));
      const token = localStorage.getItem('pf_user_token');
      const hasAccount = localStorage.getItem('pf_has_account');
      if (!token && !hasAccount) { router.push('/onboarding'); return; }

      // ── Setup resume gate ─────────────────────────────────────────────
      // If the user closed the app mid-onboarding (after sign-in but before
      // completing profile + permissions), resume exactly where they left off.
      if (token && !localStorage.getItem('pf_setup_complete')) {
        const userObj = getUserData();
        const dest = await getPostLoginRoute(userObj, null);
        if (dest !== '/') {
          router.push(dest);
          return;
        }
        // All gates pass — mark complete so future reopens skip this check.
        localStorage.setItem('pf_setup_complete', 'true');
      }
      // ─────────────────────────────────────────────────────────────────

      setIsLoggedIn(!!token);
      requestUserGps(false);

      const pendingCancelRaw = localStorage.getItem('pending_cancel');
      if (pendingCancelRaw) {
        try {
          const pc = JSON.parse(pendingCancelRaw);
          const userToken = localStorage.getItem('pf_user_token');
          if (pc.campaign_id && userToken) {
            fetchApi(`/campaigns/${pc.campaign_id}/cancel-activation`, { method: 'POST' }).catch(() => {});
            restoreCancelledPendingOffer({
              campaign_id: pc.campaign_id,
              merchant_name: pc.merchant_name,
              logo_url: pc.logo_url ?? null,
              title: pc.title,
              qr_code: pc.qr_code,
              end_at: pc.end_at ?? null,
              scanned_at: pc.scanned_at ?? null,
            });
          }
        } catch { /* ignore */ }
        localStorage.removeItem('pending_cancel');
      }

      const validStored = readAndPrunePendingOffers();
      setPendingOffers(validStored);

      const pendingQrCode = readValidPendingQr();
      setPendingQr(pendingQrCode);

      // 0ms Warm-Cache for App Sponsors so Mood Concierge renders a sponsor immediately without loading flash
      const cachedSponsors = readCachedAppSponsors<Merchant>();
      if (cachedSponsors.length > 0) {
        setSponsoredMerchants(cachedSponsors);
      }

      // Evaluate Personalized Mood Concierge AFTER setup & pending-offer restoration checks
      // (<2h pending_offers remain saved on Home while allowing meal-window Guided Page transitions)
      const now = new Date();
      if (shouldShowMoodConcierge(now)) {
        setMoodModel(buildMoodViewModel(getUserData(), now));
        setShowMoodConcierge(true);
        markMoodConciergeShown(now);
      }

      const userData = localStorage.getItem('pf_user_data');
      const userZip = userData ? JSON.parse(userData).zip_code || null : null;

      fetchApi('/consumers/campaigns')
        .then(json => {
          if (json.success && json.data) {
            const data: Merchant[] = json.data;
            rawMerchantsRef.current = data;
            const currentValidQr = readValidPendingQr();
            setMerchants(sortInitialMerchants(data, currentValidQr, userZip));
          }
        })
        .catch(e => console.error("Failed to load merchants", e));

      fetchApi('/merchants/sponsored?platform=app')
        .then(json => {
          if (json.success && json.data) {
            setSponsoredMerchants(json.data);
            writeCachedAppSponsors(json.data);
          }
        })
        .catch(e => console.error("Failed to load sponsored merchants", e));
    };
    init();
  }, []);

  // Auto-prune pending offers & pinned QR on foreground resume or 60s tick once 2h expires
  useEffect(() => {
    if (pendingOffers.length === 0 && !pendingQr) return;

    const syncPendingTtl = () => {
      const freshOffers = readAndPrunePendingOffers();
      const freshQr = readValidPendingQr();
      if (freshOffers.length !== pendingOffers.length) {
        setPendingOffers(freshOffers);
      }
      if (freshQr !== pendingQr) {
        setPendingQr(freshQr);
        if (!freshQr && rawMerchantsRef.current.length > 0) {
          const userDataRaw = localStorage.getItem('pf_user_data');
          const userZip = userDataRaw ? (JSON.parse(userDataRaw)?.zip_code || null) : null;
          setMerchants(sortInitialMerchants(rawMerchantsRef.current, null, userZip));
        }
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncPendingTtl();
    };
    window.addEventListener('focus', syncPendingTtl);
    document.addEventListener('visibilitychange', onVisibility);
    const interval = setInterval(syncPendingTtl, 60000);

    let removeAppListener: (() => void) | null = null;
    import('@capacitor/core')
      .then(async ({ Capacitor }) => {
        if (Capacitor.isNativePlatform()) {
          const { App } = await import('@capacitor/app');
          const handle = await App.addListener('appStateChange', (state) => {
            if (state.isActive) syncPendingTtl();
          });
          removeAppListener = () => handle.remove();
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('focus', syncPendingTtl);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(interval);
      if (removeAppListener) removeAppListener();
    };
  }, [pendingOffers.length, pendingQr]);

  const showTopCarousel = viewMode === 'list' || (viewMode === 'map' && isWideViewport && !isMapExpanded);

  useEffect(() => {
    if (sponsoredMerchants.length === 0 || !showTopCarousel || showMoodConcierge) return;
    const interval = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % (sponsoredMerchants.length + 1));
    }, 4000);
    return () => clearInterval(interval);
  }, [sponsoredMerchants.length, currentSlide, showTopCarousel, showMoodConcierge]);

  const handleSignOut = () => {
    localStorage.removeItem('pf_user_token');
    localStorage.removeItem('pf_user_data');
    clearAgeSessionCache();
    setIsLoggedIn(false);
  };

  const [fullPageTakeoverMerchant, setFullPageTakeoverMerchant] = useState<Merchant | null>(null);
  const [mapChoiceAddress, setMapChoiceAddress] = useState<string | null>(null);
  const [mapChoiceMerchantId, setMapChoiceMerchantId] = useState<string | null>(null);

  const handleMapClick = (addr: string, merchantId?: string | null) => {
    const isIos = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIos) {
      setMapChoiceAddress(addr);
      setMapChoiceMerchantId(merchantId || null);
    } else {
      const url = `https://maps.google.com/maps?q=${encodeURIComponent(addr)}`;
      if (merchantId) {
        trackOutboundClick(merchantId, 'map_directions', url, 'app_map_click', platform);
      }
      window.open(url, '_blank');
    }
  };

  const handleJoin = async (merchant: Merchant) => {
    if (!isLoggedIn) { router.push('/auth?return=/'); return; }

    const matched = merchants.find(x => x.id === merchant.id);
    const fullMerchant: Merchant = matched ? { ...matched, ...merchant } : merchant;

    setJoinError('');
    setRevealedCodes({});
    setCopyLabels({});
    setRevealingId(null);
    setMerchantCampaigns([]);

    const isVip = fullMerchant.is_fullpage_sponsored && (!fullMerchant.fullpage_sponsored_until || new Date(fullMerchant.fullpage_sponsored_until) >= new Date());

    if (isVip) {
      trackOutboundClick(fullMerchant.id, 'vip_takeover', null, 'app_vip_takeover', platform);
      setFullPageTakeoverMerchant(fullMerchant);
      setJoinModal(null);
    } else {
      trackOutboundClick(fullMerchant.id, 'view', null, 'app_discovery', platform);
      setJoinModal(fullMerchant);
      setFullPageTakeoverMerchant(null);
    }

    setJoinState('confirm');
    setTimeout(() => { if (modalScrollRef.current) modalScrollRef.current.scrollTop = 0; }, 50);

    if (fullMerchant.is_member) {
      setCampaignsLoading(true);
      try {
        const json = await fetchApi(`/consumers/merchants/${fullMerchant.id}/campaigns`);
        if (json.success) setMerchantCampaigns(json.data || []);
      } catch { /* ignore */ }
      setCampaignsLoading(false);
    }
  };

  const confirmJoin = async () => {
    const activeModal = joinModal || fullPageTakeoverMerchant;
    if (!activeModal) return;
    const qrCode = activeModal.qr_code || (activeModal as any).qr_public_code;
    if (!qrCode) return;
    setJoinState('loading');
    try {
      await fetchApi(`/qr/resolve/${qrCode}?source=app_discovery`);
      setMerchants(prev => prev.map(m => m.id === activeModal.id ? { ...m, is_member: true } : m));
      if (joinModal) setJoinModal(prev => prev ? { ...prev, is_member: true } : null);
      if (fullPageTakeoverMerchant) setFullPageTakeoverMerchant(prev => prev ? { ...prev, is_member: true } : null);
      setJoinState('success');
      setCampaignsLoading(true);
      try {
        const json = await fetchApi(`/consumers/merchants/${activeModal.id}/campaigns`);
        if (json.success) setMerchantCampaigns(json.data || []);
      } catch { /* ignore */ }
      setCampaignsLoading(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setJoinError(msg);
      setJoinState('error');
    }
  };

  const handleJoinSponsored = (m: any) => {
    trackOutboundClick(m.id, 'view', null, 'app_sponsored', platform);
    const fullMerchant = merchants.find(x => x.id === m.id);
    const isVip = m.is_fullpage_sponsored || fullMerchant?.is_fullpage_sponsored;
    const mappedMerchant: Merchant = {
      ...(fullMerchant || {}),
      ...m,
      merchant_name: m.business_name || m.merchant_name || fullMerchant?.merchant_name || 'Brand',
      qr_code: m.qr_public_code || m.qr_code || fullMerchant?.qr_code || null,
      is_member: fullMerchant ? fullMerchant.is_member : (m.is_member || false),
      is_fullpage_sponsored: !!isVip,
    };
    handleJoin(mappedMerchant);
  };

  const handlePrevSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    const total = sponsoredMerchants.length + 1;
    setCurrentSlide(prev => (prev - 1 + total) % total);
  };

  const handleNextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    const total = sponsoredMerchants.length + 1;
    setCurrentSlide(prev => (prev + 1) % total);
  };

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-gradient)', display: 'flex', flexDirection: 'column', fontFamily: 'Outfit, sans-serif', color: 'var(--text-main)', opacity: mounted ? 1 : 0, transform: mounted ? 'none' : 'translateY(16px)', transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)', paddingBottom: (showMoodConcierge && moodModel) ? 0 : (!showTopCarousel ? '6.75rem' : '12rem'), overflowY: 'auto' }}>

      {showMoodConcierge && moodModel ? (
        <MoodConcierge
          model={moodModel}
          isLight={isLight}
          sponsoredMerchants={sponsoredMerchants}
          onSelectBox={handleMoodSelectBox}
          onSkipToAll={handleMoodSkipToAll}
          onSelectSponsor={handleJoinSponsored}
        />
      ) : (
        <>
      {/* Header Spacer */}
      <div style={{ height: 'var(--safe-top, 44px)' }} />

      {/* Unified Carousel / Info Card — Visible on List & 50/50 Split View; Hidden on Full Map */}
      {showTopCarousel && (
      <div style={{ padding: '0.875rem 1.5rem 1.25rem', position: 'relative' }}>
        <div style={{ position: 'relative', width: '100%', height: (isWideViewport && isTallViewport) ? '290px' : '170px', borderRadius: '18px', overflow: 'hidden', border: '1px solid rgba(139,92,246,0.35)', boxSizing: 'border-box', transition: 'height 0.2s ease' }}>
          
          {/* Slide 0: Info Card */}
          {currentSlide === 0 && (
            <div style={{
              background: isLight ? 'linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)' : 'linear-gradient(135deg, rgba(107,193,122,0.22) 0%, rgba(59,154,82,0.15) 100%)',
              padding: (isWideViewport && isTallViewport) ? '1.6rem 1.75rem' : '1.25rem 1.4rem',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: (isWideViewport && isTallViewport) ? 'center' : 'space-between',
              gap: (isWideViewport && isTallViewport) ? '1.15rem' : undefined,
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <IconSparkles size={22} color={isLight ? '#15803D' : '#86EFAC'} style={{ marginTop: '2px' }} />
                <p style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.5, color: isLight ? '#0F172A' : 'rgba(255,255,255,0.9)', fontWeight: 700 }}>
                  New local, mobile, and online businesses join regularly.
                  <span style={{ display: 'block', marginTop: '0.4rem', color: isLight ? '#334155' : 'rgba(255,255,255,0.72)', fontWeight: 500, fontSize: '0.88rem' }}>
                    Know a spot you love? Tell them to join at{' '}
                    <button
                      onClick={(e) => { e.stopPropagation(); window.open('https://www.perkfinity.net/merchants.html', '_system'); }}
                      style={{ background: 'none', border: 'none', padding: 0, color: isLight ? '#15803D' : '#86EFAC', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline' }}
                    >perkfinity.net</button>
                  </span>
                </p>
              </div>
              <div>
                <div style={{ height: '1px', background: isLight ? 'rgba(22,163,74,0.25)' : 'rgba(107,193,122,0.35)', margin: '0.5rem 0 0.5rem' }} />
                <Link href="/onboarding" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: isLight ? '#15803D' : '#86EFAC', fontSize: '0.84rem', fontWeight: 700 }}>
                  <IconBookOpen size={16} />
                  <span style={{ flex: 1 }}>Review App Benefits</span>
                  <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>→</span>
                </Link>
              </div>
            </div>
          )}

          {/* Slide 1+: Sponsored Merchants */}
          {currentSlide > 0 && sponsoredMerchants[currentSlide - 1] && (() => {
            const m = sponsoredMerchants[currentSlide - 1];
            const bannerUrl = m.promo_banner_url || m.cover_photo_url;
            const hasCover = !!bannerUrl;
            return (
              <div 
                onClick={() => handleJoinSponsored(m)}
                style={{ 
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer',
                  backgroundImage: hasCover 
                    ? `linear-gradient(to bottom, rgba(15,23,42,0.15) 0%, rgba(15,23,42,0.65) 100%), url('${bannerUrl}')`
                    : 'linear-gradient(135deg, #1E1B4B 0%, #0F172A 100%)',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  padding: '1.25rem 1.4rem'
                }}
              >
                {/* Fallback layout if no cover photo */}
                {!hasCover && (
                  <div style={{ 
                    position: 'absolute', 
                    top: 0, 
                    left: 0, 
                    width: '100%', 
                    height: '100%', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    padding: '1rem',
                    boxSizing: 'border-box'
                  }}>
                    {m.logo_url ? (
                      <div style={{ width: '100px', height: '100px', borderRadius: '24px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
                        <img src={m.logo_url} style={{ width: '85%', height: '85%', objectFit: 'contain' }} alt="" />
                      </div>
                    ) : (
                      <div style={{ fontSize: '2.0rem', fontWeight: 900, color: 'rgba(255,255,255,0.85)', letterSpacing: '-0.02em', textAlign: 'center', textShadow: '0 4px 12px rgba(0,0,0,0.5)' }}>
                        {m.business_name}
                      </div>
                    )}
                  </div>
                )}

                {/* Card Info Overlay */}
                <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <div>
                    <span style={{ background: 'rgba(0, 0, 0, 0.55)', color: 'rgba(255, 255, 255, 0.92)', border: '1px solid rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.02em', display: 'inline-block' }}>Sponsored</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>{m.business_name}</span>
                    {(m.welcome_offer_text || m.latest_offer_title) && (
                      <span style={{ background: '#8B5CF6', border: '1px solid rgba(139,92,246,0.5)', color: '#fff', padding: '3px 9px', borderRadius: '8px', fontSize: '0.74rem', fontWeight: 700, boxShadow: '0 4px 12px rgba(139,92,246,0.3)' }}>
                        {m.welcome_offer_text || m.latest_offer_title}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Left/Right manual arrows overlay */}
          {sponsoredMerchants.length > 0 && (
            <>
              <button 
                onClick={handlePrevSlide}
                style={{ 
                  position: 'absolute', 
                  left: '12px', 
                  top: '50%', 
                  transform: 'translateY(-50%)', 
                  width: '30px', 
                  height: '30px', 
                  borderRadius: '50%', 
                  background: 'rgba(15,23,42,0.45)', 
                  border: '1px solid rgba(255,255,255,0.12)', 
                  color: '#fff', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  fontSize: '0.9rem', 
                  fontWeight: 'bold', 
                  cursor: 'pointer', 
                  zIndex: 2, 
                  outline: 'none',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                }}
              >
                ‹
              </button>
              <button 
                onClick={handleNextSlide}
                style={{ 
                  position: 'absolute', 
                  right: '12px', 
                  top: '50%', 
                  transform: 'translateY(-50%)', 
                  width: '30px', 
                  height: '30px', 
                  borderRadius: '50%', 
                  background: 'rgba(15,23,42,0.45)', 
                  border: '1px solid rgba(255,255,255,0.12)', 
                  color: '#fff', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  fontSize: '0.9rem', 
                  fontWeight: 'bold', 
                  cursor: 'pointer', 
                  zIndex: 2, 
                  outline: 'none',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                }}
              >
                ›
              </button>
            </>
          )}

          {/* Dots Indicator overlay at the bottom */}
          {sponsoredMerchants.length > 0 && (
            <div style={{ position: 'absolute', bottom: '8px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '6px', zIndex: 2 }}>
              {Array.from({ length: sponsoredMerchants.length + 1 }).map((_, idx) => (
                <button
                  key={idx}
                  onClick={(e) => { e.stopPropagation(); setCurrentSlide(idx); }}
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: currentSlide === idx ? '#8B5CF6' : 'rgba(255,255,255,0.4)',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.2s'
                  }}
                />
              ))}
            </div>
          )}

        </div>
      </div>
      )}

      {/* Pending QR Banner */}
      {showTopCarousel && pendingQr && !isLoggedIn && (
        <div style={{ padding: '0 1.5rem', marginTop: '0px' }}>
          <Link href="/onboarding" style={{ textDecoration: 'none' }}>
            <div style={{
              background: isLight ? 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)' : 'linear-gradient(135deg, rgba(251,191,36,0.15) 0%, rgba(245,158,11,0.2) 100%)',
              border: isLight ? '1px solid #F59E0B' : '1px solid rgba(251,191,36,0.35)',
              borderRadius: '20px',
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              boxShadow: isLight ? '0 4px 16px rgba(245,158,11,0.15)' : '0 4px 20px rgba(251,191,36,0.1)'
            }}>
              <IconGift size={26} color={isLight ? '#B45309' : '#FDE68A'} style={{ flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: isLight ? '#78350F' : '#FDE68A', marginBottom: '2px' }}>You Have a Pending Offer!</div>
                <div style={{ fontSize: '0.75rem', color: isLight ? '#92400E' : 'rgba(253,230,138,0.7)', lineHeight: 1.4, fontWeight: 500 }}>You scanned a merchant QR. Sign up in seconds to claim your discount.</div>
              </div>
              <span style={{ color: isLight ? '#78350F' : '#FDE68A', fontSize: '1.2rem', flexShrink: 0, fontWeight: 'bold' }}>→</span>
            </div>
          </Link>
        </div>
      )}


      {/* Pending Offers Banner — visible on unfiltered Home; hidden while Search/Category filters are active until Reset */}
      {showTopCarousel && isLoggedIn && pendingOffers.length > 0 && !searchQuery.trim() && activeFilters.size === 0 && selectedCategories.size === 0 && (() => {
        const primaryPending = pendingOffers[0];
        const matchedBannerMerchant = primaryPending
          ? merchants.find(
              (m) =>
                (primaryPending.qr_code && m.qr_code === primaryPending.qr_code) ||
                (primaryPending.merchant_name && m.merchant_name === primaryPending.merchant_name)
            )
          : undefined;
        const resolvedBannerLogoUrl = primaryPending?.logo_url || matchedBannerMerchant?.logo_url || null;
        const showBannerLogo = !!resolvedBannerLogoUrl && failedBannerLogoUrl !== resolvedBannerLogoUrl;

        return (
          <div style={{ padding: '0 1.5rem', marginTop: '0px', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: isLight ? '#0F172A' : 'var(--text-main)' }}>Available Perks</h3>
              <span style={{ fontSize: '0.78rem', color: isLight ? '#B45309' : '#FDE68A', fontWeight: 700 }}>{pendingOffers.length} Pending</span>
            </div>
            <div onClick={() => router.push('/activate/')} style={{ cursor: 'pointer' }}>
              <div style={{
                background: isLight ? 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)' : 'linear-gradient(135deg, rgba(251,191,36,0.15) 0%, rgba(245,158,11,0.2) 100%)',
                border: isLight ? '1px solid #F59E0B' : '1px solid rgba(251,191,36,0.35)',
                borderRadius: '20px',
                padding: '0.95rem 1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: isLight ? '0 4px 16px rgba(245,158,11,0.15)' : '0 4px 20px rgba(251,191,36,0.1)'
              }}>
                {showBannerLogo ? (
                  <div style={{
                    width: '44px',
                    height: '44px',
                    flexShrink: 0,
                    borderRadius: '12px',
                    background: '#FFFFFF',
                    border: isLight ? '1px solid rgba(217,119,6,0.45)' : '1px solid rgba(251,191,36,0.45)',
                    padding: '3px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxShadow: '0 2px 6px rgba(15,23,42,0.08)',
                  }}>
                    <img
                      src={resolvedBannerLogoUrl}
                      alt=""
                      style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '8px' }}
                      onError={() => setFailedBannerLogoUrl(resolvedBannerLogoUrl)}
                    />
                  </div>
                ) : (
                  <div style={{ width: '44px', height: '44px', flexShrink: 0, borderRadius: '12px', background: isLight ? '#F59E0B' : 'rgba(251,191,36,0.2)', border: isLight ? '1px solid #D97706' : '1px solid rgba(251,191,36,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <IconGift size={24} color={isLight ? '#FFFFFF' : '#FDE68A'} />
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: isLight ? '#78350F' : '#FDE68A', marginBottom: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {pendingOffers.length === 1 ? pendingOffers[0].title : `${pendingOffers.length} Offers Available`}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: isLight ? '#92400E' : 'rgba(253,230,138,0.75)', lineHeight: 1.4, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {pendingOffers[0]?.merchant_name
                      ? `${pendingOffers[0].merchant_name} • Tap to activate`
                      : (pendingOffers.length === 1 ? 'Tap to activate your pending offer!' : `Tap to activate your ${pendingOffers.length} pending offers!`)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDismissPendingOffers}
                  aria-label="Dismiss pending offer"
                  style={{
                    flexShrink: 0,
                    padding: '5px 10px',
                    borderRadius: '8px',
                    background: isLight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.07)',
                    border: isLight ? '1px solid rgba(180,83,9,0.28)' : '1px solid rgba(253,230,138,0.26)',
                    color: isLight ? '#78350F' : 'rgba(253,230,138,0.9)',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    lineHeight: 1.2,
                    fontFamily: 'Outfit, sans-serif',
                    cursor: 'pointer',
                  }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Merchants Section — Single-Line Action Row (Search & Filter + See Map / Hide Map / See List) */}
      <div style={{ padding: '0 1.5rem', paddingTop: !showTopCarousel ? '0.875rem' : 0 }}>
        {/* Hilton-Style Action Row: Collapsible Search & Filter + Conditional Reset (left) + Solid See Map / See List (right) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem' }}>
          {(() => {
            const activeCount = (searchQuery.trim() ? 1 : 0) + activeFilters.size + selectedCategories.size;
            const highlighted = showFilters || activeCount > 0;
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <button
                  onClick={() => setShowFilters(prev => !prev)}
                  style={{
                    background: isLight ? (highlighted ? '#EDE9FE' : '#FFFFFF') : (highlighted ? 'rgba(139,92,246,0.18)' : 'rgba(255,255,255,0.06)'),
                    border: `1px solid ${isLight ? (highlighted ? '#6D28D9' : 'rgba(15,23,42,0.18)') : (highlighted ? 'rgba(139,92,246,0.4)' : 'rgba(255,255,255,0.14)')}`,
                    borderRadius: '20px',
                    padding: activeCount > 0 ? '7px 12px' : '7px 14px',
                    fontSize: '0.78rem',
                    color: isLight ? (highlighted ? '#6D28D9' : '#0F172A') : (highlighted ? '#C4B5FD' : 'rgba(255,255,255,0.85)'),
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontFamily: 'Outfit, sans-serif',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    transition: 'all 0.2s',
                    boxShadow: isLight ? '0 2px 8px rgba(15,23,42,0.05)' : 'none',
                  }}
                >
                  <IconSearch size={13} color={isLight ? (highlighted ? '#6D28D9' : '#475569') : (highlighted ? '#C4B5FD' : 'rgba(255,255,255,0.75)')} />
                  <span>{activeCount > 0 ? `Filters (${activeCount})` : 'Search & Filter'}</span>
                  <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>{showFilters ? '▴' : '▾'}</span>
                </button>
                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    style={{
                      background: isLight ? '#FEE2E2' : 'rgba(244,63,94,0.16)',
                      border: `1px solid ${isLight ? '#FCA5A5' : 'rgba(251,113,133,0.4)'}`,
                      borderRadius: '20px',
                      padding: '7px 11px',
                      fontSize: '0.75rem',
                      color: isLight ? '#B91C1C' : '#FDA4AF',
                      cursor: 'pointer',
                      fontFamily: 'Outfit, sans-serif',
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.15s',
                    }}
                  >
                    Reset
                  </button>
                )}
              </div>
            );
          })()}

          <button
            onClick={() => {
              applyUserViewChoice(viewMode === 'list' ? 'map' : 'list', false);
            }}
            style={{
              background: isLight ? '#0F172A' : '#8B5CF6',
              border: 'none',
              borderRadius: '10px',
              padding: '8px 16px',
              fontSize: '0.8rem',
              color: '#FFFFFF',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'Outfit, sans-serif',
              fontWeight: 800,
              letterSpacing: '0.01em',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              boxShadow: isLight ? '0 4px 12px rgba(15,23,42,0.18)' : '0 4px 14px rgba(139,92,246,0.35)',
              transition: 'all 0.2s',
            }}
          >
            {viewMode === 'list' ? (
              <>
                <IconMapPin size={14} /> See Map
              </>
            ) : isWideViewport && !isMapExpanded ? (
              <>
                <span style={{ fontSize: '0.85rem', lineHeight: 1 }}>☰</span> Hide Map
              </>
            ) : (
              <>
                <span style={{ fontSize: '0.85rem', lineHeight: 1 }}>☰</span> See List
              </>
            )}
          </button>
        </div>

        {showFilters && (
          <div style={{ animation: 'fadeIn 0.2s ease-out', marginBottom: '0.6rem' }}>
            {/* Search input inside collapsible Search & Filter panel */}
            <div style={{ position: 'relative', marginBottom: '0.6rem' }}>
              <span style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', pointerEvents: 'none', zIndex: 1 }}>
                <IconSearch size={16} color={isLight ? '#94A3B8' : 'rgba(255,255,255,0.35)'} />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder="Search business, city, or ZIP..."
                style={{
                  width: '100%',
                  padding: '0.62rem 2.25rem 0.62rem 2.25rem',
                  background: isLight ? '#FFFFFF' : 'rgba(255,255,255,0.06)',
                  border: `1px solid ${searchFocused ? '#6D28D9' : (isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.12)')}`,
                  borderRadius: '14px',
                  color: isLight ? '#0F172A' : '#fff',
                  fontSize: '0.875rem',
                  fontFamily: 'Outfit, sans-serif',
                  outline: 'none',
                  boxSizing: 'border-box' as const,
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  boxShadow: searchFocused ? '0 0 0 3px rgba(109,40,217,0.15)' : (isLight ? '0 2px 8px rgba(15,23,42,0.04)' : 'none'),
                }}
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isLight ? '#64748B' : 'rgba(255,255,255,0.45)', fontSize: '1.1rem', cursor: 'pointer', padding: 0, lineHeight: 1, zIndex: 1 }}>×</button>
              )}
            </div>
            {/* Filter chips — Presence / Membership */}
            <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none' }}>
              {(['all', 'nearby', 'online', 'mobile', 'joined', 'notjoined'] as const).map((key) => {
                const labels: Record<string, string> = { all: 'All', nearby: 'Near Me', online: 'Online', mobile: 'Mobile', joined: 'Joined', notjoined: 'Not Joined' };
                const isActive = key === 'all' ? activeFilters.size === 0 : activeFilters.has(key);
                const chipBg = isLight
                  ? (isActive ? '#F3E8FF' : '#FFFFFF')
                  : (isActive ? 'rgba(139,92,246,0.25)' : 'rgba(255,255,255,0.04)');
                const chipBorder = isLight
                  ? (isActive ? '#D8B4FE' : 'rgba(15,23,42,0.12)')
                  : (isActive ? '#8B5CF6' : 'rgba(255,255,255,0.15)');
                const chipColor = isLight
                  ? (isActive ? '#6D28D9' : '#475569')
                  : (isActive ? '#C4B5FD' : 'rgba(255,255,255,0.5)');
                return (
                  <button key={key} onClick={() => toggleFilter(key)} style={{ padding: '6px 14px', borderRadius: '20px', border: '1px solid', borderColor: chipBorder, background: chipBg, color: chipColor, fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', flexShrink: 0, fontFamily: 'Outfit, sans-serif' }}>{labels[key]}</button>
                );
              })}
            </div>
            {/* Filter chips — Category */}
            <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none' }}>
              {(['all', 'Restaurants & Dining', 'Cafes, Bakery & Desserts', 'Grocery & Gourmet Market', 'Hair & Barber Shops', 'Beauty, Spa & Wellness', 'Fitness & Movement', 'Education & Learning', 'Health & Medical', 'Retail & Boutiques', 'Professional & Financial', 'Home, Auto & Trade', 'Pet Care & Services', 'Entertainment & Recreation', 'Photography & Creative', 'Other'] as const).map((cat) => {
                const catLabels: Record<string, string> = {
                  all: 'All Categories',
                  'Restaurants & Dining': 'Restaurants',
                  'Cafes, Bakery & Desserts': 'Cafes & Desserts',
                  'Grocery & Gourmet Market': 'Grocery & Market',
                  'Hair & Barber Shops': 'Hair & Barber',
                  'Beauty, Spa & Wellness': 'Beauty & Spa',
                  'Fitness & Movement': 'Fitness & Movement',
                  'Education & Learning': 'Education & Learning',
                  'Health & Medical': 'Health & Medical',
                  'Retail & Boutiques': 'Retail & Boutiques',
                  'Professional & Financial': 'Professional & Financial',
                  'Home, Auto & Trade': 'Home & Auto Services',
                  'Pet Care & Services': 'Pet Care',
                  'Entertainment & Recreation': 'Entertainment',
                  'Photography & Creative': 'Photography & Creative',
                  'Other': 'Other'
                };
                const isActive = cat === 'all' ? selectedCategories.size === 0 : selectedCategories.has(cat);
                const catBg = isLight
                  ? (isActive ? '#DCFCE7' : '#FFFFFF')
                  : (isActive ? 'rgba(107,193,122,0.25)' : 'rgba(255,255,255,0.04)');
                const catBorder = isLight
                  ? (isActive ? '#86EFAC' : 'rgba(15,23,42,0.12)')
                  : (isActive ? '#6BC17A' : 'rgba(255,255,255,0.15)');
                const catColor = isLight
                  ? (isActive ? '#15803D' : '#475569')
                  : (isActive ? '#86EFAC' : 'rgba(255,255,255,0.5)');
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      if (cat === 'all') {
                        setSelectedCategories(new Set());
                      } else {
                        setSelectedCategories(prev => {
                          const next = new Set(prev);
                          if (next.has(cat)) next.delete(cat);
                          else next.add(cat);
                          return next;
                        });
                      }
                    }}
                    style={{ padding: '6px 14px', borderRadius: '20px', border: '1px solid', borderColor: catBorder, background: catBg, color: catColor, fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', flexShrink: 0, fontFamily: 'Outfit, sans-serif', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    {cat !== 'all' && getCategoryIcon(cat)}
                    {catLabels[cat] || cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Unified List / Map / Wide 50-50 Split View */}
        {(() => {
          const userZip = (() => { try { return JSON.parse(localStorage.getItem('pf_user_data') || '{}').zip_code || null; } catch { return null; } })();
          const effectiveUserCoords = gpsCoords || getZipFallbackCoords(userZip, merchants);

          const getMerchantMiles = (m: Merchant): number | null => {
            if (!effectiveUserCoords || m.business_presence === 'online') return null;
            if (Array.isArray(m.locations) && m.locations.length > 0) {
              let best: number | null = null;
              for (const loc of m.locations) {
                if (isFiniteCoord(loc.latitude, loc.longitude)) {
                  const d = haversineMiles(effectiveUserCoords, { lat: Number(loc.latitude), lng: Number(loc.longitude) });
                  if (best === null || d < best) best = d;
                }
              }
              if (best !== null) return best;
            }
            if (isFiniteCoord(m.latitude, m.longitude)) {
              return haversineMiles(effectiveUserCoords, { lat: Number(m.latitude), lng: Number(m.longitude) });
            }
            return null;
          };

          // 1. Filter
          const filtered = merchants.filter(m => {
            if (activeFilters.size === 0) return true;
            for (const f of Array.from(activeFilters)) {
              if (f === 'nearby') {
                if (m.business_presence === 'online') return false;
                const miles = getMerchantMiles(m);
                if (miles !== null) {
                  if (miles > 20) return false;
                } else if (userZip && m.zip_code !== userZip) {
                  return false;
                }
              }
              if (f === 'online' && !['online', 'hybrid'].includes(m.business_presence || '')) return false;
              if (f === 'mobile' && m.business_presence !== 'mobile') return false;
              if (f === 'joined' && !m.is_member) return false;
              if (f === 'notjoined' && !!m.is_member) return false;
            }
            return true;
          });
          // 1b. Category filter (supports both multi-category Mood buckets and single-chip selections)
          const catFiltered = selectedCategories.size === 0
            ? filtered
            : filtered.filter(m => !!m.business_category && selectedCategories.has(m.business_category));
          // 2. Search (Business Name, City, ZIP, or Address)
          const query = searchQuery.trim().toLowerCase();
          const searched = query
            ? catFiltered.filter(m =>
                (m.merchant_name || '').toLowerCase().includes(query) ||
                (m.city || '').toLowerCase().includes(query) ||
                (m.zip_code || '').toLowerCase().includes(query) ||
                (m.store_address || '').toLowerCase().includes(query)
              )
            : catFiltered;
          // 3. Sort
          let sorted: Merchant[];
          if (activeFilters.size === 0 && !query) {
            sorted = searched;
          } else if (activeFilters.has('nearby')) {
            sorted = [...searched].sort((a, b) => {
              const dA = getMerchantMiles(a);
              const dB = getMerchantMiles(b);
              if (dA !== null && dB !== null && Math.abs(dA - dB) > 0.01) return dA - dB;
              if (dA !== null && dB === null) return -1;
              if (dA === null && dB !== null) return 1;
              const aZip = userZip && a.zip_code === userZip ? 1 : 0;
              const bZip = userZip && b.zip_code === userZip ? 1 : 0;
              if (aZip !== bZip) return bZip - aZip;
              return a.merchant_name.localeCompare(b.merchant_name);
            });
          } else if (activeFilters.has('online') || activeFilters.has('mobile') || activeFilters.has('notjoined')) {
            sorted = [...searched].sort((a, b) => a.merchant_name.localeCompare(b.merchant_name));
          } else {
            sorted = [...searched].sort((a, b) => {
              const aDate = a.latest_offer_at ? new Date(a.latest_offer_at).getTime() : 0;
              const bDate = b.latest_offer_at ? new Date(b.latest_offer_at).getTime() : 0;
              return bDate - aDate;
            });
          }

          const renderListCards = () => {
            if (merchants.length === 0) return <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem', padding: '1rem 0' }}>Loading merchants...</div>;
            if (sorted.length === 0) return <div style={{ color: isLight ? '#64748B' : 'rgba(255,255,255,0.4)', fontSize: '0.85rem', padding: '1rem 0' }}>{query ? `No merchants found for “${searchQuery}”.` : 'No merchants match this filter.'}</div>;
            return sorted.map((m, i) => {
              const isOnline = m.business_presence === 'online';
              const isMobile = m.business_presence === 'mobile';
              const isHybrid = m.business_presence === 'hybrid';
              const hasOffer = (m.offer_count ?? 0) > 0;
              const cleanWebsite = m.website ? m.website.replace(/^https?:\/\//, '') : null;
              let displayWebsite = null;
              let displayAddress = null;

              if (isOnline) {
                displayWebsite = cleanWebsite || 'Online Store';
              } else {
                displayWebsite = cleanWebsite;
                if (isMobile) {
                  displayAddress = m.store_address || (cleanWebsite ? null : 'Mobile Business');
                } else if (isHybrid) {
                  displayAddress = m.store_address || (cleanWebsite ? null : 'Location TBD');
                } else {
                  displayAddress = m.store_address || 'Location TBD';
                }
              }

              const distLabel = formatDistanceMiles(getMerchantMiles(m));
              const isHovered = hoveredMerchantId === m.id;

              const cardBg = isLight
                ? (hasOffer ? '#F5F3FF' : '#FFFFFF')
                : (hasOffer ? 'rgba(139,92,246,0.06)' : 'rgba(255,255,255,0.03)');

              const cardBorder = isHovered
                ? '1.5px solid #8B5CF6'
                : isLight
                ? (hasOffer ? '1px solid rgba(109,40,217,0.3)' : '1px solid rgba(15,23,42,0.12)')
                : (hasOffer ? '1px solid rgba(139,92,246,0.4)' : '1px solid rgba(255,255,255,0.08)');

              const logoBg = isLight ? '#EDE9FE' : 'rgba(139,92,246,0.18)';
              const logoBorder = isLight ? '1px solid #DDD6FE' : '1px solid rgba(139,92,246,0.3)';

              return (
                <div
                  key={m.id || i}
                  onClick={() => handleJoin(m)}
                  onMouseEnter={() => setHoveredMerchantId(m.id)}
                  onMouseLeave={() => setHoveredMerchantId(null)}
                  style={{ flexShrink: 0, padding: '0.875rem 1rem', background: cardBg, borderRadius: '16px', border: cardBorder, display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', position: 'relative', overflow: 'hidden', boxShadow: isLight ? '0 4px 14px rgba(15,23,42,0.04)' : 'none', transition: 'border-color 0.15s ease' }}
                >
                  {hasOffer && <div style={{ position: 'absolute', top: 0, left: 0, width: '3px', height: '100%', background: 'linear-gradient(180deg,#8B5CF6,#6BC17A)', borderRadius: '3px 0 0 3px' }} />}
                  <div style={{ width: '46px', height: '46px', borderRadius: '12px', background: logoBg, border: logoBorder, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                    {m.logo_url ? (
                      <img
                        src={m.logo_url}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const fallback = e.currentTarget.parentElement?.querySelector('.initials-fallback') as HTMLElement;
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <span
                      className="initials-fallback"
                      style={{
                        display: m.logo_url ? 'none' : 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        height: '100%',
                        fontSize: '15px',
                        fontWeight: 900,
                        color: '#8B5CF6',
                        letterSpacing: '-0.02em',
                        userSelect: 'none'
                      }}
                    >
                      {getMerchantInitials(m.merchant_name)}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', color: isLight ? '#0F172A' : '#fff' }}>{m.merchant_name}</div>
                    {displayWebsite && <div style={{ fontSize: '0.75rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.45)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayWebsite}</div>}
                    {displayAddress && (
                      <div style={{ fontSize: '0.75rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.45)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {displayAddress}
                      </div>
                    )}
                    {hasOffer && m.latest_offer_title && <div style={{ fontSize: '0.75rem', color: isLight ? '#15803D' : '#86EFAC', fontWeight: 700, marginTop: '3px' }}>{m.latest_offer_title}</div>}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                    {m.is_member && <span style={{ fontSize: '0.65rem', fontWeight: 800, color: isLight ? '#15803D' : '#86EFAC', background: isLight ? '#DCFCE7' : 'rgba(107,193,122,0.15)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(139,193,122,0.3)', borderRadius: '6px', padding: '2px 7px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}><IconCheckCircle size={10} color={isLight ? '#15803D' : '#86EFAC'} /> Member</span>}
                    {hasOffer && <span style={{ fontSize: '0.65rem', fontWeight: 800, color: isLight ? '#6D28D9' : '#C4B5FD', background: isLight ? '#F3E8FF' : 'rgba(139,92,246,0.2)', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.4)', borderRadius: '6px', padding: '2px 7px' }}>{m.offer_count} offer{(m.offer_count ?? 0) > 1 ? 's' : ''}</span>}
                    {distLabel ? (
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, color: isLight ? '#475569' : 'rgba(255,255,255,0.75)', background: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.07)', border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.14)', borderRadius: '6px', padding: '2px 7px', whiteSpace: 'nowrap' }}>
                        {distLabel}
                      </span>
                    ) : (
                      <span style={{ color: isLight ? '#94A3B8' : 'rgba(255,255,255,0.3)', fontSize: '0.8rem' }}>›</span>
                    )}
                  </div>
                </div>
              );
            });
          };

          // Map Mode on Portrait / Compact Mobile: Full Map View
          if (viewMode === 'map' && !isWideViewport) {
            return (
              <MerchantsMapView
                merchants={sorted}
                isLight={isLight}
                userCoords={effectiveUserCoords}
                hasActualGps={!!gpsCoords}
                onRequestGps={() => requestUserGps(true)}
                onOpenMerchant={(m) => handleJoin(m)}
                onSwitchToList={() => applyUserViewChoice('list', false)}
                isOnlineFilterOnly={activeFilters.has('online')}
                hasActiveSearch={!!query}
                height={showFilters
                  ? 'max(300px, calc(100dvh - var(--safe-top, 44px) - var(--safe-bottom, 0px) - 300px))'
                  : 'max(320px, calc(100dvh - var(--safe-top, 44px) - var(--safe-bottom, 0px) - 172px))'}
              />
            );
          }

          // Map Mode on Wide Screens (Duo, Desktop, Tablets & Regular Landscape Phones): 50/50 Split View or Full App-Width Map
          if (viewMode === 'map' && isWideViewport) {
            const wideMapHeight = showTopCarousel
              ? (showFilters
                  ? 'max(300px, calc(100dvh - var(--safe-top, 12px) - var(--safe-bottom, 0px) - 540px))'
                  : 'max(330px, calc(100dvh - var(--safe-top, 12px) - var(--safe-bottom, 0px) - 450px))')
              : (showFilters
                  ? 'max(300px, calc(100dvh - var(--safe-top, 12px) - var(--safe-bottom, 0px) - 250px))'
                  : 'max(330px, calc(100dvh - var(--safe-top, 12px) - var(--safe-bottom, 0px) - 140px))');
            return (
              <div style={{ display: 'grid', gridTemplateColumns: isMapExpanded ? '1fr' : '1fr 1fr', gap: '1rem', alignItems: 'start' }}>
                <div style={{ display: isMapExpanded ? 'none' : 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: wideMapHeight, overflowY: 'auto', WebkitOverflowScrolling: 'touch', paddingRight: '4px', paddingBottom: '3.5rem' }}>
                  {renderListCards()}
                </div>
                <div style={{ position: 'sticky', top: '12px' }}>
                  <MerchantsMapView
                    merchants={sorted}
                    isLight={isLight}
                    userCoords={effectiveUserCoords}
                    hasActualGps={!!gpsCoords}
                    onRequestGps={() => requestUserGps(true)}
                    onOpenMerchant={(m) => handleJoin(m)}
                    onSwitchToList={() => applyUserViewChoice('list', false)}
                    isOnlineFilterOnly={activeFilters.has('online')}
                    hasActiveSearch={!!query}
                    hoveredMerchantId={hoveredMerchantId}
                    onHoverMerchant={setHoveredMerchantId}
                    height={wideMapHeight}
                    allowFullPage={true}
                    isFullPage={isMapExpanded}
                    onToggleFullPage={() => applyUserViewChoice('map', !isMapExpanded)}
                  />
                </div>
              </div>
            );
          }

          // Default List Mode
          return (
            <div className="duo-feed-grid">
              {renderListCards()}
            </div>
          );
        })()}
      </div>
        </>
      )}

      {/* Merchant Detail Modal */}
      {joinModal && (() => {
        const isOnline = joinModal.business_presence === 'online';
        const isHybrid = joinModal.business_presence === 'hybrid';
        const isMobile = joinModal.business_presence === 'mobile';
        const mapsUrl = joinModal.store_address && !isOnline && !isMobile
          ? (platform === 'android'
            ? `https://maps.google.com/maps?q=${encodeURIComponent(joinModal.store_address)}`
            : `maps://maps.apple.com/?q=${encodeURIComponent(joinModal.store_address)}`)
          : null;
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1050, background: isLight ? 'rgba(15,23,42,0.6)' : 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontFamily: 'Outfit, sans-serif' }}>
            <div ref={modalScrollRef} style={{ width: '100%', maxWidth: '620px', background: isLight ? '#FFFFFF' : 'linear-gradient(180deg, #1E1B4B 0%, #0F172A 100%)', borderRadius: '24px 24px 0 0', padding: '2rem 1.5rem calc(2rem + env(safe-area-inset-bottom, 0px))', border: isLight ? '1px solid rgba(15,23,42,0.14)' : '1px solid rgba(139,92,246,0.3)', borderBottom: 'none', maxHeight: '85vh', overflowY: 'auto', boxShadow: isLight ? '0 -10px 40px rgba(15,23,42,0.15)' : 'none', margin: '0 auto' }}>

              {/* Header row */}
              {joinState !== 'loading' && joinState !== 'success' && joinState !== 'error' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: isLight ? '#F3E8FF' : 'rgba(139,92,246,0.22)', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                    {joinModal.logo_url ? (
                      <img
                        src={joinModal.logo_url}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const fallback = e.currentTarget.parentElement?.querySelector('.initials-fallback') as HTMLElement;
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <span
                      className="initials-fallback"
                      style={{
                        display: joinModal.logo_url ? 'none' : 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        height: '100%',
                        fontSize: '18px',
                        fontWeight: 900,
                        color: '#8B5CF6',
                        letterSpacing: '-0.02em',
                        userSelect: 'none'
                      }}
                    >
                      {getMerchantInitials(joinModal.merchant_name)}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: isLight ? '#0F172A' : '#fff' }}>{joinModal.merchant_name}</div>
                    {(isOnline || isHybrid || isMobile) && joinModal.website && (() => {
                      const attributedUrl = buildAttributedUrl(joinModal.website, 'app_merchant_modal', 'official_website');
                      return (
                        <div onClick={() => { trackOutboundClick(joinModal.id, 'website', attributedUrl, 'app_merchant_modal', platform); window.open(attributedUrl, '_blank'); }} style={{ fontSize: '0.78rem', color: isLight ? '#6D28D9' : '#8B5CF6', marginTop: '3px', cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <IconGlobe size={13} /> {joinModal.website.replace(/^https?:\/\//, '')}
                        </div>
                      );
                    })()}
                    {!isOnline && joinModal.store_address && (
                      isMobile
                        ? <div style={{ fontSize: '0.78rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', marginTop: '3px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}><IconMapPin size={13} /> {joinModal.store_address}</div>
                        : <div onClick={() => { if (mapsUrl) { trackOutboundClick(joinModal.id, 'map_directions', mapsUrl, 'app_merchant_modal', platform); window.open(mapsUrl, '_blank'); } }} style={{ fontSize: '0.78rem', color: isLight ? '#6D28D9' : '#8B5CF6', marginTop: '3px', cursor: mapsUrl ? 'pointer' : 'default', textDecoration: mapsUrl ? 'underline' : 'none', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}><IconMapPin size={13} /> {joinModal.store_address}</div>
                    )}
                    {joinModal.discount && <div style={{ fontSize: '0.75rem', color: isLight ? '#15803D' : '#86EFAC', marginTop: '2px', fontWeight: 700 }}>{joinModal.discount}</div>}
                    {(joinModal.public_phone || joinModal.public_email) && (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '3px', fontSize: '0.76rem', fontWeight: 600 }}>
                        {joinModal.public_phone && (
                          <a href={`tel:${joinModal.public_phone.replace(/\D/g, '')}`} onClick={() => trackOutboundClick(joinModal.id, 'phone', 'tel:' + joinModal.public_phone, 'app_merchant_modal', platform)} style={{ color: isLight ? '#0D9488' : '#2DD4BF', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <IconPhone size={13} /> {joinModal.public_phone}
                          </a>
                        )}
                        {joinModal.public_phone && joinModal.public_email && <span style={{ color: isLight ? '#94A3B8' : 'rgba(255,255,255,0.3)' }}>•</span>}
                        {joinModal.public_email && (
                          <a href={`mailto:${joinModal.public_email}`} onClick={() => trackOutboundClick(joinModal.id, 'email', 'mailto:' + joinModal.public_email, 'app_merchant_modal', platform)} style={{ color: isLight ? '#4F46E5' : '#818CF8', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <IconMail size={13} /> {joinModal.public_email}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  <button onClick={() => setJoinModal(null)} style={{ background: 'none', border: 'none', color: isLight ? '#64748B' : 'rgba(255,255,255,0.4)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <IconX size={20} />
                  </button>
                </div>
              )}

              {/* Order / Review links */}
              {(joinModal.review_url || joinModal.order_url) && joinState !== 'loading' && joinState !== 'success' && joinState !== 'error' && (
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                  {joinModal.order_url && (() => {
                    const attributedOrder = buildAttributedUrl(joinModal.order_url, 'app_merchant_modal', 'order_booking');
                    return (
                      <button
                        onClick={() => {
                          trackOutboundClick(joinModal.id, 'order', attributedOrder, 'app_merchant_modal', platform);
                          window.open(attributedOrder, '_blank');
                        }}
                        style={{ padding: '0.4rem 0.85rem', background: isLight ? '#DCFCE7' : 'rgba(107,193,122,0.1)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(107,193,122,0.3)', borderRadius: '20px', color: isLight ? '#15803D' : '#86EFAC', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <IconCart size={14} /> Order / Book Now
                      </button>
                    );
                  })()}
                  {joinModal.review_url && (() => {
                    const attributedReview = buildAttributedUrl(joinModal.review_url, 'app_merchant_modal', 'review_social');
                    return (
                      <button
                        onClick={() => {
                          trackOutboundClick(joinModal.id, 'review_social', attributedReview, 'app_merchant_modal', platform);
                          window.open(attributedReview, '_blank');
                        }}
                        style={{ padding: '0.4rem 0.85rem', background: isLight ? '#FEF3C7' : 'rgba(250,204,21,0.1)', border: isLight ? '1px solid #FDE68A' : '1px solid rgba(250,204,21,0.3)', borderRadius: '20px', color: isLight ? '#78350F' : '#FDE68A', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <IconStar size={14} /> {getReviewSocialBtnLabel(joinModal.review_url, joinModal.rating_platform, joinModal.rating_score, true)}
                      </button>
                    );
                  })()}
                </div>
              )}

              {joinState === 'confirm' && !joinModal.is_member && (
                <>
                  <div style={{ padding: '0.875rem 1rem', background: isLight ? '#DCFCE7' : 'rgba(59,154,82,0.1)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(107,193,122,0.3)', borderRadius: '14px', marginBottom: '1.25rem' }}>
                    <p style={{ margin: 0, fontSize: '0.77rem', color: isLight ? '#15803D' : '#fff', lineHeight: 1.65, fontWeight: 600 }}>
                      By joining <strong>{joinModal.merchant_name}</strong>&apos;s member list, you consent to receive promotional emails and notifications.{' '}
                      <button
                        onClick={() => window.open('https://www.perkfinity.net/privacy-policy', '_system')}
                        style={{ background: 'none', border: 'none', padding: 0, color: isLight ? '#15803D' : '#86EFAC', fontWeight: 800, fontSize: '0.77rem', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
                      >Privacy Policy</button>{' '}&amp;{' '}
                      <button
                        onClick={() => window.open('https://www.perkfinity.net/terms-of-use', '_system')}
                        style={{ background: 'none', border: 'none', padding: 0, color: isLight ? '#15803D' : '#86EFAC', fontWeight: 800, fontSize: '0.77rem', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
                      >Terms of Use</button>.
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <button onClick={confirmJoin} style={{ padding: '1rem', background: isLight ? '#6D28D9' : 'linear-gradient(135deg, #8B5CF6, #6D28D9)', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                      <IconHandshake size={20} /> Join Member List
                    </button>
                    <button onClick={() => setJoinModal(null)} style={{ padding: '0.75rem', background: 'none', border: isLight ? '1px solid rgba(15,23,42,0.15)' : '1px solid rgba(255,255,255,0.15)', borderRadius: '16px', color: isLight ? '#64748B' : 'rgba(255,255,255,0.55)', fontSize: '0.9rem', cursor: 'pointer', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>Cancel</button>
                  </div>
                </>
              )}

              {/* Member — unified offers list (physical, mobile, online) */}
              {joinState === 'confirm' && joinModal.is_member && (
                <>
                  {campaignsLoading ? (
                    <div style={{ textAlign: 'center', padding: '1.5rem 0', color: isLight ? '#64748B' : 'rgba(255,255,255,0.45)', fontSize: '0.85rem' }}>Loading offers...</div>
                  ) : merchantCampaigns.length === 0 ? (
                    <div style={{ padding: '0.875rem 1rem', background: isLight ? '#DCFCE7' : 'rgba(107,193,122,0.08)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(107,193,122,0.2)', borderRadius: '14px', marginBottom: '1rem' }}>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: isLight ? '#15803D' : 'rgba(255,255,255,0.6)', lineHeight: 1.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <IconCheckCircle size={16} /> {(isOnline || isHybrid) ? 'You\'re a member! No active offers right now. Check back soon.' : 'You\'re a member! No active offers right now. Visit the store for future perks.'}
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.6rem 0.75rem', background: isLight ? '#F3E8FF' : 'rgba(139,92,246,0.08)', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.2)', borderRadius: '10px', marginBottom: '0.25rem' }}>
                        <IconLightbulb size={16} color={isLight ? '#6D28D9' : '#C4B5FD'} style={{ marginTop: '2px' }} />
                        <p style={{ margin: 0, fontSize: '0.74rem', color: isLight ? '#6D28D9' : 'rgba(210,195,255,0.9)', lineHeight: 1.6, fontWeight: 600 }}>
                          Copy for online checkout<br />Scan in-store QR for in-person use.
                        </p>
                      </div>
                      {merchantCampaigns.map(offer => {
                        const isRevealed = !!revealedCodes[offer.campaign_id];
                        const isRevealingThis = revealingId === offer.campaign_id;
                        const copyLabel = copyLabels[offer.campaign_id] || 'Copy Again';
                        return (
                          <div key={offer.campaign_id} style={{ padding: '0.875rem 1rem', background: isLight ? '#F8FAFC' : 'rgba(139,92,246,0.08)', border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(139,92,246,0.25)', borderRadius: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: isLight ? '#0F172A' : '#fff', flex: 1 }}>{offer.title}</div>
                              {offer.end_at && (
                                <div style={{ fontSize: '0.65rem', color: isLight ? '#64748B' : 'rgba(255,255,255,0.4)', marginLeft: '0.5rem', flexShrink: 0, fontWeight: 600 }}>
                                  Exp {new Date(offer.end_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </div>
                              )}
                            </div>
                            {(isOnline || isHybrid) ? (
                              isRevealed ? (
                                <div style={{ background: isLight ? '#F3E8FF' : 'rgba(139,92,246,0.15)', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.4)', borderRadius: '10px', padding: '10px' }}>
                                  <div style={{ fontSize: '0.6rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', fontWeight: 700, marginBottom: '3px' }}>YOUR DISCOUNT CODE</div>
                                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: isLight ? '#6D28D9' : '#C4B5FD', fontFamily: 'monospace', letterSpacing: '2px' }}>{revealedCodes[offer.campaign_id]}</div>
                                  <div style={{ fontSize: '0.6rem', color: isLight ? '#64748B' : 'rgba(255,255,255,0.4)', marginTop: '2px' }}>Auto-copied</div>
                                  <button onClick={async () => { try { await navigator.clipboard.writeText(revealedCodes[offer.campaign_id]); setCopyLabels(prev => ({ ...prev, [offer.campaign_id]: 'Copied!' })); setTimeout(() => setCopyLabels(prev => ({ ...prev, [offer.campaign_id]: 'Copy Again' })), 2500); } catch { /* ignore */ } }} style={{ marginTop: '6px', padding: '4px 12px', background: isLight ? '#6D28D9' : 'rgba(139,92,246,0.3)', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>{copyLabel}</button>
                                </div>
                              ) : (
                                <button disabled={isRevealingThis} onClick={async () => {
                                  setRevealingId(offer.campaign_id);
                                  try {
                                    const json = await fetchApi('/redemptions/claim', { method: 'POST', body: JSON.stringify({ campaign_id: offer.campaign_id }) });
                                    const code = json.data?.promo_code || '';
                                    setRevealedCodes(prev => ({ ...prev, [offer.campaign_id]: code }));
                                    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
                                  } catch (err: unknown) {
                                    const msg = err instanceof Error ? err.message : String(err);
                                    setJoinError(`Reveal failed: ${msg}`);
                                    setJoinState('error');
                                  }
                                  setRevealingId(null);
                                }} style={{ width: '100%', padding: '0.75rem', background: isRevealingThis ? (isLight ? '#E2E8F0' : 'rgba(139,92,246,0.3)') : (isLight ? '#6D28D9' : 'linear-gradient(135deg, #8B5CF6, #6D28D9)'), border: 'none', borderRadius: '10px', color: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: isRevealingThis ? 'default' : 'pointer', fontFamily: 'Outfit, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                  {isRevealingThis ? '...' : <><IconShoppingBag size={16} /> Reveal & Copy Code</>}
                                </button>
                              )
                            ) : (
                              <div style={{ fontSize: '0.75rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', lineHeight: 1.4, fontWeight: 500, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {isMobile ? <IconTruck size={14} /> : <IconSmartphone size={14} />}
                                {isMobile ? 'Find us and scan the QR code to activate this perk.' : 'Visit the store and scan the QR code to activate this perk.'}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <button onClick={() => setJoinModal(null)} style={{ width: '100%', padding: '0.75rem', background: 'none', border: isLight ? '1px solid rgba(15,23,42,0.15)' : '1px solid rgba(255,255,255,0.15)', borderRadius: '16px', color: isLight ? '#64748B' : 'rgba(255,255,255,0.55)', fontSize: '0.9rem', cursor: 'pointer', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>Close</button>
                </>
              )}

              {joinState === 'loading' && <div style={{ textAlign: 'center', padding: '2.5rem 0' }}><div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}><IconClock size={36} color={isLight ? '#6D28D9' : '#8B5CF6'} /></div><p style={{ color: isLight ? '#475569' : 'rgba(255,255,255,0.6)', margin: 0 }}>Joining member list...</p></div>}

              {joinState === 'success' && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.1rem' }}>
                  <IconPartyPopper size={48} color={isLight ? '#15803D' : '#86EFAC'} />
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: isLight ? '#15803D' : '#86EFAC' }}>You&apos;re on the list!</div>
                  <div style={{ padding: '1rem 1.25rem', background: isLight ? '#FEF3C7' : 'rgba(251,191,36,0.1)', border: isLight ? '2px solid #FDE68A' : '2px solid rgba(251,191,36,0.45)', borderRadius: '16px', width: '100%', boxSizing: 'border-box' as const }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: isLight ? '#78350F' : '#FDE68A', lineHeight: 1.65 }}>
                      {(isOnline || isHybrid)
                        ? "You'll receive offers via app notifications. Open Perkfinity when you get a new offer to reveal and copy your discount code!"
                        : isMobile
                          ? 'Find us and scan the QR code to activate your perks. You are signed up and will start receiving offers!'
                          : 'Visit the store and scan their QR code to activate your perks. You are signed up and will start receiving offers!'}
                    </p>
                  </div>
                  <button onClick={() => setJoinModal(null)} style={{ width: '100%', padding: '1rem', background: isLight ? '#15803D' : 'linear-gradient(135deg, #6BC17A, #3B9A52)', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconCheckCircle size={20} /> Done
                  </button>
                </div>
              )}

              {joinState === 'error' && (() => {
                const isCapError = joinError.toLowerCase().includes('capacity');
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                    {isCapError ? <IconBan size={40} color="#DC2626" /> : <IconAlertTriangle size={40} color="#F59E0B" />}
                    <p style={{ color: isLight ? '#DC2626' : '#FCA5A5', fontSize: '0.9rem', margin: 0, textAlign: 'center', fontWeight: 600 }}>{joinError}</p>
                    <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
                      {!isCapError && (
                        <button onClick={confirmJoin} style={{ flex: 1, padding: '0.875rem', background: isLight ? '#6D28D9' : '#8B5CF6', border: 'none', borderRadius: '14px', color: '#fff', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>Try Again</button>
                      )}
                      <button onClick={() => setJoinModal(null)} style={{ flex: 1, padding: '0.875rem', background: isCapError ? (isLight ? '#6D28D9' : '#8B5CF6') : 'none', border: isCapError ? 'none' : (isLight ? '1px solid rgba(15,23,42,0.2)' : '1px solid rgba(255,255,255,0.2)'), borderRadius: '14px', color: isCapError ? '#fff' : (isLight ? '#0F172A' : '#fff'), fontSize: '0.9rem', cursor: 'pointer', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>{isCapError ? 'Got It' : 'Cancel'}</button>
                    </div>
                  </div>
                );
              })()}

            </div>
          </div>
        );
      })()}

      {/* Full Page VIP Takeover Modal Overlay */}
      {fullPageTakeoverMerchant && (() => {
        const m = fullPageTakeoverMerchant;
        const bannerUrl = m.promo_banner_url || m.cover_photo_url;
        const ratingPlatform = m.rating_platform || 'Google';
        const ratingCountStr = m.rating_count ? ` (${m.rating_count})` : '';
        const fullAddr = m.store_address || [m.address_line1 || (m as any).address, (m as any).city, (m as any).state, m.zip_code].filter(Boolean).join(', ');

        const reviewBtnLabel = getReviewSocialBtnLabel(m.review_url, m.rating_platform, m.rating_score, false);
        const attributedOrderUrl = buildAttributedUrl(m.order_url, 'app_vip_takeover', 'order_booking');
        const attributedReviewUrl = buildAttributedUrl(m.review_url, 'app_vip_takeover', 'review_social');
        const attributedWebsiteUrl = buildAttributedUrl(m.website, 'app_vip_takeover', 'official_website');

        return (
          <div style={{ position: 'fixed', inset: 0, background: isLight ? '#F8FAFC' : '#0F172A', zIndex: 99999, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: 'Outfit, sans-serif', color: isLight ? '#0F172A' : '#F8FAFC' }}>
            <div style={{ width: '100%', maxWidth: '720px', minHeight: '100vh', display: 'flex', flexDirection: 'column', margin: '0 auto', background: isLight ? '#F8FAFC' : '#0F172A' }}>
              {/* Header Image & Top Close Button */}
            <div style={{ position: 'relative', width: '100%', height: '240px', minHeight: '240px', flexShrink: 0, backgroundColor: isLight ? '#E2E8F0' : '#1E293B', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, background: isLight ? 'linear-gradient(135deg, #F3E8FF 0%, #DCFCE7 100%)' : 'linear-gradient(135deg, #311C87 0%, #1E1B4B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                {m.logo_url ? (
                  <img src={m.logo_url} style={{ maxHeight: '80px', maxWidth: '80%', objectFit: 'contain' }} alt="" />
                ) : (
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: isLight ? '#0F172A' : '#FFFFFF', textAlign: 'center' }}>
                    {(m as any).business_name || m.merchant_name || 'Brand'}
                  </span>
                )}
              </div>
              {bannerUrl && (
                <img 
                  src={bannerUrl} 
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} 
                  alt="" 
                  onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                />
              )}
              {/* Top Left: Sponsored Pill */}
              <div style={{ position: 'absolute', top: 'calc(18px + env(safe-area-inset-top, 44px))', left: '16px', zIndex: 10 }}>
                <span style={{ background: 'rgba(0, 0, 0, 0.55)', color: 'rgba(255, 255, 255, 0.92)', border: '1px solid rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', padding: '3px 10px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.02em', display: 'inline-block', boxShadow: '0 2px 8px rgba(0,0,0,0.25)' }}>
                  Sponsored
                </span>
              </div>
              <button 
                onClick={() => setFullPageTakeoverMerchant(null)} 
                style={{ position: 'absolute', top: 'calc(12px + env(safe-area-inset-top, 44px))', right: '16px', background: isLight ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.85)', border: isLight ? '1px solid rgba(15,23,42,0.1)' : '1px solid rgba(255,255,255,0.2)', color: isLight ? '#0F172A' : '#fff', width: '44px', height: '44px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)', boxShadow: '0 4px 12px rgba(0,0,0,0.2)', zIndex: 10 }}
              >
                <IconX size={22} />
              </button>
            </div>

            {/* Content Body */}
            <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Title & Star Rating */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: isLight ? '#0F172A' : '#FFFFFF' }}>{m.merchant_name || (m as any).business_name || 'Brand'}</h1>
                  <span style={{ background: isLight ? '#6D28D9' : '#8B5CF6', color: '#FFF', fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '6px', textTransform: 'uppercase' }}>VIP</span>
                </div>
                {m.rating_score && (
                  m.review_url ? (
                    <a href={attributedReviewUrl} onClick={() => trackOutboundClick(m.id, 'review_social', attributedReviewUrl, 'app_vip_takeover', platform)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#FEF3C7', color: '#78350F', padding: '4px 10px', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 700, marginTop: '4px', textDecoration: 'none' }}>
                      <IconStar size={14} /> {m.rating_score} on {ratingPlatform}{ratingCountStr} ↗
                    </a>
                  ) : (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#FEF3C7', color: '#78350F', padding: '4px 10px', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 700, marginTop: '4px' }}>
                      <IconStar size={14} /> {m.rating_score} on {ratingPlatform}{ratingCountStr}
                    </div>
                  )
                )}
              </div>

              {/* Business Promotional Description */}
              {m.promo_description && (
                <div style={{ background: isLight ? '#FFFFFF' : 'rgba(255,255,255,0.05)', borderLeft: isLight ? '4px solid #6D28D9' : '4px solid #8B5CF6', borderTop: isLight ? '1px solid rgba(15,23,42,0.1)' : 'none', borderRight: isLight ? '1px solid rgba(15,23,42,0.1)' : 'none', borderBottom: isLight ? '1px solid rgba(15,23,42,0.1)' : 'none', borderRadius: '12px', padding: '1rem', fontSize: '0.9rem', color: isLight ? '#334155' : '#E2E8F0', lineHeight: 1.6, maxHeight: '300px', overflowY: 'auto', fontWeight: 500 }}>
                  <strong style={{ color: isLight ? '#6D28D9' : '#C4B5FD', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', fontWeight: 800 }}>
                    <IconEdit size={14} /> About this Store & Offer:
                  </strong>
                  {m.promo_description}
                </div>
              )}

              {/* Offer Highlight — preview for non-members */}
              {!m.is_member && (
                <div style={{ background: isLight ? '#F3E8FF' : 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(49,28,135,0.25))', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.3)', borderRadius: '16px', padding: '1.25rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: isLight ? '#6D28D9' : '#C4B5FD', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <IconTag size={13} /> Exclusive Perk
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: isLight ? '#0F172A' : '#FFF' }}>{(m as any).welcome_offer_text || m.latest_offer_title || 'Exclusive Member Offer'}</h3>
                </div>
              )}

              {/* Member Status & Interactivity (Join List / Reveal Code) */}
              {!m.is_member ? (
                <div>
                  <div style={{ padding: '0.875rem 1rem', background: isLight ? '#DCFCE7' : 'rgba(59,154,82,0.1)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(107,193,122,0.3)', borderRadius: '14px', marginBottom: '0.75rem' }}>
                    <p style={{ margin: 0, fontSize: '0.77rem', color: isLight ? '#15803D' : '#fff', lineHeight: 1.65, fontWeight: 600 }}>
                      By joining <strong>{m.merchant_name || (m as any).business_name}</strong>&apos;s member list, you consent to receive promotional emails and notifications.{' '}
                      <button
                        onClick={() => window.open('https://www.perkfinity.net/privacy-policy', '_system')}
                        style={{ background: 'none', border: 'none', padding: 0, color: isLight ? '#15803D' : '#86EFAC', fontWeight: 800, fontSize: '0.77rem', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
                      >Privacy Policy</button>{' '}&amp;{' '}
                      <button
                        onClick={() => window.open('https://www.perkfinity.net/terms-of-use', '_system')}
                        style={{ background: 'none', border: 'none', padding: 0, color: isLight ? '#15803D' : '#86EFAC', fontWeight: 800, fontSize: '0.77rem', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
                      >Terms of Use</button>.
                    </p>
                  </div>
                  <button onClick={confirmJoin} style={{ width: '100%', padding: '1rem', background: isLight ? '#6D28D9' : 'linear-gradient(135deg, #8B5CF6, #6D28D9)', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconHandshake size={20} /> Join Member List
                  </button>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: isLight ? '#15803D' : '#86EFAC', background: isLight ? '#DCFCE7' : 'rgba(107,193,122,0.15)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(107,193,122,0.3)', borderRadius: '8px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <IconCheckCircle size={12} /> Active Member
                    </span>
                  </div>
                  {campaignsLoading ? (
                    <div style={{ textAlign: 'center', padding: '1rem 0', color: isLight ? '#64748B' : 'rgba(255,255,255,0.45)', fontSize: '0.85rem' }}>Loading offers...</div>
                  ) : merchantCampaigns.length === 0 ? (
                    <div style={{ padding: '0.875rem 1rem', background: isLight ? '#DCFCE7' : 'rgba(107,193,122,0.08)', border: isLight ? '1px solid #86EFAC' : '1px solid rgba(107,193,122,0.2)', borderRadius: '14px' }}>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: isLight ? '#15803D' : 'rgba(255,255,255,0.6)', lineHeight: 1.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <IconCheckCircle size={14} /> You&apos;re a member! Check back soon for new exclusive offers.
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.6rem 0.75rem', background: isLight ? '#F3E8FF' : 'rgba(139,92,246,0.08)', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.2)', borderRadius: '10px' }}>
                        <IconLightbulb size={16} color={isLight ? '#6D28D9' : '#C4B5FD'} style={{ marginTop: '2px' }} />
                        <p style={{ margin: 0, fontSize: '0.74rem', color: isLight ? '#6D28D9' : 'rgba(210,195,255,0.9)', lineHeight: 1.6, fontWeight: 600 }}>
                          Tap Reveal &amp; Copy Code for online checkout or in-person use.
                        </p>
                      </div>
                      {merchantCampaigns.map(offer => {
                        const isRevealed = !!revealedCodes[offer.campaign_id];
                        const isRevealingThis = revealingId === offer.campaign_id;
                        const copyLabel = copyLabels[offer.campaign_id] || 'Copy Again';
                        const isOnlineOrHybrid = m.business_presence === 'online' || m.business_presence === 'hybrid';
                        return (
                          <div key={offer.campaign_id} style={{ padding: '0.875rem 1rem', background: isLight ? '#F8FAFC' : 'rgba(139,92,246,0.08)', border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(139,92,246,0.25)', borderRadius: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: isLight ? '#0F172A' : '#fff', flex: 1 }}>{offer.title}</div>
                              {offer.end_at && (
                                <div style={{ fontSize: '0.65rem', color: isLight ? '#64748B' : 'rgba(255,255,255,0.4)', marginLeft: '0.5rem', flexShrink: 0, fontWeight: 600 }}>
                                  Exp {new Date(offer.end_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </div>
                              )}
                            </div>
                            {isOnlineOrHybrid ? (
                              isRevealed ? (
                                <div style={{ background: isLight ? '#F3E8FF' : 'rgba(139,92,246,0.15)', border: isLight ? '1px solid #D8B4FE' : '1px solid rgba(139,92,246,0.4)', borderRadius: '10px', padding: '10px' }}>
                                  <div style={{ fontSize: '0.6rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', fontWeight: 700, marginBottom: '3px' }}>YOUR DISCOUNT CODE</div>
                                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: isLight ? '#6D28D9' : '#C4B5FD', fontFamily: 'monospace', letterSpacing: '2px' }}>{revealedCodes[offer.campaign_id]}</div>
                                  <div style={{ fontSize: '0.6rem', color: isLight ? '#64748B' : 'rgba(255,255,255,0.4)', marginTop: '2px' }}>Auto-copied</div>
                                  <button onClick={async () => { try { await navigator.clipboard.writeText(revealedCodes[offer.campaign_id]); setCopyLabels(prev => ({ ...prev, [offer.campaign_id]: 'Copied!' })); setTimeout(() => setCopyLabels(prev => ({ ...prev, [offer.campaign_id]: 'Copy Again' })), 2500); } catch { /* ignore */ } }} style={{ marginTop: '6px', padding: '4px 12px', background: isLight ? '#6D28D9' : 'rgba(139,92,246,0.3)', border: 'none', borderRadius: '8px', color: '#FFFFFF', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>{copyLabel}</button>
                                </div>
                              ) : (
                                <button disabled={isRevealingThis} onClick={async () => {
                                  setRevealingId(offer.campaign_id);
                                  try {
                                    const json = await fetchApi('/redemptions/claim', { method: 'POST', body: JSON.stringify({ campaign_id: offer.campaign_id }) });
                                    const code = json.data?.promo_code || '';
                                    setRevealedCodes(prev => ({ ...prev, [offer.campaign_id]: code }));
                                    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
                                  } catch (err: unknown) {
                                    const msg = err instanceof Error ? err.message : String(err);
                                    setJoinError(`Reveal failed: ${msg}`);
                                    setJoinState('error');
                                  }
                                  setRevealingId(null);
                                }} style={{ width: '100%', padding: '0.75rem', background: isRevealingThis ? (isLight ? '#E2E8F0' : 'rgba(139,92,246,0.3)') : (isLight ? '#6D28D9' : 'linear-gradient(135deg, #8B5CF6, #6D28D9)'), border: 'none', borderRadius: '10px', color: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: isRevealingThis ? 'default' : 'pointer', fontFamily: 'Outfit, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                  {isRevealingThis ? '...' : <><IconShoppingBag size={16} /> Reveal & Copy Code</>}
                                </button>
                              )
                            ) : (
                              <div style={{ fontSize: '0.75rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', lineHeight: 1.4, fontWeight: 500 }}>Visit the store to redeem this exclusive member perk.</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Direct Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {m.order_url && (
                  <a href={attributedOrderUrl} onClick={() => trackOutboundClick(m.id, 'order', attributedOrderUrl, 'app_vip_takeover', platform)} target="_blank" rel="noopener noreferrer" style={{ background: '#16A34A', color: '#fff', padding: '0.9rem', borderRadius: '12px', textAlign: 'center', fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconCart size={16} /> Order / Book Now
                  </a>
                )}
                {m.review_url && (
                  <a href={attributedReviewUrl} onClick={() => trackOutboundClick(m.id, 'review_social', attributedReviewUrl, 'app_vip_takeover', platform)} target="_blank" rel="noopener noreferrer" style={{ background: '#3B82F6', color: '#fff', padding: '0.9rem', borderRadius: '12px', textAlign: 'center', fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconStar size={16} /> {reviewBtnLabel}
                  </a>
                )}
                {m.website && (
                  <a href={attributedWebsiteUrl} onClick={() => trackOutboundClick(m.id, 'website', attributedWebsiteUrl, 'app_vip_takeover', platform)} target="_blank" rel="noopener noreferrer" style={{ background: '#64748B', color: '#fff', padding: '0.9rem', borderRadius: '12px', textAlign: 'center', fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconGlobe size={16} /> Official Website
                  </a>
                )}
                {m.public_phone && (
                  <a href={`tel:${m.public_phone.replace(/\D/g, '')}`} onClick={() => trackOutboundClick(m.id, 'phone', 'tel:' + m.public_phone, 'app_vip_takeover', platform)} style={{ background: '#0D9488', color: '#fff', padding: '0.9rem', borderRadius: '12px', textAlign: 'center', fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconPhone size={16} /> Call Business
                  </a>
                )}
                {m.public_email && (
                  <a href={`mailto:${m.public_email}`} onClick={() => trackOutboundClick(m.id, 'email', 'mailto:' + m.public_email, 'app_vip_takeover', platform)} style={{ background: '#4F46E5', color: '#fff', padding: '0.9rem', borderRadius: '12px', textAlign: 'center', fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <IconMail size={16} /> Email Business
                  </a>
                )}
              </div>

              {/* Where to Redeem Map Embed / Card */}
              <div style={{ background: isLight ? '#FFFFFF' : 'rgba(255,255,255,0.03)', border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.08)', borderRadius: '16px', padding: '1rem', boxShadow: isLight ? '0 4px 16px rgba(15,23,42,0.05)' : 'none' }}>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: isLight ? '#0F172A' : '#F1F5F9', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <IconMapPin size={16} /> Where To Redeem
                </div>
                {fullAddr && fullAddr !== 'Online Only' && m.business_presence !== 'online' && fullAddr.trim() !== '' ? (
                  <>
                    <div onClick={() => handleMapClick(fullAddr, m.id)} style={{ borderRadius: '10px', overflow: 'hidden', border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.1)', height: '160px', position: 'relative', cursor: 'pointer' }}>
                      <iframe width="100%" height="160" frameBorder="0" style={{ border: 0, pointerEvents: 'none' }} src={`https://maps.google.com/maps?q=${encodeURIComponent(fullAddr)}&t=&z=14&ie=UTF8&iwloc=&output=embed`} allowFullScreen />
                    </div>
                    <div onClick={() => handleMapClick(fullAddr, m.id)} style={{ fontSize: '0.8rem', color: isLight ? '#475569' : '#94A3B8', marginTop: '6px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                      <IconMapPin size={14} /> {fullAddr}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: '0.85rem', color: isLight ? '#475569' : '#94A3B8', textAlign: 'center', padding: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                    <IconGlobe size={15} /> Online Store — Available Nationwide
                  </div>
                )}
              </div>

              {/* Option 3: Bottom Dismissal Button */}
              <button 
                onClick={() => setFullPageTakeoverMerchant(null)} 
                style={{
                  width: '100%',
                  padding: '0.9rem',
                  background: 'none',
                  border: isLight ? '1px solid rgba(15,23,42,0.18)' : '1px solid rgba(255,255,255,0.18)',
                  borderRadius: '16px',
                  color: isLight ? '#64748B' : 'rgba(255,255,255,0.65)',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'Outfit, sans-serif',
                  marginBottom: '1rem'
                }}
              >
                ← Back to Explore More Offers
              </button>
            </div>
            </div>
          </div>
        );
      })()}

      {/* Formal iOS Navigation Map Choice Action Sheet */}
      {mapChoiceAddress && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100000, background: isLight ? 'rgba(15,23,42,0.6)' : 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontFamily: 'Outfit, sans-serif' }}>
          <div style={{ width: '100%', maxWidth: '500px', background: isLight ? '#FFFFFF' : '#1E1B4B', borderRadius: '24px 24px 0 0', padding: '1.75rem 1.5rem calc(1.75rem + env(safe-area-inset-bottom))', border: isLight ? '1px solid rgba(15,23,42,0.14)' : '1px solid rgba(139,92,246,0.3)', boxShadow: '0 -10px 40px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: isLight ? '#0F172A' : '#FFFFFF', marginBottom: '4px' }}>Select Navigation App</div>
              <div style={{ fontSize: '0.8rem', color: isLight ? '#475569' : 'rgba(255,255,255,0.6)', fontWeight: 600 }}>{mapChoiceAddress}</div>
            </div>
            <button
              onClick={() => {
                const url = `https://maps.apple.com/?q=${encodeURIComponent(mapChoiceAddress)}`;
                if (mapChoiceMerchantId) trackOutboundClick(mapChoiceMerchantId, 'map_directions', url, 'app_map_sheet', platform);
                setMapChoiceAddress(null);
                window.open(url, '_blank');
              }}
              style={{ width: '100%', padding: '0.9rem', background: isLight ? '#0F172A' : '#8B5CF6', border: 'none', borderRadius: '14px', color: '#FFFFFF', fontSize: '0.92rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}
            >
              Open in Apple Maps
            </button>
            <button
              onClick={() => {
                const url = `https://maps.google.com/maps?q=${encodeURIComponent(mapChoiceAddress)}`;
                if (mapChoiceMerchantId) trackOutboundClick(mapChoiceMerchantId, 'map_directions', url, 'app_map_sheet', platform);
                setMapChoiceAddress(null);
                window.open(url, '_blank');
              }}
              style={{ width: '100%', padding: '0.9rem', background: isLight ? '#F1F5F9' : 'rgba(255,255,255,0.08)', border: isLight ? '1px solid rgba(15,23,42,0.15)' : '1px solid rgba(255,255,255,0.15)', borderRadius: '14px', color: isLight ? '#0F172A' : '#FFFFFF', fontSize: '0.92rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}
            >
              Open in Google Maps
            </button>
            <button
              onClick={() => setMapChoiceAddress(null)}
              style={{ width: '100%', padding: '0.75rem', background: 'none', border: 'none', color: isLight ? '#64748B' : 'rgba(255,255,255,0.5)', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <style>{`
        body { background-color: #0F172A; }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}
