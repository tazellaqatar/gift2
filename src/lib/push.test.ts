import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cancelExpiryReminder,
  enablePushNotifications,
  getPushPermission,
  hasAnsweredPushPrompt,
  pruneExpiryReminders,
  registerPushToken,
  scheduleExpiryReminder,
} from './push';

// The push module talks to native Expo modules, so every dependency it touches
// is replaced with a spy. `Platform.OS` is a plain object so a test can flip it.
const mocks = vi.hoisted(() => ({
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  getExpoPushTokenAsync: vi.fn(),
  setNotificationHandler: vi.fn(),
  scheduleNotificationAsync: vi.fn(),
  cancelScheduledNotificationAsync: vi.fn(),
  getAllScheduledNotificationsAsync: vi.fn(),
  setNotificationChannelAsync: vi.fn(),
  upsert: vi.fn(),
  getItem: vi.fn(),
  setItem: vi.fn(),
  platform: { OS: 'ios' as string },
  projectId: 'test-project',
}));

vi.mock('react-native', () => ({ Platform: mocks.platform }));

vi.mock('expo-notifications', () => ({
  setNotificationHandler: mocks.setNotificationHandler,
  getPermissionsAsync: mocks.getPermissionsAsync,
  requestPermissionsAsync: mocks.requestPermissionsAsync,
  getExpoPushTokenAsync: mocks.getExpoPushTokenAsync,
  scheduleNotificationAsync: mocks.scheduleNotificationAsync,
  cancelScheduledNotificationAsync: mocks.cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync: mocks.getAllScheduledNotificationsAsync,
  setNotificationChannelAsync: mocks.setNotificationChannelAsync,
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 3 },
}));

vi.mock('expo-constants', () => ({
  default: {
    get expoConfig() {
      return { extra: { eas: { projectId: mocks.projectId } } };
    },
  },
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: mocks.getItem, setItem: mocks.setItem },
}));

vi.mock('./supabase', () => ({
  getSupabase: () => ({ from: () => ({ upsert: mocks.upsert }) }),
}));

vi.mock('./env', () => ({ hasSupabaseConfig: true }));

const TOKEN = 'ExponentPushToken[test-token]';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.platform.OS = 'ios';
  mocks.projectId = 'test-project';
  mocks.getItem.mockResolvedValue(null);
  mocks.setItem.mockResolvedValue(undefined);
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.getExpoPushTokenAsync.mockResolvedValue({ data: TOKEN });
});

describe('sign-in registration', () => {
  it('never asks for permission while the prompt is unanswered', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' });

    await registerPushToken('user-1');

    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocks.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('never asks again after a denial', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'denied' });

    await registerPushToken('user-1');

    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('saves the token when permission was already granted', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });

    await registerPushToken('user-1');

    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(mocks.upsert).toHaveBeenCalledWith(
      {
        user_id: 'user-1',
        token: TOKEN,
        platform: 'ios',
        updated_at: expect.any(String),
      },
      { onConflict: 'user_id,token' },
    );
  });
});

describe('enablePushNotifications', () => {
  it('prompts once and registers when granted', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    mocks.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });

    await expect(enablePushNotifications('user-1')).resolves.toBe(true);

    expect(mocks.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });

  it('does not register when the prompt is denied, and remembers the answer', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    mocks.requestPermissionsAsync.mockResolvedValue({ status: 'denied' });

    await expect(enablePushNotifications('user-1')).resolves.toBe(false);

    expect(mocks.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.setItem).toHaveBeenCalledWith('tazella.pushPrompt.answered', '1');
  });

  it('does not prompt again when the OS already denied permission', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'denied' });

    await expect(enablePushNotifications('user-1')).resolves.toBe(false);

    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('registers without prompting when permission is already granted', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });

    await expect(enablePushNotifications('user-1')).resolves.toBe(true);

    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });

  it('skips token registration while the EAS project id is still the placeholder', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mocks.projectId = '00000000-0000-0000-0000-000000000000';

    await expect(enablePushNotifications('user-1')).resolves.toBe(true);

    // The OS permission is real, but there is no linked project to mint a token.
    expect(mocks.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});

describe('permission reads', () => {
  it('treats the web as denied so nothing is registered there', async () => {
    mocks.platform.OS = 'web';

    await expect(getPushPermission()).resolves.toBe('denied');
    expect(mocks.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('normalises unknown statuses to denied', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'provisional' });

    await expect(getPushPermission()).resolves.toBe('denied');
  });

  it('stays quiet when storage cannot be read', async () => {
    mocks.getItem.mockRejectedValue(new Error('storage unavailable'));

    await expect(hasAnsweredPushPrompt()).resolves.toBe(true);
  });
});

describe('wallet expiry reminders', () => {
  const at = () => new Date(Date.now() + 24 * 60 * 60 * 1000);

  it('schedules one local notification per card, without a token', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mocks.scheduleNotificationAsync.mockResolvedValue('wallet-expiry-card-1');

    await expect(
      scheduleExpiryReminder({
        cardId: 'card-1',
        title: 'KD 5.000 at Café X expires soon',
        body: 'Use it before 1 January.',
        at: at(),
      }),
    ).resolves.toBe(true);

    expect(mocks.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'wallet-expiry-card-1',
      content: {
        title: 'KD 5.000 at Café X expires soon',
        body: 'Use it before 1 January.',
        data: { cardId: 'card-1' },
      },
      trigger: { type: 'date', date: expect.any(Date) },
    });
    expect(mocks.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('carries the card name so the tapped card opens with its title', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mocks.scheduleNotificationAsync.mockResolvedValue('wallet-expiry-card-1');

    await scheduleExpiryReminder({
      cardId: 'card-1',
      cardName: 'Café X',
      title: 't',
      body: 'b',
      at: at(),
    });

    expect(mocks.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ data: { cardId: 'card-1', cardName: 'Café X' } }),
      }),
    );
  });

  it('never schedules a reminder in the past', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });

    await expect(
      scheduleExpiryReminder({
        cardId: 'card-1',
        title: 'Too late',
        body: 'Too late',
        at: new Date(Date.now() - 1000),
      }),
    ).resolves.toBe(false);

    expect(mocks.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('reports a refused reminder when notifications are off', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'denied' });

    await expect(
      scheduleExpiryReminder({ cardId: 'card-1', title: 't', body: 'b', at: at() }),
    ).resolves.toBe(false);

    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocks.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cancels the reminder by card id', async () => {
    mocks.cancelScheduledNotificationAsync.mockResolvedValue(undefined);

    await cancelExpiryReminder('card-1');

    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('wallet-expiry-card-1');
  });
});

describe('reminders for cards that can no longer be used', () => {
  it('cancels the reminder once the card has been redeemed', async () => {
    // card-1 was redeemed at the counter, so the wallet read that follows the
    // redemption no longer lists it. card-2 is still in the wallet.
    mocks.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'wallet-expiry-card-1' },
      { identifier: 'wallet-expiry-card-2' },
    ]);

    await pruneExpiryReminders(['card-2']);

    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('wallet-expiry-card-1');
  });

  it('keeps reminders for cards still in the wallet and other notifications', async () => {
    mocks.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'wallet-expiry-card-1' },
      { identifier: 'gift-delivered-card-2' },
    ]);

    await pruneExpiryReminders(['card-1']);

    expect(mocks.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('stays quiet when the device cannot list its reminders', async () => {
    mocks.getAllScheduledNotificationsAsync.mockRejectedValue(new Error('unavailable'));

    await expect(pruneExpiryReminders(['card-1'])).resolves.toBeUndefined();

    expect(mocks.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });
});
