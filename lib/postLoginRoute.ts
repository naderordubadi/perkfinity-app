/**
 * getPostLoginRoute — called after every sign-in (Apple, Google, Email).
 *
 * Gate table:
 * ─────────────────────────────────────────────────────────────────
 * Sign-Up (any method)
 *   → Profile is incomplete (no phone/city/zip yet) → /profile
 *   → Profile page saves, then routes to /permissions
 *   → Permissions saves, then routes to /scan (home)
 *
 * Sign-In (any method, existing account)
 *   → Profile incomplete (any of 4 fields missing)    → /profile
 *   → Profile complete, native perms not asked yet    → /permissions
 *   → Profile complete, native perms decided          → / (home)
 *
 * Logged-in (app reopen, already has token)
 *   → No gate — NavigationGuard does NOT re-check.
 * ─────────────────────────────────────────────────────────────────
 *
 * WHY we check native permission state (not DB fields):
 *   The DB columns location_sharing_enabled / push_notifications_enabled
 *   default to FALSE for every new row. Checking typeof === 'boolean'
 *   would always return true and skip the gate. The DEVICE's native
 *   permission status ('prompt' | 'granted' | 'denied') is the only
 *   reliable signal that shows whether the user has made a choice on
 *   THIS device. This also correctly handles device switches: a user
 *   who granted on their old device still sees the permissions screen
 *   on their new device because the new device is at 'prompt'.
 */
export async function getPostLoginRoute(
  user: Record<string, any> | null | undefined,
  pendingQr: string | null
): Promise<string> {
  if (!user) return '/auth';

  // ── 1. Profile completeness (DB-backed, works across devices) ────
  const profileComplete =
    !!user.full_name &&
    !!user.phone_number &&
    !!user.city &&
    !!user.zip_code &&
    !!user.gender;

  if (!profileComplete) return '/profile';

  // ── 2. Native permission gate ────────────────────────────────────
  // Only runs on iOS / Android. Skipped silently on web.
  // 'prompt' or 'prompt-with-rationale' = not yet asked on this device.
  // 'granted' or 'denied' = user made a choice → pass through.
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const decided = ['granted', 'denied'];
      const isAndroid = Capacitor.getPlatform() === 'android';

      let locDecided = true;
      try {
        const { Geolocation } = await import('@capacitor/geolocation');
        const locStatus = await Geolocation.checkPermissions();
        // Android uses approximate-only location; iOS checks either permission state.
        locDecided = isAndroid
          ? decided.includes(locStatus.coarseLocation)
          : decided.includes(locStatus.location) || decided.includes(locStatus.coarseLocation);
      } catch {
        // If Android master Location toggle is off (LOCATION_DISABLED), don't skip push check
        // or trap the user in a location loop.
        locDecided = true;
      }

      let pushDecided = true;
      try {
        const { FirebaseMessaging } = await import('@capacitor-firebase/messaging');
        const pushStatus = await FirebaseMessaging.checkPermissions();
        pushDecided = decided.includes(pushStatus.receive);
      } catch {
        pushDecided = true;
      }

      if (!locDecided || !pushDecided) return '/permissions';
    }
  } catch {
    // If Capacitor bridge throws unexpectedly, let user through.
  }

  // ── 3. All clear ─────────────────────────────────────────────────
  if (pendingQr) return `/qr/_/?code=${encodeURIComponent(pendingQr)}`;
  return '/';
}
