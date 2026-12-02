// web/components/AudienceSections.tsx
// Shared building blocks for the two "join us" pages: become a vendor and
// become a partner. Keeping the markup here means the two pages differ only in
// their words, links and icons.
import Link from 'next/link';
import { ArrowRight, Check, Sparkles, type LucideIcon } from 'lucide-react';

type Tone = 'mint' | 'lavender' | 'coral' | 'gold' | 'sky';

export type AudienceCard = {
  icon: LucideIcon;
  title: string;
  body: string;
  tone?: Tone;
};

export type AudienceStep = { title: string; body: string };

const TILE_POSITIONS = ['one', 'two', 'three'] as const;

export function JoinHero({
  eyebrow,
  title,
  lede,
  primary,
  primaryHref,
  secondary,
  secondaryHref,
  trust,
  tiles,
}: {
  eyebrow: string;
  title: string;
  lede: string;
  primary: string;
  primaryHref: string;
  secondary: string;
  secondaryHref: string;
  trust: string[];
  tiles: AudienceCard[];
}) {
  return (
    <section className="page-hero split">
      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="eyebrow coral">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="lede">{lede}</p>
          <div className="btn-row">
            <Link className="btn primary lg" href={primaryHref}>
              {primary} <ArrowRight size={18} />
            </Link>
            <Link className="btn ghost lg" href={secondaryHref}>
              {secondary}
            </Link>
          </div>
          <div className="hero-trust">
            {trust.map((item) => (
              <span key={item}>
                <Check size={16} /> {item}
              </span>
            ))}
          </div>
        </div>
        <div className="enterprise-art" aria-hidden="true">
          {tiles.slice(0, 3).map((tile, index) => {
            const Icon = tile.icon;
            return (
              <div
                key={tile.title}
                className={`card ${tile.tone ?? 'mint'} enterprise-tile ${TILE_POSITIONS[index]}`}
              >
                <Icon size={22} />
                <strong>{tile.title}</strong>
                <span className="small">{tile.body}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function WhyJoin({
  eyebrow,
  title,
  body,
  cards,
}: {
  eyebrow: string;
  title: string;
  body: string;
  cards: AudienceCard[];
}) {
  return (
    <section className="container section">
      <div className="section-head">
        <div className="copy">
          <span className="eyebrow mint">{eyebrow}</span>
          <h2>{title}</h2>
          <p className="lede" style={{ marginTop: 12 }}>
            {body}
          </p>
        </div>
      </div>
      <div className="grid-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article className="card" key={card.title}>
              <span className={`icon-tile ${card.tone ?? ''}`.trim()}>
                <Icon size={22} />
              </span>
              <h3 style={{ marginTop: 14 }}>{card.title}</h3>
              <p className="small" style={{ marginTop: 8 }}>
                {card.body}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function FeatureGrid({
  eyebrow,
  title,
  body,
  cards,
  note,
  cta,
  ctaHref,
}: {
  eyebrow: string;
  title: string;
  body: string;
  cards: AudienceCard[];
  note?: string;
  cta?: string;
  ctaHref?: string;
}) {
  return (
    <section className="container section">
      <div className="section-head">
        <div className="copy">
          <span className="eyebrow coral">{eyebrow}</span>
          <h2>{title}</h2>
          <p className="lede" style={{ marginTop: 12 }}>
            {body}
          </p>
        </div>
      </div>
      <div className="grid-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article className="card" key={card.title}>
              <span className={`icon-tile ${card.tone ?? ''}`.trim()}>
                <Icon size={22} />
              </span>
              <h3 style={{ marginTop: 14 }}>{card.title}</h3>
              <p className="small" style={{ marginTop: 8 }}>
                {card.body}
              </p>
            </article>
          );
        })}
      </div>
      {note || (cta && ctaHref) ? (
        <div
          className="callout info"
          style={{ marginTop: 22, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}
        >
          {note ? <span style={{ flex: 1, minWidth: 220 }}>{note}</span> : null}
          {cta && ctaHref ? (
            <Link className="btn sm" href={ctaHref}>
              {cta} <ArrowRight size={15} />
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function JoinSteps({
  eyebrow,
  title,
  body,
  checks,
  timeline,
}: {
  eyebrow: string;
  title: string;
  body: string;
  checks: string[];
  timeline: AudienceStep[];
}) {
  return (
    <section className="container section">
      <div className="grid-2">
        <div>
          <span className="eyebrow lavender">{eyebrow}</span>
          <h2 style={{ marginTop: 14 }}>{title}</h2>
          <p style={{ marginTop: 12 }}>{body}</p>
          <ul className="check-list">
            {checks.map((check) => (
              <li key={check}>
                <Check size={16} /> {check}
              </li>
            ))}
          </ul>
        </div>
        <div className="timeline-card">
          {timeline.map((step, index) => (
            <div className="timeline-item" key={step.title}>
              <span className="timeline-dot" />
              <div>
                <strong>
                  {index + 1}. {step.title}
                </strong>
                <span>{step.body}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CompareCards({
  eyebrow,
  title,
  body,
  options,
}: {
  eyebrow: string;
  title: string;
  body: string;
  options: {
    title: string;
    body: string;
    cta: string;
    href: string;
    icon: LucideIcon;
    current?: string;
  }[];
}) {
  return (
    <section className="container section">
      <div className="section-head">
        <div className="copy">
          <span className="eyebrow gold">{eyebrow}</span>
          <h2>{title}</h2>
          <p className="lede" style={{ marginTop: 12 }}>
            {body}
          </p>
        </div>
      </div>
      <div className="grid-2">
        {options.map((option) => {
          const Icon = option.icon;
          return (
            <article
              className="card"
              key={option.title}
              style={option.current ? { borderColor: 'var(--ink)' } : undefined}
            >
              <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                <span className="icon-tile ink">
                  <Icon size={22} />
                </span>
                {option.current ? <span className="tag success">{option.current}</span> : null}
              </div>
              <h3 style={{ marginTop: 14 }}>{option.title}</h3>
              <p className="small" style={{ marginTop: 8 }}>
                {option.body}
              </p>
              <div className="btn-row" style={{ marginTop: 18 }}>
                <Link className="btn sm" href={option.href}>
                  {option.cta} <ArrowRight size={15} />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function JoinCta({
  eyebrow,
  title,
  body,
  primary,
  primaryHref,
  secondary,
  secondaryHref,
  icon: Icon = Sparkles,
}: {
  eyebrow: string;
  title: string;
  body: string;
  primary: string;
  primaryHref: string;
  secondary: string;
  secondaryHref: string;
  icon?: LucideIcon;
}) {
  return (
    <section className="container section">
      <div className="cta-band">
        <span className="eyebrow gold">
          <Icon size={14} /> {eyebrow}
        </span>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="btn-row">
          <Link className="btn primary" href={primaryHref}>
            {primary} <ArrowRight size={16} />
          </Link>
          <Link className="btn ghost" href={secondaryHref} style={{ color: '#fff', borderColor: '#fff' }}>
            {secondary}
          </Link>
        </div>
      </div>
    </section>
  );
}
