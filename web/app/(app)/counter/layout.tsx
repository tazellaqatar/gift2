import type { Metadata, Viewport } from 'next';

// The counter app is installed from the browser. Its manifest lives at
// /pos/manifest.webmanifest and starts at /counter (the code screen).
export const metadata: Metadata = {
  title: 'Tazella Counter',
  description: 'Redeem Tazella gift cards and experience vouchers at the counter.',
  applicationName: 'Tazella Counter',
  manifest: '/pos/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Tazella Counter', statusBarStyle: 'default' },
  icons: { apple: '/pos/apple-touch-icon.png' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#72c2b8',
};

export default function CounterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
