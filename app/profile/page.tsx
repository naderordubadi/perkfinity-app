"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { fetchApi } from "@/lib/api";
import { getUserData, setUserData, clearUserSession } from "@/lib/user";
import { useTheme } from "../components/ThemeProvider";
import { IconSmartphone, IconMoon, IconSun, IconSparkles, IconStore } from "@/app/components/Icons";
import {
  PF_HOME_FILTER_SESSION_KEY,
  PF_MOOD_LAST_SHOWN_KEY,
  StartupViewPref,
  getStartupViewPref,
  setStartupViewPref,
} from "@/lib/moodConcierge";

const GENDER_OPTIONS = [
  "Female",
  "Male",
  "Non-binary",
  "Prefer not to answer",
] as const;

export default function ProfilePage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [gender, setGender] = useState("");
  const [genderError, setGenderError] = useState(false);
  const [startupView, setStartupView] = useState<StartupViewPref>("mood");
  const [isSetupComplete, setIsSetupComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  const handleSignOut = () => {
    clearUserSession();
    router.push("/auth");
  };

  useEffect(() => {
    const token = localStorage.getItem("pf_user_token");
    if (!token) { router.push("/auth"); return; }

    setStartupView(getStartupViewPref());
    setIsSetupComplete(localStorage.getItem("pf_setup_complete") === "true");

    const data = getUserData();
    if (data) {
      if (data.full_name && data.phone_number && data.city && data.zip_code && data.gender) {
        setIsSetupComplete(true);
      }
      if (data.full_name) setFullName(data.full_name);
      if (data.phone_number) setPhone(data.phone_number);
      if (data.city) setCity(data.city);
      if (data.zip_code) setZipCode(data.zip_code);
      if (data.gender) {
        setGender(data.gender);
      } else {
        setGender("");
      }
    }

    // Refresh profile silently from backend so cached localStorage stays in sync
    fetchApi("/consumers/profile")
      .then((res) => {
        const fresh = res?.data?.user;
        if (fresh) {
          setUserData({ ...(getUserData() || {}), ...fresh, gender: fresh.gender || "" });
          if (fresh.full_name) setFullName(fresh.full_name);
          if (fresh.phone_number) setPhone(fresh.phone_number);
          if (fresh.city) setCity(fresh.city);
          if (fresh.zip_code) setZipCode(fresh.zip_code);
          setGender(fresh.gender || "");
          if (fresh.full_name && fresh.phone_number && fresh.city && fresh.zip_code && fresh.gender) {
            setIsSetupComplete(true);
          }
        }
      })
      .catch(() => { /* non-blocking offline fallback */ });
  }, [router]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 10) val = val.slice(0, 10);
    
    // Auto-format xxx-xxx-xxxx
    let formatted = val;
    if (val.length > 6) {
      formatted = `${val.slice(0,3)}-${val.slice(3,6)}-${val.slice(6)}`;
    } else if (val.length > 3) {
      formatted = `${val.slice(0,3)}-${val.slice(3)}`;
    }
    setPhone(formatted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone || !city.trim() || !zipCode) {
      return setError("Please fill out your name, phone number, city, and ZIP code.");
    }

    if (zipCode.length !== 5 || !/^\d+$/.test(zipCode)) {
      return setError("Please enter a valid 5-digit ZIP code");
    }

    if (phone.length !== 12) {
      return setError("Please enter a valid 10-digit phone number");
    }

    if (!gender) {
      setGenderError(true);
      return setError("Please select a Gender option to continue.");
    }

    setGenderError(false);

    try {
      setLoading(true);
      setError("");
      
      await fetchApi('/consumers/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          phone_number: phone,
          city: city,
          zip_code: zipCode,
          gender: gender
        })
      });
      
      const current = getUserData() || {};
      setUserData({
        ...current,
        full_name: fullName,
        phone_number: phone,
        city: city,
        zip_code: zipCode,
        gender: gender
      });
      
      router.push("/permissions");
    } catch (err: any) {
      setError(err.message || "Failed to update profile");
      setLoading(false);
    }
  };

  return (
    <div
      className="profile-root-container"
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        color: 'var(--text-main)',
        padding: '2rem 1.5rem calc(10rem + env(safe-area-inset-bottom, 0px)) 1.5rem',
        fontFamily: 'Outfit, sans-serif'
      }}
    >
      <div className="profile-inner-box" style={{ maxWidth: '400px', margin: '0 auto', paddingTop: '4rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>Profile</h1>
          <button
            onClick={handleSignOut}
            style={{
              padding: '0.55rem 1.1rem',
              background: isLight ? 'rgba(21, 128, 61, 0.12)' : 'rgba(107, 193, 122, 0.1)',
              border: `1.5px solid ${isLight ? '#15803D' : 'rgba(107, 193, 122, 0.3)'}`,
              borderRadius: '20px',
              color: isLight ? '#15803D' : '#86EFAC',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'Outfit, sans-serif',
              transition: 'all 0.2s'
            }}
          >
            Sign Out
          </button>
        </div>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
          Tell us a bit about yourself so we can find local perks near you based on your zip code.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Full Name</label>
            <input type="text" placeholder="Jane Doe" value={fullName} onChange={e => setFullName(e.target.value)} style={inputStyle} required />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Phone Number</label>
            <input type="tel" placeholder="123-456-7890" value={phone} onChange={handlePhoneChange} style={inputStyle} required />
          </div>
          
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 2 }}>
              <label style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>City</label>
              <input type="text" placeholder="Austin" value={city} onChange={e => setCity(e.target.value)} style={inputStyle} required />
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
              <label style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>ZIP Code</label>
              <input type="text" placeholder="78701" maxLength={5} value={zipCode} onChange={e => setZipCode(e.target.value.replace(/\D/g, ''))} style={inputStyle} required />
            </div>
          </div>

          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            padding: genderError ? '0.65rem' : 0,
            borderRadius: '16px',
            border: genderError ? '1.5px solid #F87171' : 'none',
            background: genderError ? 'rgba(248, 113, 113, 0.07)' : 'transparent',
            transition: 'all 0.2s ease'
          }}>
            <label style={{ fontSize: '0.875rem', color: genderError ? '#FCA5A5' : 'var(--text-muted)', fontWeight: genderError ? 700 : 400 }}>
              Gender {genderError ? '— Please select one' : ''}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.625rem' }}>
              {GENDER_OPTIONS.map((option) => {
                const selected = gender === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setGender(option);
                      setGenderError(false);
                      if (error === "Please select a Gender option to continue.") setError("");
                    }}
                    style={{
                      padding: '0.85rem 0.6rem',
                      borderRadius: '14px',
                      background: selected
                        ? (isLight ? 'rgba(109, 40, 217, 0.1)' : 'rgba(139, 92, 246, 0.22)')
                        : 'var(--input-bg)',
                      border: selected
                        ? `1.5px solid ${isLight ? '#6D28D9' : '#8B5CF6'}`
                        : (genderError ? '1px solid rgba(248, 113, 113, 0.5)' : '1px solid var(--border)'),
                      color: selected
                        ? (isLight ? '#6D28D9' : '#DDD6FE')
                        : 'var(--text-main)',
                      fontSize: '0.86rem',
                      fontWeight: selected ? 700 : 500,
                      cursor: 'pointer',
                      fontFamily: 'Outfit, sans-serif',
                      transition: 'all 0.15s ease',
                      textAlign: 'center'
                    }}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div role="alert" style={{ color: isLight ? '#B91C1C' : '#FCA5A5', fontSize: '0.875rem', fontWeight: 700, background: isLight ? '#FEF2F2' : 'rgba(248, 113, 113, 0.14)', border: isLight ? '1px solid #FECACA' : '1px solid rgba(248, 113, 113, 0.4)', padding: '12px 14px', borderRadius: '12px', textAlign: 'center' }}>
              ⚠️ {error}
            </div>
          )}

          <button type="submit" disabled={loading} style={{
            marginTop: '1rem',
            width: '100%',
            padding: '1.25rem',
            borderRadius: '16px',
            background: isLight ? '#6D28D9' : '#8B5CF6',
            color: '#fff',
            border: 'none',
            fontSize: '1.1rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: isLight ? '0 8px 24px rgba(109,40,217,0.25)' : '0 8px 24px rgba(139,92,246,0.3)',
            opacity: loading ? 0.7 : 1
          }}>
            {loading ? "Saving..." : "Continue"}
          </button>
        </form>

        {/* App Appearance / Theme Toggle (Below Continue button) */}
        <div style={{
          background: 'var(--card-bg)',
          border: '1px solid var(--border)',
          borderRadius: '20px',
          padding: '0.75rem',
          marginTop: '1.75rem',
          backdropFilter: 'blur(12px)'
        }}>
          <div style={{
            display: 'flex',
            background: 'var(--input-bg)',
            padding: '4px',
            borderRadius: '14px',
            border: '1px solid var(--border)'
          }}>
            <button
              type="button"
              onClick={() => setTheme('system')}
              style={{
                flex: 1,
                padding: '0.65rem 0.5rem',
                border: 'none',
                borderRadius: '10px',
                background: theme === 'system' ? '#8B5CF6' : 'transparent',
                color: theme === 'system' ? '#ffffff' : 'var(--text-muted)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                fontFamily: 'inherit',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <IconSmartphone size={15} /> System
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              style={{
                flex: 1,
                padding: '0.65rem 0.5rem',
                border: 'none',
                borderRadius: '10px',
                background: theme === 'dark' ? '#8B5CF6' : 'transparent',
                color: theme === 'dark' ? '#ffffff' : 'var(--text-muted)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                fontFamily: 'inherit',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <IconMoon size={15} /> Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              style={{
                flex: 1,
                padding: '0.65rem 0.5rem',
                border: 'none',
                borderRadius: '10px',
                background: theme === 'light' ? '#8B5CF6' : 'transparent',
                color: theme === 'light' ? '#ffffff' : 'var(--text-muted)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                fontFamily: 'inherit',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <IconSun size={15} /> Light
            </button>
          </div>
        </div>

        {/* Startup View Preference Toggle (Mood Guide vs All Deals — shown after initial onboarding) */}
        {isSetupComplete && (
          <div style={{
            background: 'var(--card-bg)',
            border: '1px solid var(--border)',
            borderRadius: '20px',
            padding: '0.75rem',
            marginTop: '0.875rem',
            backdropFilter: 'blur(12px)'
          }}>
            <div style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: '0.5rem',
              paddingLeft: '0.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span>Startup View</span>
              <span style={{ fontSize: '0.68rem', fontWeight: 500, opacity: 0.85 }}>
                {startupView === 'mood' ? 'Guided by time of day' : 'Opens full list directly'}
              </span>
            </div>
            <div style={{
              display: 'flex',
              background: 'var(--input-bg)',
              padding: '4px',
              borderRadius: '14px',
              border: '1px solid var(--border)'
            }}>
              <button
                type="button"
                onClick={() => {
                  setStartupView('mood');
                  setStartupViewPref('mood');
                  try {
                    localStorage.removeItem(PF_MOOD_LAST_SHOWN_KEY);
                    sessionStorage.removeItem(PF_HOME_FILTER_SESSION_KEY);
                  } catch { /* ignore */ }
                }}
                style={{
                  flex: 1,
                  padding: '0.65rem 0.5rem',
                  border: 'none',
                  borderRadius: '10px',
                  background: startupView === 'mood' ? '#8B5CF6' : 'transparent',
                  color: startupView === 'mood' ? '#ffffff' : 'var(--text-muted)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: 'inherit',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <IconSparkles size={15} /> Mood Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartupView('all_deals');
                  setStartupViewPref('all_deals');
                }}
                style={{
                  flex: 1,
                  padding: '0.65rem 0.5rem',
                  border: 'none',
                  borderRadius: '10px',
                  background: startupView === 'all_deals' ? '#8B5CF6' : 'transparent',
                  color: startupView === 'all_deals' ? '#ffffff' : 'var(--text-muted)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: 'inherit',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <IconStore size={15} /> All Deals
              </button>
            </div>
          </div>
        )}

        {/* Bottom Section — Terms of Use, Privacy Policy & Delete Account */}
        <div style={{ textAlign: 'center', marginTop: '2.5rem', paddingBottom: '2rem' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
            <button
              onClick={() => window.open('https://www.perkfinity.net/terms-of-use', '_system')}
              style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-muted)', fontSize: '0.75rem', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
            >Terms of Use</button>
            <span style={{ margin: '0 8px' }}>•</span>
            <button
              onClick={() => window.open('https://www.perkfinity.net/privacy-policy', '_system')}
              style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-muted)', fontSize: '0.75rem', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}
            >Privacy Policy</button>
          </p>

          {/* Delete Account link — by Terms of use */}
          {typeof window !== 'undefined' && localStorage.getItem('pf_user_token') && (
            <div>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  router.push('/delete-account');
                }}
                style={{
                  color: '#EF4444',
                  fontSize: '0.8rem',
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                Delete Account
              </a>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        @media (orientation: landscape) and (max-height: 550px) {
          .profile-root-container {
            overflow-y: auto !important;
            -webkit-overflow-scrolling: touch !important;
            padding: 1.25rem max(1.5rem, env(safe-area-inset-left)) calc(8rem + env(safe-area-inset-bottom)) max(1.5rem, env(safe-area-inset-right)) !important;
          }
          .profile-inner-box {
            padding-top: 1rem !important;
            max-width: 550px !important;
          }
        }
      `}</style>
    </div>
  );
}

const inputStyle = {
  width: '100%',
  padding: '1rem',
  borderRadius: '16px',
  background: 'var(--input-bg)',
  border: '1px solid var(--border)',
  color: 'var(--text-main)',
  fontSize: '1rem',
  outline: 'none',
  boxSizing: 'border-box' as const
};
