import { useEffect, useRef } from 'react';
import * as Updates from 'expo-updates';

/**
 * Checks for an over-the-air update once per app launch and applies it by
 * reloading when one is available. Only does real work in a built (non-dev)
 * app where expo-updates is enabled; in Expo Go / dev clients it is a no-op.
 */
export function useOtaUpdates(enabled: boolean) {
  const ran = useRef(false);
  useEffect(() => {
    if (!enabled || ran.current) return;
    ran.current = true;
    if (__DEV__ || !Updates.isEnabled) return;

    let cancelled = false;
    (async () => {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (cancelled || !result.isAvailable) return;
        await Updates.fetchUpdateAsync();
        if (cancelled) return;
        await Updates.reloadAsync();
      } catch (err) {
        // Never block the app on an update failure.
        if (__DEV__) console.warn('OTA update check failed', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled]);
}