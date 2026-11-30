'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

type Locale = 'en' | 'ar';

interface Copy {
  title: string;
  subtitle: string;
  codeLabel: string;
  codePlaceholder: string;
  paste: string;
  apply: string;
  applying: string;
  cancel: string;
  orderTotal: string;
  giftCardApplied: string;
  remainingToPay: string;
  available: string;
  applied: string;
  invalid: string;
  pasteFailed: string;
  missingKey: string;
  missingOrder: string;
  secure: string;
}

const COPY: Record<Locale, Copy> = {
  en: {
    title: 'Pay with a Tazella gift card',
    subtitle: 'Enter the gift card code to apply part or all of your order total.',
    codeLabel: 'Gift card code',
    codePlaceholder: 'GIFT-8821',
    paste: 'Paste code',
    apply: 'Apply to order',
    applying: 'Applying…',
    cancel: 'Cancel',
    orderTotal: 'Order total',
    giftCardApplied: 'Gift card applied',
    remainingToPay: 'Remaining to pay',
    available: 'Available on this card',
    applied: 'Gift card applied',
    invalid: 'That code cannot be used here.',
    pasteFailed: 'Could not read the clipboard. Paste the code manually.',
    missingKey: 'This checkout is missing its Tazella publishable key.',
    missingOrder: 'This checkout is missing its order reference.',
    secure: 'The card is checked and held securely on Tazella. No money moves until the merchant confirms the order.',
  },
  ar: {
    title: 'ادفع ببطاقة هدايا تازيلا',
    subtitle: 'أدخل رمز بطاقة الهدايا لتطبيق جزء من إجمالي طلبك أو كامله.',
    codeLabel: 'رمز بطاقة الهدايا',
    codePlaceholder: 'GIFT-8821',
    paste: 'لصق الرمز',
    apply: 'تطبيق على الطلب',
    applying: 'جارٍ التطبيق…',
    cancel: 'إلغاء',
    orderTotal: 'إجمالي الطلب',
    giftCardApplied: 'البطاقة المطبقة',
    remainingToPay: 'المتبقي للدفع',
    available: 'المتاح على هذه البطاقة',
    applied: 'تم تطبيق بطاقة الهدايا',
    invalid: 'هذا الرمز غير صالح هنا.',
    pasteFailed: 'تعذر قراءة الحافظة. الصق الرمز يدوياً.',
    missingKey: 'هذه الصفحة تفتقد مفتاح تازيلا العام.',
    missingOrder: 'هذه الصفحة تفتقد مرجع الطلب.',
    secure: 'يتم التحقق من البطاقة وحجزها بأمان لدى تازيلا. لا تُحوّل أي أموال قبل تأكيد التاجر للطلب.',
  },
};

export interface RedeemModalProps {
  locale: Locale;
  apiKey: string | null;
  orderId: string | null;
  cartTotal: number | null;
  currency: string;
  merchantName: string | null;
}

interface ReserveResponse {
  reservation_id?: string;
  applied_amount?: number;
  remaining_card_balance?: number;
  order_total?: number;
  remaining_to_pay?: number;
  currency?: string;
  expires_at?: string;
  error?: { code?: string; message?: string };
}

function postToNative(payload: Record<string, unknown>): void {
  const json = JSON.stringify(payload);

  // React Native
  const rn = (window as unknown as {
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }).ReactNativeWebView;
  if (rn?.postMessage) {
    rn.postMessage(json);
    return;
  }

  // Android (Kotlin) and Flutter both bind a TazellaBridge object.
  const bridge = (window as unknown as {
    TazellaBridge?: { postMessage: (message: string) => void };
    TazellaGiftCard?: { postMessage: (message: string) => void };
  });
  if (bridge.TazellaBridge?.postMessage) {
    bridge.TazellaBridge.postMessage(json);
    return;
  }
  if (bridge.TazellaGiftCard?.postMessage) {
    bridge.TazellaGiftCard.postMessage(json);
    return;
  }

  // iOS (Swift) message handler.
  const webkit = (window as unknown as {
    webkit?: { messageHandlers?: { tazella?: { postMessage: (message: unknown) => void } } };
  }).webkit;
  if (webkit?.messageHandlers?.tazella?.postMessage) {
    webkit.messageHandlers.tazella.postMessage(payload);
    return;
  }

  // Plain web embed fallback.
  window.parent?.postMessage(payload, '*');
}

