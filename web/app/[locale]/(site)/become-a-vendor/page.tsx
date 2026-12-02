import type { Metadata } from 'next';
import {
  BadgeCheck,
  Gift,
  Globe2,
  Layers3,
  Plug,
  ReceiptText,
  Smartphone,
  Store,
  Wallet,
} from 'lucide-react';
import {
  FeatureGrid,
  JoinCta,
  JoinHero,
  JoinSteps,
  WhyJoin,
} from '@/components/AudienceSections';
import { pick } from '@/lib/i18n';
import { getPublicLocale } from '@/lib/i18n/server';
import { site } from '@/lib/i18n/site';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getPublicLocale();
  const t = pick(site, locale).vendorSignup;
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function BecomeVendorPage() {
  const locale = await getPublicLocale();
  const t = pick(site, locale).vendorSignup;

  return (
    <>
      <JoinHero
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        lede={t.hero.lede}
        primary={t.hero.primary}
        primaryHref="/vendor/register"
        secondary={t.hero.secondary}
        secondaryHref="/plug-in-integrations"
        trust={[t.hero.trustOne, t.hero.trustTwo, t.hero.trustThree]}
        tiles={[
          { icon: Gift, title: t.why.cards[0].title, body: t.why.cards[0].body, tone: 'mint' },
          {
            icon: ReceiptText,
            title: t.why.cards[1].title,
            body: t.why.cards[1].body,
            tone: 'lavender',
          },
          { icon: Store, title: t.why.cards[2].title, body: t.why.cards[2].body, tone: 'coral' },
        ]}
      />

      <WhyJoin
        eyebrow={t.why.eyebrow}
        title={t.why.title}
        body={t.why.body}
        cards={[
          { icon: Gift, title: t.why.cards[0].title, body: t.why.cards[0].body },
          {
            icon: ReceiptText,
            title: t.why.cards[1].title,
            body: t.why.cards[1].body,
            tone: 'lavender',
          },
          { icon: Store, title: t.why.cards[2].title, body: t.why.cards[2].body, tone: 'coral' },
          {
            icon: BadgeCheck,
            title: t.why.cards[3].title,
            body: t.why.cards[3].body,
            tone: 'gold',
          },
        ]}
      />

      <FeatureGrid
        eyebrow={t.integrations.eyebrow}
        title={t.integrations.title}
        body={t.integrations.body}
        cards={[
          {
            icon: Plug,
            title: t.integrations.cards[0].title,
            body: t.integrations.cards[0].body,
          },
          {
            icon: Globe2,
            title: t.integrations.cards[1].title,
            body: t.integrations.cards[1].body,
            tone: 'lavender',
          },
          {
            icon: Layers3,
            title: t.integrations.cards[2].title,
            body: t.integrations.cards[2].body,
            tone: 'coral',
          },
          {
            icon: Smartphone,
            title: t.integrations.cards[3].title,
            body: t.integrations.cards[3].body,
            tone: 'gold',
          },
        ]}
        note={t.integrations.note}
        cta={t.integrations.cta}
        ctaHref="/plug-in-integrations"
      />

      <JoinSteps
        eyebrow={t.steps.eyebrow}
        title={t.steps.title}
        body={t.steps.body}
        checks={[t.steps.check1, t.steps.check2, t.steps.check3, t.steps.check4]}
        timeline={t.steps.timeline}
      />

      <JoinCta
        eyebrow={t.cta.eyebrow}
        title={t.cta.title}
        body={t.cta.body}
        primary={t.cta.primary}
        primaryHref="/vendor/register"
        secondary={t.cta.secondary}
        secondaryHref="/contact"
        icon={Wallet}
      />
    </>
  );
}
