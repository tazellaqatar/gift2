import { describe, expect, it } from 'vitest';

import { branchDistances, distanceMeters, expiryReminderAt, formatDistance } from './wallet';
import type { BusinessLocation, GiftCard } from './types';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

function card(expires_at: string | null): GiftCard {
  return {
    id: 'card-1',
    offer_id: 'offer-1',
    order_id: null,
    buyer_id: null,
    recipient_name: null,
    recipient_email: null,
    original_value_minor: 5000,
    status: 'claimed',
    claim_token_hash: null,
    claimed_by: null,
    claimed_at: null,
    expires_at,
    created_at: '2026-01-01T00:00:00.000Z',
    balance_minor: 5000,
  };
}

describe('expiryReminderAt', () => {
  const now = Date.parse('2026-12-01T12:00:00.000Z');

  it('three days before the value lapses', () => {
    const expires = new Date(now + 10 * DAY).toISOString();

    expect(expiryReminderAt(card(expires), 3, now)?.toISOString()).toBe(
      new Date(now + 7 * DAY).toISOString(),
    );
  });

  it('moves to an hour from now when the lead time already passed', () => {
    const expires = new Date(now + 2 * DAY).toISOString();

    expect(expiryReminderAt(card(expires), 3, now)?.toISOString()).toBe(
      new Date(now + HOUR).toISOString(),
    );
  });

  it('skips a card that lapses within the hour', () => {
    const expires = new Date(now + 30 * 60_000).toISOString();

    expect(expiryReminderAt(card(expires), 3, now)).toBeNull();
  });

  it('skips a card with no expiry or one that already lapsed', () => {
    expect(expiryReminderAt(card(null), 3, now)).toBeNull();
    expect(expiryReminderAt(card(new Date(now - DAY).toISOString()), 3, now)).toBeNull();
  });

  it('skips an unreadable expiry', () => {
    expect(expiryReminderAt(card('not-a-date'), 3, now)).toBeNull();
  });
});

describe('branch distance', () => {
  const doha = { latitude: 25.2854, longitude: 51.531 }; // West Bay
  const souq = { latitude: 25.2867, longitude: 51.5335 };
  const thePearl = { latitude: 25.3682, longitude: 51.5507 };

  it('measures a real distance instead of a degree difference', () => {
    // About 9.3 km between West Bay and The Pearl.
    expect(distanceMeters(doha, thePearl)).toBeGreaterThan(9000);
    expect(distanceMeters(doha, thePearl)).toBeLessThan(9700);
    expect(distanceMeters(doha, doha)).toBe(0);
  });

  it('orders mapped branches nearest first and leaves unmapped ones last', () => {
    const branches = [
      { id: 'unmapped', area: 'Online', latitude: null, longitude: null },
      { id: 'pearl', area: 'The Pearl', ...thePearl },
      { id: 'souq', area: 'Souq', ...souq },
    ];

    const ranked = branchDistances(branches, doha);

    expect(ranked.map((row) => row.branch.id)).toEqual(['souq', 'pearl', 'unmapped']);
    expect(ranked[0]?.meters).toBeLessThan(500);
    expect(ranked[2]?.meters).toBeNull();
  });

  it('keeps the existing order while the device has no position', () => {
    const branches: BusinessLocation[] = [
      { id: 'a', vendorId: 'v', area: 'A', address: '', hours: '' },
      { id: 'b', vendorId: 'v', area: 'B', address: '', hours: '' },
    ];

    const ranked = branchDistances(branches, null);

    expect(ranked.map((row) => row.branch.id)).toEqual(['a', 'b']);
    expect(ranked.map((row) => row.meters)).toEqual([null, null]);
  });

  it('formats metres and kilometres for people', () => {
    expect(formatDistance(420)).toBe('0.4');
    expect(formatDistance(1240)).toBe('1');
    expect(formatDistance(2560)).toBe('3');
  });
});
