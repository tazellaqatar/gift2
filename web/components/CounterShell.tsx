'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download, Maximize2, Minimize2, ShieldCheck, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { counterSignOut } from '@/lib/actions/counter';

/** Copy for the counter chrome. Passed in already translated by the page. */
export type CounterCopy = {
  install: string;
  installTitle: string;
  installBody: string;
  installIos: string;
  installAndroid: string;
  installDesktop: string;
  installHint: string;
  installUnavailable: string;
  installDismiss: string;
  fullscreen: string;
  exitFullscreen: string;
  signOut: string;
};

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type ScreenWakeLock = {
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
};

type WakeLockCapableNavigator = Navigator & {
  wakeLock?: { request: (type: 'screen') => Promise<ScreenWakeLock> };
  standalone?: boolean;
};

const INSTALL_SEEN_KEY = 'tazella.counter.installSeen';

/**
 * The cashier shell: no dashboard navigation, one screen, meant to be installed
 * on a counter tablet. It keeps the screen awake, registers the (network-only)
 * service worker that makes the page installable, and offers the install steps.
 */
export function CounterShell({
  copy,
  vendorName,
  employeeName,
  signedIn = false,
  children,
}: {
  copy: CounterCopy;
  vendorName?: string;
  employeeName?: string;
  signedIn?: boolean;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'desktop'>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [awake, setAwake] = useState(false);
  const promptRef = useRef<InstallPromptEvent | null>(null);
  const wakeLockRef = useRef<ScreenWakeLock | null>(null);

  // Keep the tablet screen on while the counter page is open. The lock is
  // dropped by the browser whenever the tab is hidden, so it is re-acquired on
  // every return to the page.
  useEffect(() => {
    let cancelled = false;
    const wakeNavigator = navigator as WakeLockCapableNavigator;

    async function acquire() {
      if (!wakeNavigator.wakeLock || document.visibilityState !== 'visible') return;
      try {
        const lock = await wakeNavigator.wakeLock.request('screen');
        if (cancelled) {
          await lock.release().catch(() => {});
          return;
        }
        wakeLockRef.current = lock;
        setAwake(true);
        lock.addEventListener('release', () => {
          if (wakeLockRef.current === lock) {
            wakeLockRef.current = null;
            setAwake(false);
          }
        });
      } catch {
        // Unsupported, low battery or a browser policy refusal. The page still
        // works; the device's own display timeout applies.
        setAwake(false);
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') void acquire();
    }

    void acquire();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const lock = wakeLockRef.current;
      wakeLockRef.current = null;
      if (lock) void lock.release().catch(() => {});
    };
  }, []);

  // Installability needs a service worker. This one caches nothing, so a
  // balance can never be served stale.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/counter/sw.js').catch(() => {
      // A failed registration only costs installability, never redemption.
    });
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)');
    const update = () =>
      setStandalone(media.matches || (navigator as WakeLockCapableNavigator).standalone === true);
    update();

    const userAgent = navigator.userAgent;
    const isIpadOs = /macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1;
    if (/iphone|ipad|ipod/i.test(userAgent) || isIpadOs) setPlatform('ios');
    else if (/android/i.test(userAgent)) setPlatform('android');

    function onBeforeInstall(event: Event) {
      event.preventDefault();
      promptRef.current = event as InstallPromptEvent;
      setCanPrompt(true);
    }

    media.addEventListener('change', update);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    setReady(true);

    return () => {
      media.removeEventListener('change', update);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    function onFullscreenChange() {
      setFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Point a vendor at the install steps the first time they open the counter in
  // a browser, then stay out of the way.
  useEffect(() => {
    if (!ready || standalone) return;
    try {
      if (window.localStorage.getItem(INSTALL_SEEN_KEY) === '1') return;
      window.localStorage.setItem(INSTALL_SEEN_KEY, '1');
    } catch {
      return;
    }
    setInstallOpen(true);
  }, [ready, standalone]);

  async function install() {
    const event = promptRef.current;
    if (!event) {
      setInstallOpen(true);
      return;
    }
    try {
      await event.prompt();
      await event.userChoice;
    } catch {
      // The browser withdrew the prompt; the manual steps still apply.
    }
    promptRef.current = null;
    setCanPrompt(false);
    setInstallOpen(false);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Not every embedded browser allows full screen.
    }
  }

  return (
    <div className="pos">
      <header className="pos-bar">
        <div className="pos-bar-brand">
          <Logo href="/counter" />
          <div className="pos-bar-name">
            <span className="small muted">{vendorName ?? 'Tazella Counter'}</span>
            <strong>{employeeName ?? 'Counter'}</strong>
          </div>
        </div>
        <div className="pos-bar-actions">
          {standalone ? null : (
            <button className="btn sm" type="button" onClick={install}>
              <Download size={15} /> {copy.install}
            </button>
          )}
          <button
            className="btn sm ghost"
            type="button"
            onClick={toggleFullscreen}
            aria-pressed={fullscreen}
          >
            {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            {fullscreen ? copy.exitFullscreen : copy.fullscreen}
          </button>
          {signedIn ? (
            <form action={counterSignOut}>
              <button className="btn sm ghost" type="submit">
                {copy.signOut}
              </button>
            </form>
          ) : null}
        </div>
      </header>

      {installOpen ? (
        <section className="pos-install" aria-label={copy.installTitle}>
          <div className="pos-install-head">
            <h2>{copy.installTitle}</h2>
            <button
              className="btn sm ghost"
              type="button"
              onClick={() => setInstallOpen(false)}
              aria-label={copy.installDismiss}
            >
              <X size={15} />
            </button>
          </div>
          <p className="small">{copy.installBody}</p>
          <ol>
            <li>{platform === 'ios' ? copy.installIos : platform === 'android' ? copy.installAndroid : copy.installDesktop}</li>
            <li>{copy.installHint}</li>
          </ol>
          {canPrompt ? (
            <div>
              <button className="btn sm" type="button" onClick={install}>
                <Download size={15} /> {copy.install}
              </button>
            </div>
          ) : (
            <p className="pos-hint">
              <ShieldCheck size={14} aria-hidden="true" /> {copy.installUnavailable}
            </p>
          )}
        </section>
      ) : null}

      <main className="pos-content">{children}</main>

      <p className="visually-hidden" aria-live="polite">
        {awake ? 'Screen lock is off while the counter is open.' : ''}
      </p>
    </div>
  );
}
