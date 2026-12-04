// src/lib/wallet.ts
// Pure-ish helpers for the wallet shelves. Reading the clock lives here rather
// than inside a component render, so the screens stay render-pure.
import type { GiftCard } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

function expiryTime(card: GiftCard): number | null {
  if (!card.expires_at) return null;
  const time = new Date(card.expires_at).getTime();
  return Number.isFinite(time) ? time : null;
}

/** Cards whose value lapses inside the window (default 30 days). */
export function cardsExpiringSoon(cards: GiftCard[], days = 30): GiftCard[] {
  const now = Date.now();
  const limit = now + days * DAY_MS;
  return cards.filter((card) => {
    const time = expiryTime(card);
    return time !== null && time > now && time <= limit;
  });
}

/** How many cards lapse inside the window (default 30 days). */
export function countExpiringSoon(cards: GiftCard[], days = 30): number {
  return cardsExpiringSoon(cards, days).length;
}

/**
 * A card that can still be spent: the wallet keeps used cards for history, so a
 * card that was redeemed, has expired or was voided is no longer usable.
 */
export function isUsableCard(card: GiftCard): boolean {
  return card.status !== 'redeemed' && card.status !== 'expired' && card.status !== 'voided';
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * When the one-tap reminder should fire: a few days before the value lapses,
 * so there is still time to spend it. A card that lapses sooner than that is
 * nudged in an hour instead of silently skipping the reminder, and a card that
 * lapses within the hour gets none, because a reminder would arrive too late.
 */
export function expiryReminderAt(card: GiftCard, days = 3, now = Date.now()): Date | null {
  const expires = expiryTime(card);
  if (expires === null || expires <= now) return null;
  const target = Math.max(expires - days * DAY_MS, now + HOUR_MS);
  return target < expires ? new Date(target) : null;
}

/** A point the device and a branch both report. */
export interface GeoPoint {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_M = 6_371_000;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance in metres between two points (haversine). */
export function distanceMeters(from: GeoPoint, to: GeoPoint): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a)));
}

/**
 * Branches ordered by real distance from `from`. A branch without coordinates
 * cannot be ranked, so it keeps its order after every branch that can be, and
 * with no origin the list is returned in its existing (primary-first) order.
 */
export function branchDistances<
  T extends { latitude?: number | null; longitude?: number | null },
>(branches: T[], from: GeoPoint | null): { branch: T; meters: number | null }[] {
  const rows = branches.map((branch) => ({
    branch,
    meters:
      from && typeof branch.latitude === 'number' && typeof branch.longitude === 'number'
        ? distanceMeters(from, { latitude: branch.latitude, longitude: branch.longitude })
        : null,
  }));
  if (!from) return rows;
  return rows.sort(
    (a, b) => (a.meters ?? Number.POSITIVE_INFINITY) - (b.meters ?? Number.POSITIVE_INFINITY),
  );
}

/** A distance a person can read: metres under a kilometre, else whole km. */
export function formatDistance(meters: number): string {
  return meters < 950 ? (meters / 1000).toFixed(1) : String(Math.round(meters / 1000));
}
