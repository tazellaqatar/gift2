import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { CardStudio } from '@/src/components/CardStudio';
import type { CardBackAttachment, CardBackItem } from '@/src/components/CardBack';
import { Chip } from '@/src/components/Chip';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { Glyph } from '@/src/components/Glyph';
import { GuestGate } from '@/src/components/GuestGate';
import { GiftCardVisual } from '@/src/components/GiftCardVisual';
import { Money } from '@/src/components/Money';
import { Screen } from '@/src/components/Screen';
import { TextField } from '@/src/components/TextField';
import { offerBusinessLogo, offerIcon, offerIsFixedAmount, offerPackages, offerTitle, offerTone } from '@/src/lib/catalog';
import { useAuth } from '@/src/lib/auth';
import { useThemeRefresh } from '@/src/lib/theme';
import { getOffer } from '@/src/lib/data';
import { EMPTY_DRAFT, useGiftDraft, type DeliveryMethod } from '@/src/lib/gift-draft';
import { isUsablePhone } from '@/src/lib/whatsapp';
import { formatMoney, toMinorUnits } from '@/src/lib/money';
import { useRecipients } from '@/src/lib/recipients';
import type { Offer, ProductVariant } from '@/src/lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

const DELIVERY_METHODS: DeliveryMethod[] = ['email', 'sms', 'whatsapp', 'link'];

const DELIVERY_ICONS: Record<DeliveryMethod, string> = {
  email: 'mail',
  sms: 'message',
  whatsapp: 'smartphone',
  link: 'link',
};

/**
 * Draft recipient ids are minted when a recipient is chosen. Built outside the
 * component so rendering never reads the clock.
 */
