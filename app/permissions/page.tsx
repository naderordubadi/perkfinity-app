"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { fetchApi } from "@/lib/api";
import { getUserData, setUserData } from "@/lib/user";
import { useTheme } from "../components/ThemeProvider";
import { IconMapPin, IconBell, IconCheckCircle } from "@/app/components/Icons";

type PermState = 'loading' | 'prompt' | 'granted' | 'denied';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://perkfinity-backend.vercel.app/api/v1';

async function openAppSettings() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.getPlatform() === 'ios') {
      // iOS: open this app's settings directly
      window.location.href = 'app-settings:';
    } else {
      // Android: no universal URL scheme — instruct the user manually
      alert('To change this permission, go to Settings › Apps › Perkfinity › Permissions.');
    }
  } catch {
    alert('Please go to Settings › Apps › Perkfinity to change this permission.');
  }
}

export default function PermissionsPage() {
  const [geoState, setGeoState] = useState<PermState>('loading');
  const [pushState, setPushState] = useState<PermState>('loading');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const isLocationDisabledErr = (err: any) =>
    err?.code === 'OS-PLUG-GLOC-0007' || /location.*not enabled|location.*disabled/i.test(err?.message || '');

  // Reusable function to check current permission states independently
  const checkPermissions = async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (!Capacitor.isNativePlatform()) {
        setGeoState('prompt');
        setPushState('prompt');
        return;
      }

      const isAndroid = Capacitor.getPlatform() === 'android';

      try {
        const { Geolocation } = await import('@capacitor/geolocation');
        const locStatus = await Geolocation.checkPermissions();
        if (isAndroid) {
          if (locStatus.coarseLocation === 'granted') {
            setGeoState('granted');
          } else if (locStatus.coarseLocation === 'denied') {
            setGeoState('denied');
          } else {
            setGeoState('prompt');
          }
        } else {
          if (locStatus.location === 'granted' || locStatus.coarseLocation === 'granted') {
            setGeoState('granted');
          } else if (locStatus.location === 'denied' || locStatus.coarseLocation === 'denied') {
            setGeoState('denied');
          } else {
            setGeoState('prompt');
          }
        }
      } catch (locErr) {
        console.error('[Permissions] Location check failed:', locErr);
        setGeoState(isLocationDisabledErr(locErr) ? 'denied' : 'prompt');
      }

      try {
        const { FirebaseMessaging } = await import('@capacitor-firebase/messaging');
        const pushStatus = await FirebaseMessaging.checkPermissions();
        if (pushStatus.receive === 'granted') {
          setPushState('granted');
        } else if (pushStatus.receive === 'denied') {
          setPushState('denied');
        } else {
          setPushState('prompt');
        }
      } catch (pushErr) {
        console.error('[Permissions] Push check failed:', pushErr);
        setPushState('prompt');
      }
    } catch (err) {
      console.error('[Permissions] checkPermissions failed:', err);
      setGeoState('prompt');
      setPushState('prompt');
    }
  };

  // Check on page load
  useEffect(() => {
    checkPermissions();
  }, []);

  // Re-check when user returns from iOS Settings (app comes back to foreground)
  useEffect(() => {
    let removeListener: (() => void) | undefined;

    async function setupListener() {
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (Capacitor.isNativePlatform()) {
          const { App } = await import('@capacitor/app');
          const handle = await App.addListener('appStateChange', (state) => {
            if (state.isActive) {
              checkPermissions();
            }
          });
          removeListener = () => handle.remove();
        }
      } catch (err) {
        console.error('[Permissions] Failed to set up foreground listener:', err);
      }
    }

    setupListener();
    return () => { if (removeListener) removeListener(); };
  }, []);

  const handleAllowLocation = async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const { Geolocation } = await import('@capacitor/geolocation');
        const isAndroid = Capacitor.getPlatform() === 'android';
        const result = isAndroid
          ? await Geolocation.requestPermissions({ permissions: ['coarseLocation'] })
          : await Geolocation.requestPermissions();
        const granted = isAndroid
          ? result.coarseLocation === 'granted'
          : result.location === 'granted' || result.coarseLocation === 'granted';
        setGeoState(granted ? 'granted' : 'denied');
      }
    } catch (err) {
      console.error('[Permissions] Location request failed:', err);
      if (isLocationDisabledErr(err)) {
        alert('Location Services are turned off on your device. Please turn on Location in your phone settings and try again.');
      }
      setGeoState('denied');
    }
  };

  const handleAllowNotifications = async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const { FirebaseMessaging } = await import('@capacitor-firebase/messaging');
        const { receive } = await FirebaseMessaging.requestPermissions();
        if (receive === 'granted') {
          // Get FCM token and save to backend immediately
          const { token: fcmToken } = await FirebaseMessaging.getToken();
          if (fcmToken) {
            const authToken = localStorage.getItem('pf_user_token');
            if (authToken) {
              await fetch(`${API_BASE}/consumers/push-token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
                body: JSON.stringify({ token: fcmToken, platform: Capacitor.getPlatform() }),
              });
            }
          }
          setPushState('granted');
        } else {
          setPushState('denied');
        }
      } else {
        // Web fallback
        if ('Notification' in window) {
          const perm = await Notification.requestPermission();
          setPushState(perm === 'granted' ? 'granted' : 'denied');
        }
      }
    } catch (err) {
      console.error('[Permissions] Notification request failed:', err);
      setPushState('denied');
    }
  };

  const handleFinish = async () => {
    try {
      setLoading(true);
      const geoEnabled = geoState === 'granted';
      const pushEnabled = pushState === 'granted';

      await fetchApi('/consumers/profile', {
        method: 'PUT',
        body: JSON.stringify({
          location_sharing_enabled: geoEnabled,
          push_notifications_enabled: pushEnabled,
        }),
      });

      const current = getUserData() || {};
      setUserData({ ...current, location_sharing_enabled: geoEnabled, push_notifications_enabled: pushEnabled });

      // Determine first-time vs returning BEFORE setting the flag
      const isFirstTime = !localStorage.getItem('pf_setup_complete');

      // Mark setup complete so home page resume gate is satisfied
      localStorage.setItem('pf_setup_complete', 'true');

      // Clear any stale pending_qr — first-time users will scan the
      // physical QR again on the Scan page (required for camera disclaimer).
      localStorage.removeItem('pending_qr');
      localStorage.removeItem('pending_qr_at');

      if (isFirstTime) {
        router.push('/scan'); // New user → camera disclaimer → scan QR
      } else {
        router.push('/');    // Returning user → go home
      }
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const renderLocationButton = () => {
    if (geoState === 'loading') return <button style={{ ...purpleBtn, opacity: 0.5 }} disabled>Checking...</button>;
    if (geoState === 'granted') return <button style={{ ...greenBtn, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }} onClick={() => alert('To change this permission, go to Settings › Apps › Perkfinity.')}><IconCheckCircle size={16} /> Location Services Enabled</button>;
    if (geoState === 'denied') return <button style={purpleBtn} onClick={openAppSettings}>Open Settings to change the permission</button>;
    return <button style={purpleBtn} onClick={handleAllowLocation}>Continue</button>;
  };

  const renderNotifButton = () => {
    if (pushState === 'loading') return <button style={{ ...purpleBtn, opacity: 0.5 }} disabled>Checking...</button>;
    if (pushState === 'granted') return <button style={{ ...greenBtn, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }} onClick={() => alert('To change this permission, go to Settings › Apps › Perkfinity.')}><IconCheckCircle size={16} /> Notifications Enabled</button>;
    if (pushState === 'denied') return <button style={purpleBtn} onClick={openAppSettings}>Open Settings to change the permission</button>;
    return <button style={purpleBtn} onClick={handleAllowNotifications}>Continue</button>;
  };

  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  const cardStyle: React.CSSProperties = {
    background: isLight ? '#FFFFFF' : 'rgba(255,255,255,0.03)',
    border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.08)',
    padding: '1.5rem',
    borderRadius: '24px',
    boxShadow: isLight ? '0 4px 16px rgba(15,23,42,0.05)' : 'none',
  };

  const separatorStyle: React.CSSProperties = {
    height: '1px',
    background: isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.1)',
    margin: '0 0 1rem 0',
  };

  return (
    <div
      className="permissions-root-container"
      style={{
        minHeight: '100vh',
        background: 'var(--bg-gradient)',
        color: 'var(--text-main)',
        padding: '2rem',
        fontFamily: 'Outfit, sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div className="permissions-inner-box" style={{ flex: 1, maxWidth: '440px', width: '100%', margin: '0 auto', paddingTop: '2.5rem', display: 'flex', flexDirection: 'column' }}>
        <h1 className="permissions-title" style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem', color: isLight ? '#0F172A' : '#fff' }}>Never Miss a Perk</h1>
        <p className="permissions-subtitle" style={{ color: isLight ? '#475569' : 'rgba(255,255,255,0.6)', marginBottom: '2.5rem', fontWeight: 500 }}>
          Enable permissions to get the most out of Perkfinity in your local neighborhood.
        </p>

        <div className="permissions-cards-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          {/* Location Card */}
          <div style={cardStyle}>
            <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
              <IconMapPin size={32} color={isLight ? '#6D28D9' : '#C4B5FD'} />
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: isLight ? '#0F172A' : '#fff', fontWeight: 800 }}>Location Services</h3>
            <p style={{ color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', fontSize: '0.875rem', marginBottom: '1rem', lineHeight: '1.5' }}>
              Perkfinity uses your location to display nearby participating businesses on the interactive map, calculate distances to local perks, and notify you of nearby offers.
            </p>
            <div style={separatorStyle} />
            {renderLocationButton()}
          </div>

          {/* Push Notifications Card */}
          <div style={cardStyle}>
            <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
              <IconBell size={32} color={isLight ? '#6D28D9' : '#C4B5FD'} />
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: isLight ? '#0F172A' : '#fff', fontWeight: 800 }}>Push Notifications</h3>
            <p style={{ color: isLight ? '#475569' : 'rgba(255,255,255,0.5)', fontSize: '0.875rem', marginBottom: '1rem', lineHeight: '1.5' }}>
              Get instantly alerted when businesses you love drop exclusive flash sales and new perks.
            </p>
            <div style={separatorStyle} />
            {renderNotifButton()}
          </div>

        </div>

        <div className="permissions-footer-action" style={{ marginTop: 'auto', paddingTop: '2rem', paddingBottom: '2rem' }}>
          {(() => {
            const bothResponded = (geoState === 'granted' || geoState === 'denied') && (pushState === 'granted' || pushState === 'denied');
            const isDisabled = loading || !bothResponded;
            return (
              <button onClick={handleFinish} disabled={isDisabled} style={{
                width: '100%',
                padding: '1.25rem',
                borderRadius: '16px',
                background: isLight ? '#6D28D9' : '#8B5CF6',
                color: '#fff',
                border: 'none',
                fontSize: '1.1rem',
                fontWeight: 700,
                cursor: isDisabled ? 'default' : 'pointer',
                boxShadow: bothResponded ? (isLight ? '0 8px 24px rgba(109,40,217,0.25)' : '0 8px 24px rgba(139,92,246,0.3)') : 'none',
                opacity: isDisabled ? 0.4 : 1,
              }}>
                {loading ? 'Completing setup...' : 'Finish Setup'}
              </button>
            );
          })()}
        </div>
      </div>

      <style jsx>{`
        .permissions-root-container {
          overflow-y: auto !important;
          -webkit-overflow-scrolling: touch !important;
        }

        @media (orientation: landscape), (horizontal-viewport-segments: 2) {
          .permissions-root-container {
            padding: 1.25rem max(1.5rem, env(safe-area-inset-left)) calc(1.5rem + env(safe-area-inset-bottom)) max(1.5rem, env(safe-area-inset-right)) !important;
            justify-content: center !important;
          }
          .permissions-inner-box {
            padding-top: 1rem !important;
            max-width: 760px !important;
            width: 100% !important;
          }
          .permissions-title {
            font-size: 1.75rem !important;
            margin-bottom: 0.25rem !important;
            text-align: center !important;
          }
          .permissions-subtitle {
            margin-bottom: 1.25rem !important;
            font-size: 0.95rem !important;
            text-align: center !important;
          }
          .permissions-cards-wrapper {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 1.25rem !important;
          }
          .permissions-footer-action {
            padding-top: 1.25rem !important;
            padding-bottom: 0.5rem !important;
            max-width: 400px !important;
            margin: 0 auto !important;
            width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  padding: '1.5rem',
  borderRadius: '24px',
};

const separatorStyle: React.CSSProperties = {
  height: '1px',
  background: 'rgba(255,255,255,0.1)',
  margin: '0 0 1rem 0',
};

const purpleBtn: React.CSSProperties = {
  width: '100%',
  padding: '0.875rem 1.5rem',
  borderRadius: '12px',
  background: '#8B5CF6',
  color: '#fff',
  border: 'none',
  fontSize: '0.95rem',
  fontWeight: 600,
  cursor: 'pointer',
  textAlign: 'center',
};

const greenBtn: React.CSSProperties = {
  ...purpleBtn,
  background: '#10B981',
  cursor: 'default',
};