function money(value: number, currency: string): string {
  return `${value.toFixed(2)} ${currency}`;
}

export function RedeemModal({
  locale,
  apiKey,
  orderId,
  cartTotal,
  currency,
  merchantName,
}: RedeemModalProps) {
  const t = COPY[locale];
  const isRtl = locale === 'ar';
  const inputRef = useRef<HTMLInputElement>(null);

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReserveResponse | null>(null);

  const total = cartTotal ?? 0;
  const applied = result?.applied_amount ?? 0;
  const remaining = result?.remaining_to_pay ?? Math.max(total - applied, 0);

  const canApply = useMemo(
    () => Boolean(apiKey && orderId && !busy && code.trim().length >= 4),
    [apiKey, orderId, busy, code],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 250);
    return () => window.clearTimeout(timer);
  }, []);

  async function pasteCode() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setCode(text.trim());
    } catch {
      setError(t.pasteFailed);
    }
  }

  async function apply(event: React.FormEvent) {
    event.preventDefault();
    if (!apiKey || !orderId) return;

    setBusy(true);
    setError(null);

    try {
      const response = await fetch('/v1/cards/reserve', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: code.trim(),
          order_id: orderId,
          cart_total: total,
          currency,
        }),
      });

      const payload = (await response.json()) as ReserveResponse;

      if (!response.ok) {
        setError(payload.error?.message || t.invalid);
        postToNative({ event: 'GIFT_CARD_FAILED', data: payload.error ?? {} });
        return;
      }

      setResult(payload);
      postToNative({
        event: 'GIFT_CARD_APPLIED',
        data: {
          reservationId: payload.reservation_id,
          code: code.trim(),
          appliedAmount: payload.applied_amount,
          currency: payload.currency ?? currency,
          remainingToPay: payload.remaining_to_pay,
          expiresAt: payload.expires_at,
        },
      });
    } catch {
      setError(t.invalid);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="redeem-shell" dir={isRtl ? 'rtl' : 'ltr'}>
      <section className="redeem-card">
        <header className="redeem-head">
          {merchantName ? <span className="redeem-merchant">{merchantName}</span> : null}
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </header>

        <div className="redeem-summary">
          <div>
            <span>{t.orderTotal}</span>
            <strong>{money(total, currency)}</strong>
          </div>
          <div className={applied > 0 ? 'is-applied' : ''}>
            <span>{t.giftCardApplied}</span>
            <strong>{applied > 0 ? `- ${money(applied, currency)}` : '—'}</strong>
          </div>
          <div className="redeem-total">
            <span>{t.remainingToPay}</span>
            <strong>{money(remaining, currency)}</strong>
          </div>
        </div>

        {!apiKey || !orderId ? (
          <div className="redeem-error" role="alert">
            {!apiKey ? t.missingKey : t.missingOrder}
          </div>
        ) : result ? (
          <div className="redeem-success" role="status">
            <strong>{t.applied}</strong>
            <span>{money(applied, currency)}</span>
            <small>
              {t.available}: {money(result.remaining_card_balance ?? 0, result.currency ?? currency)}
            </small>
          </div>
        ) : (
          <form className="redeem-form" onSubmit={apply}>
            <label htmlFor="gift-card-code">{t.codeLabel}</label>
            <div className="redeem-input-row">
              <input
                ref={inputRef}
                id="gift-card-code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder={t.codePlaceholder}
                autoCapitalize="characters"
                autoComplete="one-time-code"
                inputMode="text"
                spellCheck={false}
                dir="ltr"
              />
              <button type="button" className="redeem-paste" onClick={pasteCode}>
                {t.paste}
              </button>
            </div>

            {error ? (
              <div className="redeem-error" role="alert">
                {error}
              </div>
            ) : null}

            <button type="submit" className="redeem-apply" disabled={!canApply}>
              {busy ? t.applying : t.apply}
            </button>
          </form>
        )}

        <p className="redeem-note">{t.secure}</p>

        <button
          type="button"
          className="redeem-cancel"
          onClick={() => postToNative({ event: 'GIFT_CARD_CANCELLED', data: {} })}
        >
          {t.cancel}
        </button>
      </section>
    </main>
  );
}
