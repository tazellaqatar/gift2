// src/lib/push.ts
// Registering a device for push notifications.
//
// Used to nudge a buyer on the day a scheduled gift comes due, so a gift that
// has to be sent by hand (WhatsApp, SMS or a link) does not sit unseen until
// they open the app. Best-effort: registration never blocks auth or the app,
// and it needs a development build plus an EAS project id to actually receive
// pushes in production.
//
// The system permission prompt is asked exactly once per install and a denial
// is permanent, so it is never raised from sign-in. `registerPushToken` only
// records a token when permission was already granted; `enablePushNotifications`
// is the one place that prompts, and it is called from the priming card on the
// notifications screen, where the person can see why it is being asked.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AndroidImportance, SchedulableTriggerInputTypes } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getSupabase } from './supabase';
import { hasSupabaseConfig } from './env';

const PUSH_PROMPT_KEY = 'tazella.pushPrompt.answered';

export type PushPermission = 'granted' | 'denied' | 'undetermined';

// Show the notification even while the app is in the foreground.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Current permission without prompting. Treats any failure, or web, as denied. */
export async function getPushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'web') return 'denied';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' || status === 'undetermined' ? status : 'denied';
  } catch {
    return 'denied';
  }
}

/** True once the priming card has been answered (either way). */
export async function hasAnsweredPushPrompt(): Promise<boolean> {
  try {
    return Boolean(await AsyncStorage.getItem(PUSH_PROMPT_KEY));
  } catch {
    // If storage is unavailable, stay quiet rather than nagging every visit.
    return true;
  }
}

export async function markPushPromptAnswered(): Promise<void> {
  try {
    await AsyncStorage.setItem(PUSH_PROMPT_KEY, '1');
  } catch {
    // Non-fatal: the card may show once more.
  }
}

/**
 * The EAS project id, or undefined while the app is still unlinked. `app.json`
 * ships a placeholder UUID until `eas init` runs; asking Expo for a push token
 * with it fails every time, so it is treated as "not configured" instead.
 */
function easProjectId(): string | undefined {
  const value = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  // The placeholder shipped in app.json until `eas init` links the project.
  return value.toLowerCase() === '00000000-0000-0000-0000-000000000000' ? undefined : value;
}

async function savePushToken(userId: string): Promise<void> {
  if (!hasSupabaseConfig) return;
  const projectId = easProjectId();
  // Without a linked EAS project there is no token to obtain.
  if (!projectId) return;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData?.data;
    if (!token) return;

    await getSupabase()
      .from('push_tokens')
      .upsert(
        {
          user_id: userId,
          token,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,token' },
      );
  } catch {
    // Push is optional; never block auth or the app.
  }
}

/**
 * Save this device's push token. Never prompts, so it is safe to call on sign-in:
 * it does nothing until the person has granted permission from the priming card.
 */
export async function registerPushToken(userId: string): Promise<void> {
  if ((await getPushPermission()) === 'granted') await savePushToken(userId);
}

/**
 * Raises the system prompt only while it has never been answered, and reports
 * whether notifications can be shown. Shared by the priming card and the wallet
 * reminder, which needs permission before it can schedule anything at all.
 */
export async function ensureNotificationsAllowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await getPushPermission();
    const status =
      current === 'undetermined'
        ? (await Notifications.requestPermissionsAsync()).status
        : current;
    return status === 'granted';
  } catch {
    return false;
  } finally {
    await markPushPromptAnswered();
  }
}

/**
 * The priming flow's "turn on" action: raise the system prompt if it has not
 * been answered, and register the device only if permission is granted. Returns
 * whether notifications ended up enabled.
 */
export async function enablePushNotifications(userId: string): Promise<boolean> {
  if (!hasSupabaseConfig) return false;
  try {
    if (!(await ensureNotificationsAllowed())) return false;
    await savePushToken(userId);
    return true;
  } catch {
    return false;
  }
}

const WALLET_CHANNEL = 'wallet';

/** Every wallet reminder id starts with this, so it can be told apart. */
const REMINDER_PREFIX = 'wallet-expiry-';

/** The card id doubles as the notification id, so a reminder never stacks. */
function reminderId(cardId: string): string {
  return `${REMINDER_PREFIX}${cardId}`;
}

/**
 * One local notification before a balance lapses. The reminder is scheduled on
 * this device (no server involved) and replaces any earlier reminder for the
 * same card, so tapping "Remind me" twice is harmless. Returns whether it was
 * scheduled, so the shelf can say the reminder is off rather than pretend.
 */
export async function scheduleExpiryReminder(input: {
  cardId: string;
  /** Carried into the route so the card opens with its real title. */
  cardName?: string;
  title: string;
  body: string;
  at: Date;
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const when = input.at.getTime();
  if (!Number.isFinite(when) || when <= Date.now()) return false;
  try {
    // Android 13 only raises the permission prompt once a channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(WALLET_CHANNEL, {
        name: 'Wallet reminders',
        importance: AndroidImportance.DEFAULT,
      });
    }
    if (!(await ensureNotificationsAllowed())) return false;
    await Notifications.scheduleNotificationAsync({
      identifier: reminderId(input.cardId),
      content: {
        title: input.title,
        body: input.body,
        data: input.cardName
          ? { cardId: input.cardId, cardName: input.cardName }
          : { cardId: input.cardId },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: input.at,
        channelId: Platform.OS === 'android' ? WALLET_CHANNEL : undefined,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/** Drops the reminder for a card, if one was scheduled. */
export async function cancelExpiryReminder(cardId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(reminderId(cardId));
  } catch {
    // Nothing was scheduled, or notifications are unavailable on this device.
  }
}

/**
 * Drops reminders for cards the wallet no longer lists — spent at the counter,
 * redeemed or removed — so a reminder can never open a dead card. Any other
 * notification on the device is left alone. Called after every successful
 * wallet read, including a cold start, which is when a balance was most likely
 * to have been spent while the app was closed.
 */
export async function pruneExpiryReminders(walletCardIds: Iterable<string>): Promise<void> {
  if (Platform.OS === 'web') return;
  const keep = new Set(walletCardIds);
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const stale = scheduled
      .map((request) => request.identifier)
      .filter((identifier) => identifier.startsWith(REMINDER_PREFIX))
      .filter((identifier) => !keep.has(identifier.slice(REMINDER_PREFIX.length)));
    await Promise.all(stale.map((identifier) => Notifications.cancelScheduledNotificationAsync(identifier)));
  } catch {
    // Notifications are unavailable on this device, so there is nothing to prune.
  }
}
