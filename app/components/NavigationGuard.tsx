'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { restoreCancelledPendingOffer } from '@/lib/pendingOffers';
import { clearUserSession, getUserData, setUserData } from '@/lib/user';
import { getPostLoginRoute } from '@/lib/postLoginRoute';
import {
  AgeEligibilityResult,
  checkAgeEligibility,
  clearAgeSessionCache,
} from '@/lib/ageSignals';
import { useTheme } from './ThemeProvider';

/**
 * NavigationGuard — mounted in the root layout, always present.
 *
 * Responsibilities:
 * 1. Native age-assurance launch check (regulated regions only).
 * 2. Redemption cancel guard (reverts pending_cancel offers).
 * 3. Profile + Permission gating (ensures users can't bypass setup by restarting the app).
 */
export default function NavigationGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const [ageBlock, setAgeBlock] = useState<AgeEligibilityResult | null>(null);
  const [checkingAge, setCheckingAge] = useState(false);

  const evaluateLaunchAge = async () => {
    const res = await checkAgeEligibility();
    if (!res.allowed) {
      if (res.status === 'under13' && localStorage.getItem('pf_user_token')) {
        clearUserSession();
      }
      setAgeBlock(res);
    } else {
      setAgeBlock(null);
    }
    return res;
  };

  // 1. One-time native launch age check (waits briefly for native window attachment)
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      evaluateLaunchAge()
        .then((res) => {
          if (cancelled) return;
          if (res.allowed) setAgeBlock(null);
        })
        .catch(() => { /* fail open on unexpected native error */ });
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  // 2. Redemption cancel guard
  useEffect(() => {
    // We're on the redeem page — don't cancel anything
    if (pathname === '/redeem') return;

    const pendingCancelRaw = localStorage.getItem('pending_cancel');
    if (!pendingCancelRaw) return; // nothing to do

    // Clear it immediately so it only fires once even if useEffect re-runs
    localStorage.removeItem('pending_cancel');

    try {
      const pc = JSON.parse(pendingCancelRaw);
      const userToken = localStorage.getItem('pf_user_token');

      if (!pc.campaign_id || !userToken) return;

      // Revert member-list status to Created in the DB
      fetchApi(
        `/campaigns/${pc.campaign_id}/cancel-activation`,
        { method: 'POST' }
      ).catch(() => { /* best-effort */ });

      // Restore offer to pending_offers so it reappears on the home page (within 2h scan window)
      restoreCancelledPendingOffer({
        campaign_id: pc.campaign_id,
        merchant_name: pc.merchant_name,
        logo_url: pc.logo_url ?? null,
        title: pc.title,
        qr_code: pc.qr_code,
        end_at: pc.end_at ?? null,
        scanned_at: pc.scanned_at ?? null,
      });
    } catch (err) {
      console.error('Failed to parse pending_cancel:', err);
    }
  }, [pathname]);

  // 3. Profile & Permission Guard (checks on every navigation)
  useEffect(() => {
    const isPublic =
      pathname === '/' ||
      pathname === '/index.html' ||
      pathname.startsWith('/onboarding') ||
      pathname.startsWith('/auth') ||
      pathname.startsWith('/download') ||
      pathname.startsWith('/privacy') ||
      pathname.startsWith('/terms');

    // Allow public routes without a gate
    if (isPublic) return;

    const userToken = localStorage.getItem('pf_user_token');
    // If they have no token on a protected route, boot them to auth.
    // (There is likely another mechanism doing this, but safe to enforce here too).
    if (!userToken) {
      router.replace('/auth');
      return;
    }

    const checkGate = async () => {
      let user = getUserData();
      // Smooth v3.1 -> v3.2 upgrade: if pre-existing user completed all 4 legacy fields
      // before `gender` was cached in localStorage, sync from DB before gating.
      if (user && user.full_name && user.phone_number && user.city && user.zip_code && !user.gender) {
        try {
          const res = await fetchApi('/consumers/profile');
          const fresh = res?.data?.user;
          if (fresh) {
            user = { ...user, ...fresh };
            setUserData(user);
          }
        } catch {
          /* ignore offline sync error */
        }
      }

      const pendingQr = localStorage.getItem('pending_qr');

      const targetRoute = await getPostLoginRoute(user, pendingQr);

      // If the gate determines they belong on /profile or /permissions,
      // and they are trying to access a core app route (like /scan), force them back.
      if (
        (targetRoute === '/profile' || targetRoute === '/permissions') &&
        pathname !== targetRoute
      ) {
        router.replace(targetRoute);
      }
    };

    checkGate();
  }, [pathname, router]);

  if (!ageBlock) return null;

  const handleRecheck = async () => {
    try {
      setCheckingAge(true);
      clearAgeSessionCache();
      await evaluateLaunchAge();
    } finally {
      setCheckingAge(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'var(--bg-gradient)',
        color: isLight ? '#0F172A' : '#FFFFFF',
        fontFamily: 'Outfit, sans-serif',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
      }}
    >
      <div
        style={{
          maxWidth: '400px',
          width: '100%',
          background: isLight ? '#FFFFFF' : 'rgba(30, 41, 59, 0.92)',
          border: isLight ? '1px solid rgba(15, 23, 42, 0.14)' : '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: '24px',
          padding: '2rem 1.5rem',
          textAlign: 'center',
          boxShadow: isLight ? '0 16px 40px rgba(15, 23, 42, 0.12)' : '0 24px 60px rgba(0, 0, 0, 0.5)',
        }}
      >
        <h2
          style={{
            margin: '0 0 0.75rem',
            fontSize: '1.35rem',
            fontWeight: 800,
            color: isLight ? '#0F172A' : '#FFFFFF',
          }}
        >
          Age Eligibility Required
        </h2>
        <p
          style={{
            margin: '0 0 1.5rem',
            fontSize: '0.95rem',
            lineHeight: 1.6,
            color: isLight ? '#475569' : 'rgba(255, 255, 255, 0.78)',
            fontWeight: 500,
          }}
        >
          {ageBlock.message}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {ageBlock.status === 'verification_required' && ageBlock.platform === 'android' && (
            <button
              onClick={() => {
                window.location.href = 'https://play.google.com/store';
              }}
              style={{
                width: '100%',
                padding: '0.95rem 1.25rem',
                borderRadius: '14px',
                border: 'none',
                background: isLight ? '#6D28D9' : '#8B5CF6',
                color: '#FFFFFF',
                fontSize: '0.95rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Open Google Play
            </button>
          )}
          <button
            onClick={handleRecheck}
            disabled={checkingAge}
            style={{
              width: '100%',
              padding: '0.95rem 1.25rem',
              borderRadius: '14px',
              border: isLight ? '1px solid rgba(15, 23, 42, 0.16)' : '1px solid rgba(255, 255, 255, 0.18)',
              background:
                ageBlock.status === 'verification_required' && ageBlock.platform === 'android'
                  ? 'transparent'
                  : (isLight ? '#6D28D9' : '#8B5CF6'),
              color:
                ageBlock.status === 'verification_required' && ageBlock.platform === 'android'
                  ? (isLight ? '#0F172A' : '#FFFFFF')
                  : '#FFFFFF',
              fontSize: '0.95rem',
              fontWeight: 700,
              cursor: checkingAge ? 'default' : 'pointer',
              opacity: checkingAge ? 0.6 : 1,
            }}
          >
            {checkingAge ? 'Checking...' : 'Check Again'}
          </button>
        </div>
      </div>
    </div>
  );
}
