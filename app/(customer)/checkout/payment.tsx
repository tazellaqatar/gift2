import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';

import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { TextField } from '@/src/components/TextField';
import { IconTile, type IconTileTone } from '@/src/components/IconTile';
import { Money } from '@/src/components/Money';
import { PaymentMethods } from '@/src/components/PaymentMethods';
import { QuantityStepper } from '@/src/components/QuantityStepper';
import { Screen } from '@/src/components/Screen';
import { offerBusinessLogo, offerIcon, offerSavingMinor, offerTitle, offerTone } from '@/src/lib/catalog';
import { useThemeRefresh } from '@/src/lib/theme';
import { useAuth } from '@/src/lib/auth';
import { getOffer, validatePromoCode } from '@/src/lib/data';
import { getSupabase } from '@/src/lib/supabase';
import { env } from '@/src/lib/env';
import { useGiftDraft } from '@/src/lib/gift-draft';
import { uploadCardBackMedia, uploadGiftMedia } from '@/src/lib/gift-media';
import { formatMoney } from '@/src/lib/money';
import { SERVICE_FEE_PERCENT, serviceFeeMinor } from '@/src/lib/pricing';
import { formatDate } from '@/src/lib/time';
import type { Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

/**
 * One key per checkout attempt. Built outside the component so that rendering
 * never reads the clock or the random generator.
 */
function newIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** A draft recipient id for a wallet purchase, which has no saved recipient. */
function newRecipientId(): string {
  return `r_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export default function PaymentScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { draft, update } = useGiftDraft();
  const { user } = useAuth();
  const [offer, setOffer] = useState<Offer | null>(null);
  // Nothing to pay for without an offer, so start settled; the effect only
  // flips the flag when there is something to fetch.
  const [loading, setLoading] = useState(!draft.offerId);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [promo, setPromo] = useState('');
  const [promoState, setPromoState] = useState<'idle' | 'applied' | 'invalid'>('idle');
  const idempotencyKey = useRef(newIdempotencyKey());

  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const feeMinor = serviceFeeMinor(draft.amountMinor);
  const totalMinor = draft.amountMinor + feeMinor;
  const savingMinor = offer ? offerSavingMinor(offer) : 0;
  const bundleQuantity = offer?.bundle_quantity ?? 0;
  const perUseMinor =
    savingMinor > 0 && bundleQuantity > 0
      ? Math.round((offer?.bundle_price_minor ?? 0) / bundleQuantity)
      : null;

  useEffect(() => {
    let active = true;
    if (!draft.offerId) return;
    getOffer(draft.offerId)
      .then((data) => active && setOffer(data))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [draft.offerId]);

  // Switching mode at checkout. A wallet purchase carries no recipient of its
  // own, so choosing a gift opens the composer to collect one rather than
  // inventing a delivery address here.
  function chooseSelf() {
    update({
      buyForSelf: true,
      recipient: {
        id: user?.id ?? newRecipientId(),
        name: String(user?.user_metadata?.full_name ?? '').trim() || user?.email || '',
        email: user?.email ?? '',
      },
    });
  }

  function chooseGift() {
    if (!draft.recipient || (user && draft.recipient.id === user.id)) {
      router.push({
        pathname: '/(customer)/gift/[id]/design',
        params: { id: draft.offerId, intent: 'gift' },
      });
      return;
    }
    update({ buyForSelf: false });
  }

  async function applyPromo() {
    if (!promo.trim()) {
      setPromoState('invalid');
      return;
    }
    try {
      const result = await validatePromoCode(promo, draft.amountMinor);
      setPromoState(result.discountMinor > 0 ? 'applied' : 'invalid');
    } catch {
      setPromoState('invalid');
    }
  }

  async function pay() {
    if (paying) return;
    setPaying(true);
    setPayError(null);
    try {
      const supabase = getSupabase();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push('/(auth)/login');
        return;
      }

      // Card art is uploaded once and cached on the draft, so a retry after a
      // failed payment does not upload the same file again.
      // Card-back media is a collection; the legacy single media is kept for
      // the older send flow. Both upload once and cache their URLs.
      const uploadedItems = await uploadCardBackMedia(draft.cardBackItems ?? [], user.id);
      const uploadedMain: any[] = [];
      for (const att of draft.mainAttachments ?? []) {
        if (att.url) { uploadedMain.push({ type: att.type, url: att.url, durationMs: att.durationMs ?? null }); continue; }
        if (!att.uri) continue;
        const up = await uploadGiftMedia({ type: att.type, uri: att.uri, durationMs: att.durationMs } as any, user.id);
        if (up) uploadedMain.push(up);
      }
      if (uploadedMain.length) {
        uploadedItems.unshift({ type: 'note', text: draft.message, attachments: uploadedMain } as any);
      }
      if (draft.cardBackItems?.length) {
        // uploadedItems may have a synthetic main note prepended; map by original offset.
        const offset = uploadedMain.length ? 1 : 0;
        update({
          cardBackItems: draft.cardBackItems.map((item, index) => ({
            ...item,
            url: uploadedItems[index + offset]?.url ?? item.url,
          })),
        });
      }
      const uploaded = draft.media ? await uploadGiftMedia(draft.media, user.id) : null;
      if (draft.media && draft.media.type !== 'sticker' && uploaded && !('url' in draft.media && draft.media.url)) {
        update({ media: { ...draft.media, url: uploaded.url } });
      }

      const { data, error } = await supabase.functions.invoke('create-payment', {
        body: {
          productId: draft.offerId,
          variantId: draft.variantId ?? null,
          amountMinor: draft.variantId ? undefined : draft.amountMinor,
          recipientName: draft.recipient?.name || user.email || 'Gift recipient',
          recipientEmail: draft.recipient?.email || user.email || '',
          recipientPhone: draft.recipient?.phone || undefined,
          message: draft.message || undefined,
          buyForSelf: draft.buyForSelf || undefined,
          coverId: draft.cover,
          wrapping: draft.wrapping,
          media: uploadedItems.length ? uploadedItems : uploaded,
          language: lang,
          idempotencyKey: idempotencyKey.current,
          // MyFatoorah redirects here after payment so the in-app browser
          // closes automatically and we return to the app.
          returnUrl: `${env.appScheme}://payment`,
        },
      });
      if (error) throw error;
      const payment = data as { paymentUrl?: string; orderId?: string } | null;
      const paymentUrl = String(payment?.paymentUrl ?? '');
      const orderId = String(payment?.orderId ?? '');
      if (!paymentUrl || !orderId) throw new Error('payment_link_unavailable');

      const redirectUrl = `${env.appScheme}://payment`;
      await WebBrowser.openAuthSessionAsync(paymentUrl, redirectUrl);
      router.push({
        pathname: '/(customer)/checkout/processing',
        params: { orderId },
      });
    } catch (paymentError) {
      console.error('[checkout] payment request failed', paymentError);
      setPayError(
        paymentError instanceof Error && paymentError.message.includes('supplier')
          ? 'This business is not ready to accept payments yet. Please try another gift.'
          : 'We could not start the payment. Please try again.',
      );
    } finally {
      setPaying(false);
    }
  }


  if (loading) {
    return (
      <Screen>
        <FlowHeader title={t('checkout.paymentTitle')} onBack={() => router.back()} />
        <ActivityIndicator color={colors.teal} style={styles.loader} />
      </Screen>
    );
  }

  if (!offer) {
    return (
      <Screen>
        <FlowHeader title={t('checkout.paymentTitle')} onBack={() => router.back()} />
        <EmptyState
          title={t('states.not-found.title')}
          body={t('states.not-found.body')}
          icon="receipt"
          tone="lavender"
        />
        <Button label={t('checkout.backHome')} onPress={() => router.replace('/(customer)/(tabs)')} />
      </Screen>
    );
  }

  const deliveryKey =
    draft.deliveryMethod === 'email'
      ? 'send.deliveryEmail'
      : draft.deliveryMethod === 'sms'
        ? 'send.deliverySms'
        : draft.deliveryMethod === 'whatsapp'
          ? 'send.deliveryWhatsapp'
          : 'send.deliveryLink';

  const selectedVariant =
    offer.variants?.find((variant) => variant.id === draft.variantId) ?? null;

  // The blueprint's quantity control steps through the offer's packages, so the
  // amount on the summary always matches the number shown.
  const stepMinor = offer.preset_amounts_minor[1] ?? 0;
  const canAdjust = !draft.variantId && stepMinor > 0;
  const quantity = canAdjust ? Math.max(1, Math.round(draft.amountMinor / stepMinor)) : 1;
  const maxQuantity = canAdjust
    ? Math.max(1, Math.floor(offer.max_amount_minor / stepMinor))
    : quantity;

  function setQuantity(next: number) {
    const clamped = Math.min(maxQuantity, Math.max(1, next));
    update({ amountMinor: clamped * stepMinor });
  }

  return (
    <Screen>
      <FlowHeader
        title={t('checkout.title')}
        onBack={() => router.back()}
        splash
      />

      <Card style={styles.itemCard}>
        <IconTile
          icon={offerIcon(offer)}
          imageUrl={offerBusinessLogo(offer) ?? undefined}
          size={56}
          tone={offerTone(offer) as IconTileTone}
        />
        <View style={styles.itemCopy}>
          <Text style={styles.itemTitle} numberOfLines={2}>
            {offerTitle(offer, i18n.language)}
          </Text>
          {selectedVariant ? <Text style={styles.itemMeta}>{selectedVariant.label}</Text> : null}
          <Money minor={draft.amountMinor} style={styles.itemAmount} />
        </View>
      </Card>

      {canAdjust ? (
        <View style={styles.quantityRow}>
          <Text style={styles.quantityLabel}>{t('checkout.quantity')}</Text>
          <QuantityStepper
            label={String(quantity)}
            onDecrease={() => setQuantity(quantity - 1)}
            onIncrease={() => setQuantity(quantity + 1)}
            canDecrease={quantity > 1}
            canIncrease={quantity < maxQuantity}
          />
        </View>
      ) : null}

      <Card style={styles.summary}>
        <Text style={styles.sectionTitle}>{t('gift.whoFor')}</Text>
        <View style={styles.modeRow}>
          <Pressable
            onPress={chooseSelf}
            accessibilityRole="button"
            accessibilityState={{ selected: draft.buyForSelf }}
            style={({ pressed }) => [
              styles.modeOption,
              draft.buyForSelf && styles.modeOptionActive,
              pressed && styles.modeOptionPressed,
            ]}
          >
            <Text style={[styles.modeLabel, draft.buyForSelf && styles.modeLabelActive]}>
              {t('gift.forMe')}
            </Text>
          </Pressable>
          <Pressable
            onPress={chooseGift}
            accessibilityRole="button"
            accessibilityState={{ selected: !draft.buyForSelf }}
            style={({ pressed }) => [
              styles.modeOption,
              !draft.buyForSelf && styles.modeOptionActive,
              pressed && styles.modeOptionPressed,
            ]}
          >
            <Text style={[styles.modeLabel, !draft.buyForSelf && styles.modeLabelActive]}>
              {t('gift.forSomeoneElse')}
            </Text>
          </Pressable>
        </View>
        {draft.buyForSelf ? (
          <>
            <Text style={styles.rowLabel}>{t('checkout.walletDelivery')}</Text>
            <Text style={styles.rowNote}>{t('checkout.walletDeliveryNote')}</Text>
          </>
        ) : (
          <>
            <Row label={t('send.recipientTitle')} value={draft.recipient?.name ?? '—'} />
            <Row label={t('send.deliveryTitle')} value={t(deliveryKey)} />
            <Row
              label={t('send.deliveryDate')}
              value={
                draft.deliveryDate
                  ? formatDate(draft.deliveryDate, i18n.language)
                  : t('send.deliveryNow')
              }
            />
          </>
        )}
      </Card>

      <Card style={styles.summary}>
        <Text style={styles.sectionTitle}>{t('checkout.paymentSummary')}</Text>
        <Row label={t('checkout.subtotal')} value={formatMoney(draft.amountMinor, lang)} />
        <Row
          label={t('checkout.feePercent', { percent: SERVICE_FEE_PERCENT })}
          value={formatMoney(feeMinor, lang)}
        />
        {selectedVariant ? (
          <Row label={t('gift.package')} value={selectedVariant.label} />
        ) : null}
        {savingMinor > 0 ? (
          <Row label={t('checkout.youSave')} value={formatMoney(savingMinor, lang)} />
        ) : null}
        {perUseMinor !== null ? (
          <Row label={t('checkout.perUse')} value={formatMoney(perUseMinor, lang)} />
        ) : null}
        <View style={styles.divider} />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{t('checkout.total')}</Text>
          <Text style={styles.totalValue}>{formatMoney(totalMinor, lang)}</Text>
        </View>
      </Card>

      <Card style={styles.summary}>
        <TextField
          label={t('checkout.promo')}
          value={promo}
          onChangeText={setPromo}
          placeholder={t('checkout.promoPlaceholder')}
          autoCapitalize="characters"
        />
        <Button label={t('checkout.apply')} variant="secondary" onPress={applyPromo} />
        {promoState === 'applied' ? (
          <Text style={styles.promoOk}>{t('checkout.promoApplied')}</Text>
        ) : promoState === 'invalid' ? (
          <Text style={styles.promoBad}>{t('checkout.promoInvalid')}</Text>
        ) : null}
      </Card>

      {payError ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {payError}
        </Text>
      ) : null}
      {paying ? <ActivityIndicator color={colors.teal} style={styles.loader} /> : null}

      <PaymentMethods
        amountMinor={totalMinor}
        onPay={pay}
        payLabel={t('checkout.payNow')}
        paying={paying}
      />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  loader: { marginTop: spacing.xxl },
  errorText: {
    marginTop: spacing.sm,
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.danger,
    textAlign: 'center',
  },
  summary: { gap: spacing.sm },
  sectionTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  modeRow: { flexDirection: 'row', gap: spacing.sm },
  modeOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeOptionActive: { backgroundColor: colors.tealTint },
  modeOptionPressed: { opacity: 0.9 },
  modeLabel: { fontFamily: fonts.semibold, fontSize: fontSizes.sm, color: colors.text },
  modeLabelActive: { fontFamily: fonts.extrabold },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemCopy: { flex: 1, gap: 1 },
  itemTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  itemMeta: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  itemAmount: { fontSize: fontSizes.lg, color: colors.text },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  quantityLabel: { fontFamily: fonts.semibold, fontSize: fontSizes.md, color: colors.text },
  rowNote: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rowLabel: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  rowValue: {
    flexShrink: 1,
    maxWidth: '62%',
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.text,
    textAlign: 'right',
  },
  divider: { height: 1, backgroundColor: colors.borderSoft },
  promoOk: { fontFamily: fonts.semibold, fontSize: fontSizes.sm, color: colors.success },
  promoBad: { fontFamily: fonts.semibold, fontSize: fontSizes.sm, color: colors.danger },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  totalValue: { fontFamily: fonts.extrabold, fontSize: fontSizes.xl, color: colors.text },
}));
