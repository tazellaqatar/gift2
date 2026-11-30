import { redirect } from 'next/navigation';
import { KeyRound, ScanLine } from 'lucide-react';
import { CounterShell } from '@/components/CounterShell';
import { counterSignIn } from '@/lib/actions/counter';
import { hasCounterSession } from '@/lib/counter-session';
import { clearCounterSessionCookie } from '@/lib/actions/counter';
import { createClient } from '@/lib/supabase/server';
import { pick } from '@/lib/i18n';
import { getLocale } from '@/lib/i18n/server';
import { vendorCopy } from '@/lib/i18n/vendor';

export default async function CounterLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const locale = await getLocale();
  const t = pick(vendorCopy, locale).counter;

  // A device that already signed in during this shift goes straight through.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const hasValidSession = await hasCounterSession();
  if (hasValidSession) redirect('/counter/redeem');
  // Clear expired session cookie so login form appears freshly.
  if (!hasValidSession) await clearCounterSessionCookie();

  return (
    <CounterShell copy={t}>
      <section className="pos-login panel">
        <div className="panel-head">
          <h1 className="pos-login-title">{t.loginTitle}</h1>
          <span className="tag mint">
            <ScanLine size={12} /> {locale === 'ar' ? 'الكاونتر' : 'Counter'}
          </span>
        </div>
        <div className="panel-body">
          <p className="small">{t.loginBody}</p>

          {params.error ? (
            <div className="callout error" role="alert">
              {params.error}
            </div>
          ) : null}

          <form action={counterSignIn} className="pos-login-form">
            <label className="pos-code-label" htmlFor="code">
              {t.codeLabel}
            </label>
            <input
              id="code"
              name="code"
              className="pos-code-input"
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]{5}"
              maxLength={5}
              minLength={5}
              required
              autoFocus
              placeholder="•••••"
              dir="ltr"
              aria-describedby="counter-code-help"
            />
            <p className="pos-hint" id="counter-code-help">
              {t.codeHelp}
            </p>
            <button className="btn primary" type="submit">
              <KeyRound size={16} /> {t.signIn}
            </button>
          </form>
        </div>
      </section>
    </CounterShell>
  );
}
