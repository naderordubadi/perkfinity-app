interface AgeSignalsPluginResult {
  supported?: boolean;
  required?: boolean;
  under13?: boolean;
  declined?: boolean;
  verificationRequired?: boolean;
  lowerBound?: number;
  upperBound?: number;
  ageLower?: number;
  ageUpper?: number;
}

interface AgeSignalsPlugin {
  checkAgeRange(): Promise<AgeSignalsPluginResult>;
}

export interface AgeEligibilityResult {
  allowed: boolean;
  status: 'allowed' | 'under13' | 'declined' | 'verification_required';
  message?: string;
  platform?: string;
}

const AGE_SESSION_KEY = 'pf_age_ok';
const UNDER_13_MESSAGE = 'Perkfinity accounts require users to be 13 or older.';
const VERIFICATION_REQUIRED_MESSAGE =
  'Google Play requires you to verify your age before using Perkfinity in your region. Please open the Google Play Store app to verify your age, then try again.';
const IOS_DECLINED_MESSAGE =
  'To use Perkfinity in your region, please share your age range in Settings > Apple Account > Personal Information > Age Range for Apps, then try again.';
const ANDROID_DECLINED_MESSAGE =
  'To use Perkfinity in your region, please allow Google Play to share your age range when prompted, then try again.';

let inFlightPromise: Promise<AgeEligibilityResult> | null = null;

export function clearAgeSessionCache(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(AGE_SESSION_KEY);
  } catch {
    /* ignore storage errors */
  }
}

async function runAgeEligibilityCheck(): Promise<AgeEligibilityResult> {
  if (typeof window === 'undefined') {
    return { allowed: true, status: 'allowed' };
  }

  try {
    if (sessionStorage.getItem(AGE_SESSION_KEY) === '1') {
      return { allowed: true, status: 'allowed' };
    }
  } catch {
    /* ignore storage errors */
  }

  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) {
      return { allowed: true, status: 'allowed' };
    }

    const platform = Capacitor.getPlatform();
    const AgeSignals = registerPlugin<AgeSignalsPlugin>('AgeSignals');

    // Never race OS age dialogs with a short timeout on either iOS or Android.
    const result = await AgeSignals.checkAgeRange();

    if (result?.under13 === true) {
      return {
        allowed: false,
        status: 'under13',
        message: UNDER_13_MESSAGE,
        platform,
      };
    }

    if (result?.verificationRequired === true) {
      return {
        allowed: false,
        status: 'verification_required',
        message: VERIFICATION_REQUIRED_MESSAGE,
        platform,
      };
    }

    if (result?.declined === true && result?.required === true) {
      return {
        allowed: false,
        status: 'declined',
        message: platform === 'ios' ? IOS_DECLINED_MESSAGE : ANDROID_DECLINED_MESSAGE,
        platform,
      };
    }

    if (result?.supported === true) {
      try {
        sessionStorage.setItem(AGE_SESSION_KEY, '1');
      } catch {
        /* ignore storage errors */
      }
    }

    return { allowed: true, status: 'allowed', platform };
  } catch {
    return { allowed: true, status: 'allowed' };
  }
}

export async function checkAgeEligibility(): Promise<AgeEligibilityResult> {
  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = runAgeEligibilityCheck().finally(() => {
    inFlightPromise = null;
  });

  return inFlightPromise;
}
