import type { AppNotification } from './types';

/**
 * Bulk fulfillment stores one batched notification with {count} but reuses the
 * single gift-card keys. Render the plural wording for those rows instead.
 */
export function notificationCopy(item: AppNotification) {
  const bulk = Boolean(item.count) && item.bodyKey === 'notifications.receivedBody';
  return {
    titleKey: bulk ? 'notifications.receivedBulkTitle' : item.titleKey,
    bodyKey: bulk ? 'notifications.receivedBulkBody' : item.bodyKey,
    bulk,
  };
}
