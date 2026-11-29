import { describe, expect, it } from 'vitest';

import { notificationCopy } from './notification-copy';
import type { AppNotification } from './types';

const single: AppNotification = {
  id: 'n1',
  kind: 'received',
  titleKey: 'notifications.received',
  bodyKey: 'notifications.receivedBody',
  created_at: '2026-01-01T00:00:00Z',
  read: false,
};

describe('notificationCopy', () => {
  it('keeps the stored copy for a single gift', () => {
    expect(notificationCopy(single)).toEqual({
      titleKey: 'notifications.received',
      bodyKey: 'notifications.receivedBody',
      bulk: false,
    });
  });

  it('uses plural copy for a batched bulk order', () => {
    expect(notificationCopy({ ...single, count: 4 })).toEqual({
      titleKey: 'notifications.receivedBulkTitle',
      bodyKey: 'notifications.receivedBulkBody',
      bulk: true,
    });
  });
});
