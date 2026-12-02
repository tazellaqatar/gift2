'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Download, Smartphone } from 'lucide-react';

const CONFETTI = [
  { left: '4%', delay: '0s', duration: '7.8s', color: '#2B8A7A', size: 10, drift: '-18px' },
  { left: '10%', delay: '1.2s', duration: '8.6s', color: '#F4C7D1', size: 8, drift: '14px' },
  { left: '16%', delay: '0.5s', duration: '7.2s', color: '#E7C46A', size: 12, drift: '-10px' },
  { left: '22%', delay: '2.1s', duration: '9.1s', color: '#B8A7E8', size: 9, drift: '20px' },
  { left: '28%', delay: '0.8s', duration: '7.9s', color: '#2B8A7A', size: 7, drift: '-14px' },
  { left: '34%', delay: '1.7s', duration: '8.3s', color: '#F7D9A8', size: 11, drift: '16px' },
  { left: '40%', delay: '0.2s', duration: '7.4s', color: '#F4C7D1', size: 8, drift: '-20px' },
  { left: '46%', delay: '2.6s', duration: '9.4s', color: '#E7C46A', size: 10, drift: '12px' },
  { left: '52%', delay: '1.1s', duration: '8.1s', color: '#B8A7E8', size: 9, drift: '-16px' },
  { left: '58%', delay: '0.6s', duration: '7.6s', color: '#2B8A7A', size: 12, drift: '18px' },
  { left: '64%', delay: '2.3s', duration: '8.8s', color: '#F4C7D1', size: 7, drift: '-12px' },
  { left: '70%', delay: '1.4s', duration: '7.7s', color: '#E7C46A', size: 10, drift: '15px' },
  { left: '76%', delay: '0.9s', duration: '8.5s', color: '#B8A7E8', size: 8, drift: '-18px' },
  { left: '82%', delay: '2.0s', duration: '9.0s', color: '#2B8A7A', size: 11, drift: '10px' },
  { left: '88%', delay: '1.5s', duration: '7.5s', color: '#F7D9A8', size: 9, drift: '-15px' },
  { left: '94%', delay: '0.4s', duration: '8.2s', color: '#F4C7D1', size: 10, drift: '17px' },
  { left: '7%', delay: '3.0s', duration: '9.6s', color: '#E7C46A', size: 8, drift: '12px' },
  { left: '19%', delay: '3.4s', duration: '8.9s', color: '#B8A7E8', size: 10, drift: '-16px' },
  { left: '31%', delay: '2.8s', duration: '9.2s', color: '#2B8A7A', size: 9, drift: '14px' },
  { left: '43%', delay: '3.6s', duration: '8.7s', color: '#F4C7D1', size: 11, drift: '-10px' },
  { left: '55%', delay: '3.1s', duration: '9.5s', color: '#F7D9A8', size: 7, drift: '19px' },
  { left: '67%', delay: '2.9s', duration: '8.4s', color: '#E7C46A', size: 12, drift: '-13px' },
  { left: '79%', delay: '3.3s', duration: '9.3s', color: '#B8A7E8', size: 8, drift: '16px' },
  { left: '91%', delay: '2.7s', duration: '8.0s', color: '#2B8A7A', size: 10, drift: '-17px' },
  { left: '2%', delay: '4.1s', duration: '9.8s', color: '#F4C7D1', size: 9, drift: '14px' },
  { left: '13%', delay: '4.6s', duration: '10.2s', color: '#E7C46A', size: 11, drift: '-12px' },
  { left: '25%', delay: '3.9s', duration: '9.0s', color: '#B8A7E8', size: 8, drift: '18px' },
  { left: '37%', delay: '4.3s', duration: '10.0s', color: '#2B8A7A', size: 10, drift: '-16px' },
  { left: '49%', delay: '4.8s', duration: '9.4s', color: '#F7D9A8', size: 12, drift: '11px' },
  { left: '61%', delay: '4.0s', duration: '10.1s', color: '#F4C7D1', size: 8, drift: '-19px' },
  { left: '73%', delay: '4.5s', duration: '9.3s', color: '#E7C46A', size: 9, drift: '15px' },
  { left: '85%', delay: '3.8s', duration: '10.3s', color: '#B8A7E8', size: 10, drift: '-13px' },
];

export function ClaimReveal({
  appUrl,
  children,
}: {
  kind?: 'gift' | 'basket';
  label?: string;
  appUrl: string;
  children: ReactNode;
}) {
  return (
    <div className="claim-reveal-page">
      <div className="claim-confetti" aria-hidden="true">
        {CONFETTI.map((piece, i) => (
          <span
            key={i}
            className="claim-confetti-piece"
            style={{
              left: piece.left,
              width: piece.size,
              height: piece.size * 1.45,
              backgroundColor: piece.color,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              ['--drift' as string]: piece.drift,
            }}
          />
        ))}
      </div>

      <div className="claim-reveal-shell">
        <div className="claim-reveal-badge">A gift for you</div>
        <div className="claim-reveal-card">
          {children}
        </div>

        <div className="claim-actions">
          <Link className="btn primary claim-cta" href="/download">
            <Download size={16} /> Download the app
          </Link>
          <a className="btn ghost sm" href={appUrl}>
            <Smartphone size={16} /> I already have the app
          </a>
        </div>
        <p className="small muted claim-app-note">
          Download Tazella to save your gift, read your notes, and redeem it when you&apos;re ready.
        </p>
      </div>
    </div>
  );
}