function newRecipientId(): string {
  return `r_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export default function GiftComposeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // A different gift card is a fresh compose: remounting clears the per-card
  // fields (cover items, attachments, recipient edits) instead of resetting
  // each one from an effect.
  return <GiftComposeContent key={id ?? 'new'} />;
}

function GiftComposeContent() {
  useThemeRefresh();
  const { recipients } = useRecipients();
  const { user, loading: authLoading } = useAuth();
  const { t, i18n } = useTranslation();
  const { id, intent } = useLocalSearchParams<{ id: string; intent?: string }>();
  // The product page already asks "wallet or gift" with its two buttons, so a
  // known intent hides the same question here.
  const lockedIntent = intent === 'self' ? true : intent === 'gift' ? false : null;
  const { draft, update, ready } = useGiftDraft();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [cardItems, setCardItems] = useState<CardBackItem[]>(
    ((draft.cardBackItems ?? []) as CardBackItem[]).filter((item) => {
      // Drop leftover blank note papers so the builder starts with just
      // envelope / note / skeleton instead of a pile of empty notecards.
      if (item.type === 'note') {
        const hasText = Boolean((item.text ?? '').trim());
        const hasAttachments = Boolean(item.attachments && item.attachments.length);
        if (!hasText && !hasAttachments) return false;
      }
      return true;
    }),
  );
  const [mainAttachments, setMainAttachments] = useState<CardBackAttachment[]>(
    (draft.mainAttachments ?? []) as CardBackAttachment[],
  );
  // No id means there is nothing to fetch: start settled rather than
  // flipping the flag from inside the effect.
  const [loading, setLoading] = useState(!id);

  // The typed custom amount belongs to one card; a different offer starts blank.
  const [customInput, setCustomInput] = useState<{ offerId: string; text: string } | null>(null);

  // Every field below mirrors the shared draft, which hydrates from AsyncStorage
  // after mount. Each holds only the user's own edit, so a draft that lands late
  // still fills whatever was left untouched instead of being written by an effect.
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const [emailEdit, setEmailEdit] = useState<string | null>(null);
  const [phoneEdit, setPhoneEdit] = useState<string | null>(null);
  const [messageEdit, setMessageEdit] = useState<string | null>(null);
  const [modeEdit, setModeEdit] = useState<'now' | 'schedule' | null>(null);
  const [dateEdit, setDateEdit] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [forSelf, setForSelf] = useState(lockedIntent !== false);

  const recipientName = nameEdit ?? draft.recipient?.name ?? '';
  const recipientEmail = emailEdit ?? draft.recipient?.email ?? '';
  const recipientPhone = phoneEdit ?? draft.recipient?.phone ?? '';
  const message = messageEdit ?? draft.message;
  const mode = modeEdit ?? (draft.deliveryDate ? 'schedule' : 'now');
  const dateText = dateEdit ?? (draft.deliveryDate ? draft.deliveryDate.slice(0, 10) : '');

  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  useEffect(() => {
    let active = true;
    if (!id) return;
    getOffer(id)
      .then((data) => active && setOffer(data))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  // Starting from a different gift card resets the amount to that card's
  // suggested value while keeping the rest of the draft (recipient, message).
  // Experience gifts always start on the vendor's first package. The parent
  // remounts this component when the offer id changes, so the per-card fields
  // are already blank here.
  const syncedOfferId = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !offer) return;
    if (syncedOfferId.current === offer.id) return;
    syncedOfferId.current = offer.id;

    const base = {
      ...EMPTY_DRAFT,
      offerId: offer.id,
      variantId: null as string | null,
      amountMinor: 0,
    };

    if (offer.fulfilment_type === 'experience') {
      const first = offerPackages(offer)[0];
      base.variantId = first?.id ?? null;
      base.amountMinor = first?.price_minor ?? 0;
    } else if (offerIsFixedAmount(offer)) {
      base.amountMinor = offer.min_amount_minor;
    } else {
      base.amountMinor = offer.preset_amounts_minor[1] ?? offer.min_amount_minor;
    }

    const isNewOffer = draft.offerId !== offer.id;
    if (isNewOffer) {
      update(base);
      return;
    }

    // Same offer, but draft may be missing/invalid amount - keep content.
    const patch: Partial<typeof draft> = {};
    if (offer.fulfilment_type === 'experience') {
      const packages = offerPackages(offer);
      const current = packages.find((v) => v.id === draft.variantId);
      if (!current) {
        patch.variantId = base.variantId;
        patch.amountMinor = base.amountMinor;
      }
    } else if (offerIsFixedAmount(offer)) {
      if (draft.amountMinor !== base.amountMinor || draft.variantId !== null) {
        patch.variantId = null;
        patch.amountMinor = base.amountMinor;
      }
    } else if (draft.amountMinor <= 0 || draft.variantId) {
      patch.variantId = null;
      patch.amountMinor = base.amountMinor;
    }
    if (Object.keys(patch).length) update(patch);
  }, [draft.amountMinor, draft.offerId, draft.variantId, offer, ready, update]);

  if (authLoading) return null;
  if (!user) {
    return <GuestGate title={t('guest.giftTitle')} body={t('guest.giftBody')} showBrowse />;
  }

  if (loading) {
    return (
      <Screen>
        <FlowHeader
          title={forSelf ? t('gift.walletComposeTitle') : t('gift.composeTitle')}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
        />
        <ActivityIndicator color={colors.teal} style={styles.loader} />
      </Screen>
    );
  }

  if (!offer) {
    return (
      <Screen>
        <FlowHeader
          title={forSelf ? t('gift.walletComposeTitle') : t('gift.composeTitle')}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
        />
        <EmptyState
          title={t('states.not-found.title')}
          body={t('states.not-found.body')}
          icon="gift"
          tone="lavender"
        />
      </Screen>
    );
  }

  const packages = offerPackages(offer);
  const isExperience = offer.fulfilment_type === 'experience';
  const isFixedAmount = offerIsFixedAmount(offer);
  const selectedPackage = packages.find((variant) => variant.id === draft.variantId) ?? packages[0] ?? null;
  const min = offer.min_amount_minor;
  const max = offer.max_amount_minor;
  const amount = isFixedAmount ? min : draft.amountMinor;
  const custom = customInput && customInput.offerId === offer.id ? customInput.text : '';

  function chooseAmount(minor: number) {
    update({ amountMinor: minor, variantId: null });
    setCustomInput(null);
    setErrors((prev) => ({ ...prev, amount: '' }));
  }

  function choosePackage(variant: ProductVariant) {
    update({ variantId: variant.id, amountMinor: variant.price_minor });
    setErrors((prev) => ({ ...prev, amount: '' }));
  }

  function onChangeCustom(text: string) {
    setCustomInput({ offerId: offer!.id, text });
    if (!text.trim()) return;
    try {
      const minor = toMinorUnits(text);
      update({ amountMinor: minor });
      setErrors((prev) => ({
        ...prev,
        amount: minor < min || minor > max ? t('offer.invalidAmount') : '',
      }));
    } catch {
      setErrors((prev) => ({ ...prev, amount: t('offer.invalidAmount') }));
    }
  }

  function chooseRecipient(name: string, email: string, phone?: string) {
    setNameEdit(name);
    setEmailEdit(email);
    setPhoneEdit(phone ?? '');
    update({
      recipient: {
        id: draft.recipient?.id ?? newRecipientId(),
        name,
        email,
        phone,
      },
      buyForSelf: false,
    });
    setErrors((prev) => ({ ...prev, recipientName: '', recipientEmail: '' }));
  }

  // `selfPurchase` skips the recipient fields: the buyer's own account is the
  // recipient, and the card is issued already claimed in My Wallet.
  function submit(selfPurchase = false) {
    const nextErrors: Record<string, string> = {};
    if (isExperience) {
      if (!selectedPackage) nextErrors.amount = t('gift.choosePackage');
    } else if (!isFixedAmount) {
      if (custom.trim()) {
        try {
          const parsed = toMinorUnits(custom);
          if (parsed < min || parsed > max) nextErrors.amount = t('offer.invalidAmount');
        } catch {
          nextErrors.amount = t('offer.invalidAmount');
        }
      }
      if (amount < min || amount > max) nextErrors.amount = t('offer.invalidAmount');
    }
    if (!selfPurchase) {
      if (!recipientName.trim()) nextErrors.recipientName = t('common.required');
      if (draft.deliveryMethod === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())) {
        nextErrors.recipientEmail = t('auth.invalidEmail');
      }
      if (draft.deliveryMethod === 'sms' && recipientPhone.trim().length < 6) {
        nextErrors.recipientPhone = t('common.required');
      }
      if (draft.deliveryMethod === 'whatsapp' && !isUsablePhone(recipientPhone)) {
        nextErrors.recipientPhone = t('basket.whatsappNumber');
      }
    }
    let deliveryDate: string | null = null;
    if (mode === 'schedule') {
      const parsed = new Date(dateText);
      if (!dateText.trim() || Number.isNaN(parsed.getTime())) {
        nextErrors.date = t('common.required');
      } else {
        deliveryDate = parsed.toISOString();
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    update({
      offerId: offer!.id,
      variantId: isExperience ? selectedPackage?.id ?? null : null,
      amountMinor: isExperience ? selectedPackage?.price_minor ?? 0 : amount,
      buyForSelf: selfPurchase,
      recipient: selfPurchase
        ? {
            id: user?.id ?? newRecipientId(),
            name: String(user?.user_metadata?.full_name ?? '').trim() || user?.email || '',
            email: user?.email ?? '',
          }
        : {
            id: draft.recipient?.id ?? newRecipientId(),
            name: recipientName.trim(),
            email: recipientEmail.trim(),
            phone: recipientPhone.trim() || undefined,
          },
      // Every note paper's writing becomes part of the gift message a
      // recipient reads; media papers upload separately at checkout.
      message: [
        message.trim(),
        ...cardItems.filter((item) => item.type === 'note').map((item) => (item.text ?? '').trim()),
      ].filter(Boolean).join('\n\n'),
      deliveryDate,
      cardBackItems: cardItems.map((item) => ({
        ...item,
        uri: item.uri,
        url: (item as { url?: string }).url,
      })),
      mainAttachments: mainAttachments.map((att) => ({ ...att })),
    });
    router.push('/(customer)/checkout/payment');
  }

  const previewTone = offerTone(offer);

  return (
    <Screen>
      <FlowHeader
        title={forSelf ? t('gift.walletComposeTitle') : t('gift.composeTitle')}
        subtitle={forSelf ? t('gift.walletComposeSubtitle') : t('gift.composeSubtitle')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
      />

      <GiftCardVisual
        compact
        title={offerTitle(offer, i18n.language)}
        icon={offerIcon(offer)}
        logoUrl={offerBusinessLogo(offer)}
        tone={previewTone}
        amountMinor={isExperience ? undefined : amount}
        sessionsTotal={
          isExperience ? selectedPackage?.session_count ?? packages[0]?.session_count ?? undefined : undefined
        }
        sessionsRemaining={
          isExperience ? selectedPackage?.session_count ?? packages[0]?.session_count ?? undefined : undefined
        }
        message={message || undefined}
        meta={
          !forSelf && recipientName.trim()
            ? `${t('send.recipientTitle')}: ${recipientName.trim()}`
            : undefined
        }
      />

      {/* Price: vendor packages for experiences, presets/custom for money cards */}
      {isExperience ? (
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('gift.packageTitle')}</Text>
          <Text style={styles.sectionHint}>{t('gift.packageSubtitle')}</Text>
          {packages.length === 0 ? (
            <Text style={styles.emptyPackages}>{t('gift.noPackages')}</Text>
          ) : (
            <View style={styles.packageList}>
              {packages.map((variant) => {
                const active = selectedPackage?.id === variant.id;
                return (
                  <Pressable
                    key={variant.id}
                    onPress={() => choosePackage(variant)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${variant.label} ${formatMoney(variant.price_minor, lang)}`}
                    style={({ pressed }) => [
                      styles.packageCard,
                      active && styles.packageCardActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.packageIcon}>
                      <Glyph name="ticket" size={20} />
                    </View>
                    <View style={styles.packageCopy}>
                      <Text style={styles.packageLabel} numberOfLines={1}>
                        {variant.label}
                      </Text>
                      <Text style={styles.packageMeta}>
                        {variant.session_count
                          ? t('sessions.sessionCount', { count: variant.session_count })
                          : t('gift.priceSetByVendor')}
                      </Text>
                    </View>
                    <Money minor={variant.price_minor} style={styles.packagePrice} />
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
          {errors.amount ? <Text style={styles.errorText}>{errors.amount}</Text> : null}
        </Card>
      ) : isFixedAmount ? (
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('gift.fixedValue')}</Text>
          <View style={styles.fixedAmountRow}>
            <Money minor={min} style={styles.fixedAmountValue} />
          </View>
          <Text style={styles.sectionHint}>{t('gift.fixedValueHint')}</Text>
        </Card>
      ) : (
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>{t('gift.amountTitle')}</Text>
          <View style={styles.presets}>
            {offer.preset_amounts_minor.map((preset) => (
              <Chip
                key={preset}
                label={formatMoney(preset, lang)}
                active={!custom && amount === preset}
                onPress={() => chooseAmount(preset)}
              />
            ))}
          </View>
          <TextField
            label={t('gift.customAmount')}
            value={custom}
            onChangeText={onChangeCustom}
            placeholder={t('gift.customAmountPlaceholder')}
            keyboardType="decimal-pad"
            error={errors.amount || undefined}
            hint={t('offer.minAmount', { amount: formatMoney(min, lang) })}
          />
        </Card>
      )}

      {/* Who is this for — only when the entry point did not already answer it. */}
      {lockedIntent === null ? (
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>{t('gift.whoFor', { defaultValue: 'Who is this for?' })}</Text>
        <View style={styles.optionGrid}>
          <Pressable
            onPress={() => setForSelf(true)}
            accessibilityRole="button"
            accessibilityState={{ selected: forSelf }}
            style={({ pressed }) => [styles.option, forSelf && styles.optionActive, pressed && styles.pressed]}
          >
            <View style={[styles.optionIcon, forSelf && styles.optionIconActive]}>
              <Glyph name="wallet" size={20} color={forSelf ? colors.textOnInk : colors.text} />
            </View>
            <Text style={[styles.optionLabel, forSelf && styles.optionLabelActive]}>{t('gift.forMe')}</Text>
          </Pressable>
          <Pressable
            onPress={() => setForSelf(false)}
            accessibilityRole="button"
            accessibilityState={{ selected: !forSelf }}
            style={({ pressed }) => [styles.option, !forSelf && styles.optionActive, pressed && styles.pressed]}
          >
            <View style={[styles.optionIcon, !forSelf && styles.optionIconActive]}>
              <Glyph name="gift" size={20} color={!forSelf ? colors.textOnInk : colors.text} />
            </View>
            <Text style={[styles.optionLabel, !forSelf && styles.optionLabelActive]}>{t('gift.forSomeoneElse')}</Text>
          </Pressable>
        </View>
        <Text style={styles.sectionHint}>{forSelf ? t('gift.forMeHint') : t('gift.forSomeoneElseHint')}</Text>
      </Card>
      ) : null}

      {!forSelf ? (
        <>
          {/* Recipient */}
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>{t('send.recipientTitle')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recipientRow}
            >
              {recipients.slice(0, 5).map((recipient) => {
                const active = recipientEmail.trim().toLowerCase() === recipient.email.toLowerCase();
                return (
                  <Chip
                    key={recipient.id}
                    label={recipient.name.split(' ')[0]}
                    active={active}
                    onPress={() => chooseRecipient(recipient.name, recipient.email, recipient.phone)}
                  />
                );
              })}
            </ScrollView>
            <TextField
              label={t('send.recipientName')}
              value={recipientName}
              onChangeText={(value) => {
                setNameEdit(value);
                setErrors((prev) => ({ ...prev, recipientName: '' }));
              }}
              autoCapitalize="words"
              error={errors.recipientName}
            />
            {draft.deliveryMethod === 'email' ? (
              <TextField
                label={t('send.recipientEmail')}
                value={recipientEmail}
                onChangeText={(value) => {
                  setEmailEdit(value);
                  setErrors((prev) => ({ ...prev, recipientEmail: '' }));
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.recipientEmail}
              />
            ) : null}
            {draft.deliveryMethod === 'sms' || draft.deliveryMethod === 'whatsapp' ? (
              <TextField
                label={t('send.recipientPhone')}
                value={recipientPhone}
                onChangeText={(value) => {
                  setPhoneEdit(value);
                  setErrors((prev) => ({ ...prev, recipientPhone: '' }));
                }}
                keyboardType="phone-pad"
                error={errors.recipientPhone}
              />
            ) : null}
          </Card>

          {/* Delivery */}
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>{t('send.deliveryTitle')}</Text>
            <View style={styles.optionGrid}>
              {DELIVERY_METHODS.map((method) => {
                const active = draft.deliveryMethod === method;
                const label =
                  method === 'email'
                    ? t('send.deliveryEmail')
                    : method === 'sms'
                      ? t('send.deliverySms')
                      : method === 'whatsapp'
                        ? t('send.deliveryWhatsapp')
                        : t('send.deliveryLink');
                return (
                  <Pressable
                    key={method}
                    onPress={() => update({ deliveryMethod: method })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.option,
                      active && styles.optionActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.optionIcon, active && styles.optionIconActive]}>
                      <Glyph name={DELIVERY_ICONS[method]} size={20} color={active ? colors.textOnInk : colors.text} />
                    </View>
                    <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {draft.deliveryMethod === 'whatsapp' ? (
              <Text style={styles.deliveryHint}>{t('send.deliveryWhatsappBody')}</Text>
            ) : null}
            <View style={styles.optionGrid}>
              <Pressable
                onPress={() => {
                  setModeEdit('now');
                  setErrors((prev) => ({ ...prev, date: '' }));
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === 'now' }}
                style={({ pressed }) => [styles.option, mode === 'now' && styles.optionActive, pressed && styles.pressed]}
              >
                <View style={[styles.optionIcon, mode === 'now' && styles.optionIconActive]}>
                  <Glyph name="send" size={20} color={mode === 'now' ? colors.textOnInk : colors.text} />
                </View>
                <Text style={[styles.optionLabel, mode === 'now' && styles.optionLabelActive]} numberOfLines={1}>
                  {t('send.deliveryNow')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setModeEdit('schedule')}
                accessibilityRole="button"
                accessibilityState={{ selected: mode === 'schedule' }}
                style={({ pressed }) => [styles.option, mode === 'schedule' && styles.optionActive, pressed && styles.pressed]}
              >
                <View style={[styles.optionIcon, mode === 'schedule' && styles.optionIconActive]}>
                  <Glyph name="calendar" size={20} color={mode === 'schedule' ? colors.textOnInk : colors.text} />
                </View>
                <Text style={[styles.optionLabel, mode === 'schedule' && styles.optionLabelActive]} numberOfLines={1}>
                  {t('send.deliverySchedule')}
                </Text>
              </Pressable>
            </View>
            {mode === 'schedule' ? (
              <TextField
                label={t('send.deliveryDate')}
                value={dateText}
                onChangeText={(value) => {
                  setDateEdit(value);
                  setErrors((prev) => ({ ...prev, date: '' }));
                }}
                placeholder="2026-12-24"
                error={errors.date}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      {/* The card is the last step before paying: choose a cover, then flip it
          to write or record on the beige back. */}
      <CardStudio
        coverId={draft.cover}
        onCoverChange={(cover) => update({ cover })}
        message={message}
        onMessageChange={setMessageEdit}
        items={cardItems}
        onItemsChange={setCardItems}
        mainAttachments={mainAttachments}
        onMainAttachmentsChange={setMainAttachments}
        title={offerTitle(offer, i18n.language)}
        logoUrl={offerBusinessLogo(offer)}
        meta={
          !forSelf && recipientName.trim()
            ? `${t('send.recipientTitle')}: ${recipientName.trim()}`
            : undefined
        }
      />

      <Button
        label={forSelf ? t('gift.buyForSelf') : t('gift.continueToPayment')}
        onPress={() => submit(forSelf)}
        disabled={isExperience && packages.length === 0}
      />
      {!forSelf && lockedIntent === null ? (
        <Button
          label={t('gift.buyForSelf')}
          variant="secondary"
          onPress={() => submit(true)}
          disabled={isExperience && packages.length === 0}
        />
      ) : null}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  loader: { marginTop: spacing.xxl },
  section: { gap: spacing.sm },
  sectionTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  sectionHint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    lineHeight: 19,
  },
  packageList: { gap: spacing.xs },
  packageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.sm,
  },
  packageCardActive: { backgroundColor: colors.tealTint },
  packageIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packageCopy: { flex: 1, gap: 1 },
  packageLabel: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.text },
  packageMeta: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  packagePrice: { fontSize: fontSizes.md, color: colors.text },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { backgroundColor: colors.teal },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink },
  emptyPackages: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    lineHeight: 19,
  },
  errorText: { fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.danger },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fixedAmountRow: {
    borderRadius: radii.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.tealTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  fixedAmountValue: { fontSize: fontSizes.xl },
  designRow: { flexDirection: 'row', gap: spacing.xs },
  designItem: { flex: 1, alignItems: 'center', gap: 4 },
  designSwatch: {
    width: '100%',
    height: 64,
    borderRadius: radii.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  designSwatchActive: { transform: [{ translateY: -2 }] },
  designLabel: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
  },
  designLabelActive: { color: colors.text },
  recipientRow: { gap: spacing.xs, paddingRight: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  optionGrid: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 72,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  optionActive: { backgroundColor: colors.tealTint, borderColor: colors.tealDark, paddingBottom: 0 },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconActive: { backgroundColor: colors.tealDark, borderColor: colors.tealDark },
  optionLabel: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.text, textAlign: 'center' },
  optionLabelActive: { color: colors.text },
  deliveryHint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    lineHeight: 17,
  },
  messageInput: { minHeight: 96, textAlignVertical: 'top' },
  pressed: { opacity: 0.9 },
}));
