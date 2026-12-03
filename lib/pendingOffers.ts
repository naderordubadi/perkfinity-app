// Shared 2-hour TTL & storage helpers for scanned in-store QR offers on Home

export const PENDING_OFFER_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface PendingOfferItem {
  campaign_id: string;
  merchant_name: string;
  logo_url?: string | null;
  title: string;
  qr_code: string;
  end_at?: string | null;
  scanned_at: number;
}

export function setPendingQrWithTimestamp(qrCode: string, scannedAt = Date.now()): void {
  if (typeof window === 'undefined' || !qrCode) return;
  try {
    localStorage.setItem('pending_qr', qrCode);
    localStorage.setItem('pending_qr_at', String(scannedAt));
  } catch {
    /* ignore storage errors */
  }
}

export function getPendingQrTimestamp(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('pending_qr_at');
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function readValidPendingQr(nowMs = Date.now()): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const qr = localStorage.getItem('pending_qr');
    if (!qr) return null;
    const scannedAt = getPendingQrTimestamp();
    // Legacy entries without a timestamp or entries >= 2h old auto-clear
    if (!scannedAt || nowMs - scannedAt >= PENDING_OFFER_TTL_MS) {
      localStorage.removeItem('pending_qr');
      localStorage.removeItem('pending_qr_at');
      return null;
    }
    return qr;
  } catch {
    return null;
  }
}

export function isPendingOfferValid(offer: unknown, nowMs = Date.now()): offer is PendingOfferItem {
  if (!offer || typeof offer !== 'object') return false;
  const o = offer as Record<string, unknown>;
  if (typeof o.campaign_id !== 'string' || !o.campaign_id) return false;

  // Require finite scanned_at within 2-hour window (legacy entries missing scanned_at auto-clear)
  if (typeof o.scanned_at !== 'number' || !Number.isFinite(o.scanned_at) || o.scanned_at <= 0) {
    return false;
  }
  if (nowMs - o.scanned_at >= PENDING_OFFER_TTL_MS) {
    return false;
  }

  // Also honor campaign end_at if present
  if (typeof o.end_at === 'string' && o.end_at) {
    const endMs = new Date(o.end_at).getTime();
    if (Number.isFinite(endMs) && endMs <= nowMs) {
      return false;
    }
  }
  return true;
}

export function readAndPrunePendingOffers(nowMs = Date.now()): PendingOfferItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('pending_offers');
    if (!raw) {
      // Also prune any stale standalone pending_qr
      readValidPendingQr(nowMs);
      return [];
    }

    let parsed: unknown = [];
    try {
      parsed = JSON.parse(raw);
    } catch {
      localStorage.removeItem('pending_offers');
      localStorage.removeItem('pending_qr');
      localStorage.removeItem('pending_qr_at');
      return [];
    }

    if (!Array.isArray(parsed)) {
      localStorage.removeItem('pending_offers');
      localStorage.removeItem('pending_qr');
      localStorage.removeItem('pending_qr_at');
      return [];
    }

    const valid = parsed.filter((item) => isPendingOfferValid(item, nowMs));
    if (valid.length === 0) {
      localStorage.removeItem('pending_offers');
      localStorage.removeItem('pending_qr');
      localStorage.removeItem('pending_qr_at');
      return [];
    }

    if (valid.length !== parsed.length) {
      localStorage.setItem('pending_offers', JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

export function clearAllPendingOffers(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('pending_offers');
    localStorage.removeItem('pending_qr');
    localStorage.removeItem('pending_qr_at');
  } catch {
    /* ignore storage errors */
  }
}

export function restoreCancelledPendingOffer(
  candidate: {
    campaign_id: string;
    merchant_name: string;
    logo_url?: string | null;
    title: string;
    qr_code: string;
    end_at?: string | null;
    scanned_at?: number | null;
  },
  nowMs = Date.now()
): void {
  if (typeof window === 'undefined' || !candidate?.campaign_id) return;
  try {
    const existing = readAndPrunePendingOffers(nowMs);
    const fallbackScannedAt =
      (typeof candidate.scanned_at === 'number' && Number.isFinite(candidate.scanned_at) && candidate.scanned_at > 0)
        ? candidate.scanned_at
        : (existing[0]?.scanned_at ?? getPendingQrTimestamp());

    // Never invent a fresh Date.now() on cancel — if original scan timestamp is missing or >= 2h old, let it stay cleared
    if (!fallbackScannedAt) return;

    const item: PendingOfferItem = {
      campaign_id: candidate.campaign_id,
      merchant_name: candidate.merchant_name || '',
      logo_url: candidate.logo_url ?? existing[0]?.logo_url ?? null,
      title: candidate.title || '',
      qr_code: candidate.qr_code || '',
      end_at: candidate.end_at ?? null,
      scanned_at: fallbackScannedAt,
    };

    if (!isPendingOfferValid(item, nowMs)) {
      if (existing.length === 0) {
        clearAllPendingOffers();
      }
      return;
    }

    if (!existing.some((o) => o.campaign_id === item.campaign_id)) {
      existing.push(item);
      localStorage.setItem('pending_offers', JSON.stringify(existing));
    }
  } catch {
    /* ignore storage errors */
  }
}
