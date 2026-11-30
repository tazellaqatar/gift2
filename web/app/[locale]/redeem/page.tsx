import type { Metadata } from 'next';

import { RedeemModal } from '@/components/redeem/RedeemModal';

export const metadata: Metadata = {
  title: 'Pay with a Tazella gift card',
  robots: { index: false, follow: false },
};

type RedeemPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function decimal(value: string | null): number | null {
  if (!value) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
}

/**
 * Standalone hosted redeem modal. Loaded inside a native bottom sheet, so it
 * deliberately sits outside the (site) layout and renders no site navigation.
 *
 * Query parameters: key, order_id, cart_total, currency, locale, merchant.
 */
export default async function RedeemPage({ params, searchParams }: RedeemPageProps) {
  const { locale } = await params;
  const query = await searchParams;

  const requested = first(query.locale);
  const resolvedLocale = requested === 'ar' || (!requested && locale === 'ar') ? 'ar' : 'en';

  return (
    <RedeemModal
      locale={resolvedLocale}
      apiKey={first(query.key)}
      orderId={first(query.order_id)}
      cartTotal={decimal(first(query.cart_total))}
      currency={(first(query.currency) ?? 'QAR').toUpperCase().slice(0, 8)}
      merchantName={first(query.merchant)}
    />
  );
}
