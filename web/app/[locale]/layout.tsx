import type { Metadata, Viewport } from 'next';
import '../globals.css';
import { I18nProvider } from '@/components/I18nProvider';
import { dirFor, type Locale } from '@/lib/i18n';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// Only English and Arabic are valid public locales. Anything else is a 404
// rather than a page rendered with a nonsense `lang` attribute.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'ar' }];
}

type PublicLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

/**
 * The public site's root layout. The locale comes from the URL, not from a
 * cookie, so every marketing page can be prerendered and served from the CDN.
 * Cookie-aware rewrites in next.config.ts map the neutral URLs to /en or /ar.
 */
export async function generateMetadata({ params }: PublicLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  return {
    metadataBase: new URL(base),
    alternates: {
      canonical: `/${locale}`,
      languages: { en: '/en', ar: '/ar' },
    },
    title: {
      default: isArabic
        ? 'Tazella — محفظتك المدفوعة مسبقاً للأنشطة المحلية في قطر'
        : 'Tazella — The everyday prepaid wallet for local businesses in Qatar',
      template: '%s · Tazella',
    },
    description: isArabic
      ? 'اشترِ بطاقات الهدايا والباقات المدفوعة مسبقاً ورصيد المتجر من أنشطتك المحلية المفضلة في قطر. احتفظ بها في محفظتك، واستخدمها على دفعات، أو أهدها لمن تحب.'
      : 'Buy gift cards, prepaid bundles and store credit from local businesses in Qatar. Keep them in your wallet, spend in parts, save on bundles, or send them as a gift.',
    openGraph: {
      title: isArabic
        ? 'Tazella — ادفع مقدماً، وفّر، واستخدم في أي وقت'
        : 'Tazella — Pay ahead, save, and spend at local favourites',
      description: isArabic
        ? 'بطاقات هدايا وباقات مدفوعة مسبقاً ورصيد محفظة من أفضل الأنشطة المستقلة في قطر — لنفسك أو كهدية.'
        : 'Gift cards, prepaid bundles and wallet credit from the best independent businesses in Qatar — for yourself or as a gift.',
      type: 'website',
      locale: isArabic ? 'ar_QA' : 'en_US',
    },
  };
}

export default async function PublicLayout({ children, params }: PublicLayoutProps) {
  const { locale } = await params;
  const resolved: Locale = locale === 'ar' ? 'ar' : 'en';

  return (
    <html lang={resolved} dir={dirFor(resolved)}>
      <body>
        <I18nProvider locale={resolved}>{children}</I18nProvider>
      </body>
    </html>
  );
}
