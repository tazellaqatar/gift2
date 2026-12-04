// src/lib/reminder-taps.ts
//
// A wallet reminder that is tapped has to land on the card it is about, not on
// whatever screen was open. A local reminder carries the card id in its data, so
// this listens for the tap, and for the tap that launched the app, and opens the
// card once. Reminders are the only notifications with a `cardId`, so anything
// else is left to the screens that own it.
import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';

import { cardHref, pushOnce } from './navigation';

/** The data our reminder carries into the notification. */
export interface ReminderData {
  cardId?: unknown;
  cardName?: unknown;
}

/** The card a notification tap points at, or null when it is not a reminder. */
export function reminderCardTarget(
  data: ReminderData | null | undefined,
): { id: string; name?: string } | null {
  const id = data?.cardId;
  if (typeof id !== 'string' || !id) return null;
  const name =
    typeof data?.cardName === 'string' && data.cardName ? data.cardName : undefined;
  return { id, name };
}

/**
 * Follows reminder taps while `enabled` is true. It is enabled once the app has
 * finished loading, so the card is opened inside a mounted router rather than
 * during the splash screen.
 */
export function useReminderTaps(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;

    function open(data: ReminderData | null | undefined) {
      const target = reminderCardTarget(data);
      if (!target) return;
      pushOnce(cardHref({ id: target.id, name: target.name }));
    }

    // The reminder that launched the app is handled once, then cleared so a
    // later reload does not reopen the same card.
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!active || !response) return null;
        open(response.notification.request.content.data);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch(() => undefined);

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      open(response.notification.request.content.data);
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [enabled]);
}
