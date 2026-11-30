import { redirect } from 'next/navigation';
import { CheckCircle2, Info, ScanLine } from 'lucide-react';
import { CounterShell } from '@/components/CounterShell';
import { RedeemPanel } from '@/components/RedeemPanel';
import { StatusTag } from '@/components/ui';
import { requireVendor } from '@/lib/auth';
import { hasCounterSession } from '@/lib/counter-session';
import { clearCounterSessionCookie } from '@/lib/actions/counter';
import { redeemVoucher } from '@/lib/actions/vendor';
import { formatMoney } from '@/lib/money';
import { createClient } from '@/lib/supabase/server';
import { pick } from '@/lib/i18n';
import { common } from '@/lib/i18n/common';
import { getLocale } from '@/lib/i18n/server';
import { vendorCopy } from '@/lib/i18n/vendor';

/** Where a completed redemption returns to. Shared by the manual form. */
const RETURN_TO = '/counter/redeem';

export default async function CounterRedeemPage({
  searchParams,
}: {
  searchParams: Promise<{
    ok?: string;
    error?: string;
    reference?: string;
    remaining?: string;
    sessions?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;

  // Counter sessions expire at the end of a shift; the code screen takes over.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/counter');
  const hasValid = await hasCounterSession(); if (!hasValid) { await clearCounterSessionCookie(); redirect('/counter'); }

  const ctx = await requireVendor();
  const locale = await getLocale();
  const t = pick(vendorCopy, locale).redeem;
  const counter = pick(vendorCopy, locale).counter;
  const c = pick(common, locale);
  const employee = ctx.profile?.full_name ?? ctx.user.email ?? '';

  return (
    <CounterShell copy={counter} vendorName={ctx.vendor.name} employeeName={employee} signedIn>
      {params.error ? (
        <div className="callout error" role="alert">
          {params.error}
        </div>
      ) : null}

      {params.ok === '1' ? (
        <section className="panel" style={{ borderColor: 'var(--success)' }}>
          <div className="panel-head" style={{ background: 'var(--mint-soft)' }}>
            <h3>
              <CheckCircle2 size={17} style={{ display: 'inline', verticalAlign: '-3px' }} />{' '}
              {t.recordedTitle}
            </h3>
            <StatusTag status={params.status ?? 'completed'} />
          </div>
          <div className="panel-body">
            <div className="grid-3">
              <div>
                <span className="small muted">{c.labels.reference}</span>
                <div className="strong mono">{params.reference ?? '—'}</div>
              </div>
              <div>
                <span className="small muted">{t.remainingValue}</span>
                <div className="strong">
                  {params.remaining ? formatMoney(Number(params.remaining)) : '—'}
                </div>
              </div>
              <div>
                <span className="small muted">{t.sessionsRemaining}</span>
                <div className="strong">{params.sessions ?? '—'}</div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel-head">
          <h3>{t.newRedemption}</h3>
          <span className="tag mint">
            <ScanLine size={12} /> {t.liveBalance}
          </span>
        </div>
        <div className="panel-body">
          <RedeemPanel
            locale={locale}
            manual={
              <form action={redeemVoucher} className="pos-redeem-form">
                <input type="hidden" name="returnTo" value={RETURN_TO} />
                <div className="field">
                  <label htmlFor="code">{t.voucherCode}</label>
                  <input
                    id="code"
                    name="code"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="GFT-XXXX-XXXX"
                    style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 800 }}
                  />
                  <span className="hint">{t.codeHint}</span>
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="amount">{t.amountToRedeem}</label>
                    <input id="amount" name="amount" inputMode="decimal" placeholder="25.00" />
                    <span className="hint">{t.giftCardsOnly}</span>
                  </div>
                  <div className="field">
                    <label htmlFor="sessions">{t.sessionsToRedeem}</label>
                    <input id="sessions" name="sessions" inputMode="numeric" placeholder="1" />
                    <span className="hint">{t.experienceOnly}</span>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="notes">{t.noteOptional}</label>
                  <input id="notes" name="notes" placeholder={t.notePlaceholder} />
                </div>
                <div className="callout info">
                  <Info size={15} style={{ display: 'inline', verticalAlign: '-2px' }} />
                  {t.eitherAmountOrSessions}
                </div>
                <button className="btn primary" type="submit">
                  <ScanLine size={16} /> {t.recordRedemption}
                </button>
              </form>
            }
          />
        </div>
      </section>
    </CounterShell>
  );
}
