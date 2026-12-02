import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Image as ImageIcon, Play, Video } from 'lucide-react';

import { ClaimReveal } from '@/components/claim/ClaimReveal';
import { Logo } from '@/components/Logo';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatMoney } from '@/lib/money';
import { getLocale } from '@/lib/i18n/server';

export const metadata: Metadata = { title: 'You received a gift' };

/**
 * The public side of a claim link. The recipient taps the envelope or book to
 * reveal the gift, then opens the app to claim it. The token only ever goes to
 * the database, which hashes it; no raw token is rendered into the page.
 */
export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const locale = await getLocale();

  // claim_preview is service-role only: it needs the visitor's address to apply
  // the per-caller limit, and only a server can be trusted to supply it.
  const headerStore = await headers();
  const visitorIp =
    headerStore.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headerStore.get('x-real-ip') ||
    null;

  const admin = createAdminClient();

  // Safe public preview with static demo data (no DB, no real claim).
  if (token === 'demo-preview') {
    const gift = {
      product_title: 'Coffee & Dessert Treat',
      vendor_name: 'Brew & Bloom Cafe',
      amount_minor: 15000,
      sender_name: 'Sara',
      gift_message: 'Hope this makes your day a little sweeter. Enjoy your coffee and take a moment for yourself!',
      gift_cover_id: null,
      gift_media: null,
    } as any;
    const appUrl = `tazella://claim/${token}`;
    return (
      <main className="section">
        <div className="container" style={{ maxWidth: 640 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <Logo />
          </div>
          <ClaimReveal kind="gift" label={gift.product_title ?? 'Tazella gift card'} appUrl={appUrl}>
            <p className="eyebrow mint" style={{ marginTop: 12 }}>
              {gift.sender_name ? `${gift.sender_name} sent you a gift` : 'You received a gift card'}
            </p>
            <h1 style={{ marginTop: 8 }}>{gift.product_title ?? 'Tazella gift card'}</h1>
            <p className="muted" style={{ marginTop: 8 }}>
              {gift.vendor_name ?? 'Tazella'}
              {gift.amount_minor > 0 ? <> · {formatMoney(gift.amount_minor, locale)}</> : null}
            </p>
            {gift.gift_message ? (
              <p className="small" style={{ marginTop: 16, padding: 14, borderLeft: '3px solid var(--ink)', background: 'var(--surface-soft)', textAlign: 'start' }}>
                {gift.gift_message}
              </p>
            ) : null}
            <p className="small muted" style={{ marginTop: 14 }}>
              Download the app to save your gift, read your notes, and redeem it when you&apos;re ready.
            </p>
          </ClaimReveal>
        </div>
      </main>
    );
  }

  const preview = await admin.rpc('claim_preview', { p_token: token, p_source: visitorIp });
  if (preview.error) throw new Error(`claim_preview failed: ${preview.error.message}`);
  const data: unknown = preview.data;
  const gift = (Array.isArray(data) ? data[0] : data) as any | null;

  // A basket claim token is not a gift-card token. Try the basket preview before
  // declaring the link invalid, so a gift-box link works on the web too.
  let basket: any | null = null;
  if (!gift) {
    const basketPreview = await admin.rpc('basket_claim_preview', {
      p_token: token,
      p_source: visitorIp,
    });
    if (basketPreview.error) {
      throw new Error(`basket_claim_preview failed: ${basketPreview.error.message}`);
    }
    basket = (Array.isArray(basketPreview.data) ? basketPreview.data[0] : basketPreview.data) ?? null;
  }

  if (!gift && !basket) notFound();

  const amount = Number(gift?.amount_minor ?? 0);
  const appUrl = `tazella://claim/${token}`;

  if (basket) {
    const total = Number(basket.total_minor ?? 0);
    const itemCount = Number(basket.item_count ?? 0);
    return (
      <main className="section">
        <div className="container" style={{ maxWidth: 640 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <Logo />
          </div>
          <ClaimReveal
            kind="basket"
            label={basket.name ?? 'Tazella gift box'}
            appUrl={appUrl}
          >
            <p className="eyebrow mint" style={{ marginTop: 8 }}>
              {basket.creator_name
                ? `${basket.creator_name} sent you a gift box`
                : 'You received a gift box'}
            </p>
            <h1 style={{ marginTop: 8 }}>{basket.name ?? 'Tazella gift box'}</h1>
            <p className="muted" style={{ marginTop: 8 }}>
              {basket.recipient_name ? `For ${basket.recipient_name}` : 'A gift box for you'}
              {itemCount > 0 ? <> · {itemCount} gift cards</> : null}
              {total > 0 ? <> · {formatMoney(total, locale)}</> : null}
            </p>
            {basket.note ? (
              <p className="small" style={{ marginTop: 16, padding: 14, borderLeft: '3px solid var(--ink)', background: 'var(--surface-soft)', textAlign: 'start' }}>
                {basket.note}
              </p>
            ) : null}
            <p className="small muted" style={{ marginTop: 14 }}>
              Download the app to save this gift box, read the notes, and keep all its gift cards in your wallet.
            </p>
          </ClaimReveal>
        </div>
      </main>
    );
  }

  // Uploaded covers are stored by id; built-in designs have no image row.
  let coverImage: string | null = null;
  if (gift.gift_cover_id) {
    const { data: cover } = await admin
      .from('gift_covers')
      .select('image_url')
      .eq('id', gift.gift_cover_id)
      .maybeSingle();
    coverImage = (cover?.image_url as string) ?? null;
  }
  const rawMedia = gift.gift_media as
    | { type: string; url: string; mimeType?: string | null }
    | Array<{ type: string; url: string; mimeType?: string | null }>
    | null;
  const mediaList = Array.isArray(rawMedia) ? rawMedia : rawMedia ? [rawMedia] : [];

  return (
    <main className="section">
      <div className="container" style={{ maxWidth: 640 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <Logo />
        </div>
        <ClaimReveal kind="gift" label={gift.product_title ?? 'Tazella gift card'} appUrl={appUrl}>
          {coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverImage}
              alt={gift.product_title ?? 'Gift card'}
              style={{ width: '100%', maxWidth: 220, borderRadius: 14, margin: '0 auto' }}
            />
          ) : null}
          <p className="eyebrow mint" style={{ marginTop: 12 }}>
            {gift.sender_name ? `${gift.sender_name} sent you a gift` : 'You received a gift card'}
          </p>
          <h1 style={{ marginTop: 8 }}>{gift.product_title ?? 'Tazella gift card'}</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            {gift.vendor_name ?? 'Tazella'}
            {amount > 0 ? <> · {formatMoney(amount, locale)}</> : null}
          </p>

          {mediaList.filter((item) => item?.url).map((media, index) => (
            <div key={`${media.url}-${index}`} style={{ marginTop: 16 }}>
              {media.type === 'video' ? (
                <video src={media.url} controls style={{ width: '100%', borderRadius: 12 }} />
              ) : media.type === 'audio' ? (
                <audio src={media.url} controls style={{ width: '100%' }} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={media.url} alt="Gift attachment" style={{ width: '100%', borderRadius: 12 }} />
              )}
              <p className="small muted" style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                {media.type === 'video' ? <Video size={14} /> : media.type === 'audio' ? <Play size={14} /> : <ImageIcon size={14} />}
                {media.type === 'gif' ? 'Animated GIF' : media.type}
              </p>
            </div>
          ))}

          {gift.gift_message ? (
            <p className="small" style={{ marginTop: 16, padding: 14, borderLeft: '3px solid var(--ink)', background: 'var(--surface-soft)', textAlign: 'start' }}>
              {gift.gift_message}
            </p>
          ) : null}
          <p className="small muted" style={{ marginTop: 14 }}>
            Download the app to save your gift, read your notes, and redeem it when you&apos;re ready.
          </p>
        </ClaimReveal>
      </div>
    </main>
  );
}
