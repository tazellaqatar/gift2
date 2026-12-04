import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Gift } from 'lucide-react';
import { BundlePrice } from '@/components/BundlePrice';
import { getMarketplaceSnapshot } from '@/lib/public-cache';
import { bundleSaving, priceLabel, productTone } from '@/lib/catalog';
import { site } from '@/lib/i18n/site';
import { common } from '@/lib/i18n/common';
import { pick } from '@/lib/i18n';
import { getPublicLocale } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getPublicLocale();
  const t = pick(site, locale).home;
  return {
    title: t.offersTitle,
    description: t.offersLede,
  };
}

/**
 * Every live offer on the marketplace, including prepaid bundles. Until this
 * page existed the value proposition was stronger than the navigation: there
 * was no plain place to browse offers without going through a shop.
 */
export default async function OffersPage() {
  const locale = await getPublicLocale();
  const t = pick(site, locale).home;
  const c = pick(common, locale);
  const { offers } = await getMarketplaceSnapshot();

  return (
    <div className="container section">
      <div className="section-head">
        <div className="copy">
          <h1>{t.offersTitle}</h1>
          <p>{t.offersLede}</p>
        </div>
        <Link className="btn sm" href="/vendors">
          {t.browseBusinesses} <ArrowRight size={16} />
        </Link>
      </div>

      {offers.length === 0 ? (
        <div className="empty">
          <h3>{t.offersEmpty}</h3>
          <p>{t.offersEmptyBody}</p>
        </div>
      ) : (
        <div className="offer-grid">
          {offers.map((offer) => {
            const saving = bundleSaving(offer);
            return (
              <Link
                className="offer-card"
                key={offer.id}
                href={`/vendors/${offer.partner?.slug ?? offer.vendors?.slug ?? offer.vendor_id ?? offer.partner_id ?? ''}`}
              >
                <div className={`offer-art ${productTone(offer)}`}>
                  <span className="tag">
                    {saving ? c.bundle.label : offer.fulfilment_type === 'experience' ? c.fulfilment.experience : c.fulfilment.gift_card}
                  </span>
                  <Gift size={34} />
                </div>
                <div className="offer-body">
                  <span className="small muted">
                    {offer.partner?.name ?? offer.vendors?.name ?? t.tazellaPartner}
                  </span>
                  <h3>{offer.title}</h3>
                  <div className="offer-meta">
                    {saving ? (
                      <BundlePrice product={offer} locale={locale} />
                    ) : (
                      <strong>{priceLabel(offer, locale)}</strong>
                    )}
                    <span className="small muted">{offer.location ?? t.qatar}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
