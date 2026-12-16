import { clearAgeSessionCache } from '@/lib/ageSignals';

// Manages anonymous user JWT
let token: string | null = null;

export const setUserToken = (newToken: string) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('pf_user_token', newToken);
  }
  token = newToken;
};

export const getUserToken = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('pf_user_token');
  }
  return token;
};

export const setUserData = (userData: any) => {
  if (typeof window !== 'undefined' && userData) {
    localStorage.setItem('pf_user_data', JSON.stringify(userData));
  }
};

export const getUserData = () => {
  if (typeof window !== 'undefined') {
    const data = localStorage.getItem('pf_user_data');
    return data ? JSON.parse(data) : null;
  }
  return null;
};

export const clearUserSession = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('pf_user_token');
    localStorage.removeItem('pf_user_data');
    localStorage.removeItem('pf_setup_complete');
    localStorage.removeItem('pending_qr');
    localStorage.removeItem('pending_qr_at');
    localStorage.removeItem('pending_offers');
    localStorage.removeItem('active_token_cache');
    localStorage.removeItem('pending_cancel');
    localStorage.removeItem('pf_mood_last_shown');
    try {
      sessionStorage.removeItem('pf_home_filter_session');
      sessionStorage.removeItem('pf_home_view_session');
    } catch { /* ignore */ }
    clearAgeSessionCache();
  }
  token = null;
};

