import type { Product } from '@/lib/types';
import { bundleSaving } from '@/lib/catalog';
import { formatMoney } from '@/lib/money';
import { fill, pick, type Locale } from '@/lib/i18n';
import { common } from '@/lib/i18n/common';

/**
 * Prepaid bundle price: the regular one-by-one total struck through, the
 * bundle price, and the saving. Renders nothing for other product kinds.
 */
export function BundlePrice({ product, locale }: { product: Product; locale: Locale }) {
  const saving = bundleSaving(product);
  if (!saving) return null;
  const c = pick(common, locale);
  return (
    <span className="bundle-price">
      <s className="was">{formatMoney(saving.regularMinor, locale)}</s>
      <strong>{formatMoney(saving.bundleMinor, locale)}</strong>
      <span className="tag mint">{fill(c.bundle.save, { percent: saving.percent })}</span>
    </span>
  );
}
