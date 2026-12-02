import type { Metadata } from 'next';
import { Gift, KeyRound, ReceiptText, Store } from 'lucide-react';
import {
  CompareCards,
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
  const t = pick(site, locale).partnerSignup;
  return { title: t.metaTitle, description: t.metaDescription };
}

export default async function BecomePartnerPage() {
  const locale = await getPublicLocale();
  const t = pick(site, locale).partnerSignup;

  return (
    <>
      <JoinHero
        eyebrow={t.hero.eyebrow}
        title={t.hero.title}
        lede={t.hero.lede}
        primary={t.hero.primary}
        primaryHref="/enterprise/register"
        secondary={t.hero.secondary}
        secondaryHref="/contact"
        trust={[t.hero.trustOne, t.hero.trustTwo, t.hero.trustThree]}
        tiles={[
          { icon: KeyRound, title: t.why.cards[0].title, body: t.why.cards[0].body, tone: 'mint' },
          {
            icon: Store,
            title: t.why.cards[1].title,
            body: t.why.cards[1].body,
            tone: 'lavender',
          },
          {
            icon: ReceiptText,
            title: t.why.cards[3].title,
            body: t.why.cards[3].body,
            tone: 'coral',
          },
        ]}
      />

      <WhyJoin
        eyebrow={t.why.eyebrow}
        title={t.why.title}
        body={t.why.body}
        cards={[
          { icon: KeyRound, title: t.why.cards[0].title, body: t.why.cards[0].body },
          {
            icon: Store,
            title: t.why.cards[1].title,
            body: t.why.cards[1].body,
            tone: 'lavender',
          },
          {
            icon: Gift,
            title: t.why.cards[2].title,
            body: t.why.cards[2].body,
            tone: 'coral',
          },
          {
            icon: ReceiptText,
            title: t.why.cards[3].title,
            body: t.why.cards[3].body,
            tone: 'gold',
          },
        ]}
      />

      <CompareCards
        eyebrow={t.difference.eyebrow}
        title={t.difference.title}
        body={t.difference.body}
        options={[
          {
            title: t.difference.vendorTitle,
            body: t.difference.vendorBody,
            cta: t.difference.vendorCta,
            href: '/become-a-vendor',
            icon: Gift,
          },
          {
            title: t.difference.partnerTitle,
            body: t.difference.partnerBody,
            cta: t.difference.partnerCta,
            href: '/enterprise/register',
            icon: KeyRound,
            current: t.difference.current,
          },
        ]}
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
        primaryHref="/enterprise/register"
        secondary={t.cta.secondary}
        secondaryHref="/become-a-vendor"
        icon={KeyRound}
      />
    </>
  );
}
