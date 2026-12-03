import type { Metadata, Viewport } from 'next';
import '../globals.css';
import { I18nProvider } from '@/components/I18nProvider';
import { getLocale } from '@/lib/i18n/server';
import { dirFor } from '@/lib/i18n';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Lets the page reach under the notch and the Safari bar, so the sticky
  // headers can sit below them instead of hiding behind.
  viewportFit: 'cover',
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isArabic = locale === 'ar';

  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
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
    },
  };
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Dashboards keep the cookie-driven locale (preferred_language is the
  // fallback for signed-in users), so this root layout stays dynamic.
  const locale = await getLocale();

  return (
    <html lang={locale} dir={dirFor(locale)}>
      <body>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
