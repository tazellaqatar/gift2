'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Download, Gift, Smartphone } from 'lucide-react';

/**
 * The fun part of opening a gift link: tap the envelope (a gift card) or the
 * book (a gift box) to reveal what is inside, then continue into the app.
 * Everything is CSS so it works on the public site without the app installed.
 */
export function ClaimReveal({
  kind,
  label,
  appUrl,
  children,
}: {
  kind: 'gift' | 'basket';
  label: string;
  appUrl: string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  const isBook = kind === 'basket';

  return (
    <div className={`claim-stage${opened ? ' is-open' : ''}`}>
      {!opened ? (
        <>
          <div className="claim-sparks" aria-hidden="true">
            <i /><i /><i /><i /><i /><i /><i /><i />
          </div>
          <button
            type="button"
            className={isBook ? 'claim-book' : 'claim-envelope'}
            onClick={() => setOpened(true)}
            aria-label={isBook ? 'Open the gift book' : 'Open the envelope'}
          >
            {isBook ? (
              <>
                <span className="claim-book-pages" />
                <span className="claim-book-cover">
                  <span className="claim-tape" />
                  <span className="claim-book-label">{label}</span>
                  <span className="claim-book-mark"><Gift size={30} /></span>
                  <span className="claim-book-foot">a gift box for you</span>
                </span>
              </>
            ) : (
              <>
                <span className="claim-letter">
                  <span className="claim-letter-label">{label}</span>
                  <span className="claim-letter-seal">✦</span>
                </span>
                <span className="claim-envelope-flap" />
                <span className="claim-envelope-body" />
              </>
            )}
          </button>
          <p className="claim-hint">{isBook ? 'Tap the book to open it' : 'Tap the envelope to open it'}</p>
        </>
      ) : (
        <div className="claim-revealed">
          <div className="claim-sparks claim-sparks-open" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>
          <div className="claim-revealed-pop">{isBook ? '📖' : '🎁'}</div>
          {children}
          <div className="claim-actions">
            <Link className="btn primary claim-cta" href="/download">
              <Download size={16} /> Download the app
            </Link>
            <a className="btn ghost sm" href={appUrl}>
              <Smartphone size={16} /> I already have the app
            </a>
          </div>
          <p className="small muted claim-app-note">
            Download Tazella to save this gift, see your notes, and redeem it when you&apos;re ready.
          </p>
        </div>
      )}
    </div>
  );
}
