import React, { useCallback, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/src/components/Avatar';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ConfettiOverlay } from '@/src/components/ConfettiOverlay';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { GiftSkeleton } from '@/src/components/Skeleton';
import { Glyph } from '@/src/components/Glyph';
import { IconTile } from '@/src/components/IconTile';
import { Money } from '@/src/components/Money';
import { Screen } from '@/src/components/Screen';
import { TextField } from '@/src/components/TextField';
import { useCards } from '@/src/lib/cards';
import { claimShareUrl } from '@/src/lib/claim-link';
import { isGiftWaiting } from '@/src/lib/delivery';
import { useRecipients } from '@/src/lib/recipients';
import { isSessionCard } from '@/src/lib/sessions';
import { formatDate } from '@/src/lib/time';
import {
  sendVoucher,
  transferErrorCode,
  validateTransferRecipient,
  type TransferErrorCode,
  type TransferField,
  type TransferFieldError,
  type TransferResult,
} from '@/src/lib/transfer';
import type { GiftCard, Recipient } from '@/src/lib/types';
import { useThemeRefresh } from '@/src/lib/theme';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

type Step = 'compose' | 'review' | 'success';

const FIELD_ERROR_KEY: Record<TransferFieldError, string> = {
  nameRequired: 'transfer.errors.nameRequired',
  contactRequired: 'transfer.errors.contactRequired',
  emailInvalid: 'transfer.errors.emailInvalid',
  phoneInvalid: 'transfer.errors.phoneInvalid',
};

const MESSAGE_LIMIT = 140;

export default function TransferGiftScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, ownerId, getCard, canRedeem, sessionsLeft, valueLeft, reload } = useCards();
  const { recipients } = useRecipients();

  const [step, setStep] = useState<Step>('compose');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Partial<Record<TransferField, TransferFieldError>>>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<TransferErrorCode | null>(null);
  const [sentCard, setSentCard] = useState<GiftCard | null>(null);
  const [result, setResult] = useState<TransferResult | null>(null);
  const [link, setLink] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const card = id ? getCard(id) : null;
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const waiting = card ? isGiftWaiting(card) : false;
  const owned = Boolean(card && ownerId && card.claimed_by === ownerId);
  const transferable = Boolean(card && owned && !waiting && canRedeem(card));

  function applyRecipient(recipient: Recipient) {
    setName(recipient.name);
    setEmail(recipient.email ?? '');
    setPhone(recipient.phone ?? '');
    setErrors({});
  }

  function clearError(field: TransferField) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function review() {
    const next = validateTransferRecipient({ name, email, phone });
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSendError(null);
    setStep('review');
  }

  async function send() {
    if (!card) return;
    const next = validateTransferRecipient({ name, email, phone });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setStep('compose');
      return;
    }

    const snapshot = card;
    setSending(true);
    setSendError(null);
    try {
      const transfer = await sendVoucher({
        voucherId: card.id,
        name,
        email,
        phone,
        message,
      });
      const claimLink =
        transfer.delivery === 'link' && transfer.claimToken
          ? claimShareUrl(transfer.claimToken)
          : null;
      setSentCard(snapshot);
      setResult(transfer);
      setLink(claimLink);
      setStep('success');
      void reload();
    } catch (error) {
      setSendError(transferErrorCode(error));
    } finally {
      setSending(false);
    }
  }

  async function shareLink() {
    if (!link) return;
    try {
      await Share.share({
        message: t('transfer.shareMessage', {
          name: result?.recipientName || name.trim(),
          link,
        }),
        url: link,
      });
    } catch {
      // The share sheet was dismissed.
    }
  }

  function goWallet() {
    router.replace('/(customer)/(tabs)/gifts');
  }

  function goHome() {
    router.replace('/(customer)/(tabs)');
  }

  // The success state must render even after the wallet reload removes the
  // card from the sender's wallet, so it is checked before the card guard.
  if (step === 'success' && sentCard && result) {
    return (
      <Screen scroll={false} contentStyle={styles.successContent}>
        <ConfettiOverlay run />
        <View style={styles.successCenter}>
          <View style={styles.successBlob} />
          <View style={styles.successCircle}>
            <Glyph name="checkCircle" size={56} />
          </View>
          <Text style={styles.successTitle}>{t('transfer.successTitle')}</Text>
          <Text style={styles.successBody}>
            {result.delivery === 'in_app'
              ? t('transfer.successInApp', {
                  name: result.recipientName || name.trim(),
                })
              : t('transfer.successLink', {
                  name: result.recipientName || name.trim(),
                })}
          </Text>

          {link ? (
            <Card style={styles.linkCard}>
              <Text style={styles.linkLabel}>{t('transfer.linkLabel')}</Text>
              <Text selectable style={styles.linkValue}>
                {link}
              </Text>
              <Text style={styles.linkHint}>{t('transfer.successLinkBody')}</Text>
            </Card>
          ) : null}
        </View>

        <View style={styles.footer}>
          {link ? <Button label={t('transfer.shareCta')} onPress={shareLink} /> : null}
          <Button
            label={t('transfer.walletCta')}
            variant={link ? 'secondary' : 'primary'}
            onPress={goWallet}
          />
          <Button label={t('transfer.homeCta')} variant="secondary" onPress={goHome} />
        </View>
      </Screen>
    );
  }

  if (!ready) {
    return (
      <Screen>
        <FlowHeader title={t('transfer.title')} onBack={() => router.back()} />
        <GiftSkeleton />
      </Screen>
    );
  }

  if (!card || !transferable) {
    return (
      <Screen>
        <FlowHeader title={t('transfer.title')} onBack={() => router.back()} />
        <EmptyState
          title={t('transfer.unavailableTitle')}
          body={waiting ? t('transfer.unavailableWaiting') : t('transfer.unavailableBody')}
          icon="gift"
          tone="lavender"
        />
        <Button label={t('transfer.walletCta')} onPress={goWallet} />
      </Screen>
    );
  }

  const sessionCard = isSessionCard(card);
  const balance = valueLeft(card);
  const sessions = sessionsLeft(card);
  const recipientName = name.trim();

  if (step === 'review') {
    return (
      <Screen>
        <FlowHeader
          title={t('transfer.reviewTitle')}
          subtitle={t('transfer.reviewSubtitle')}
          onBack={() => setStep('compose')}
        />

        <GiftPreview
          card={card}
          balance={balance}
          sessions={sessions}
          sessionCard={sessionCard}
          lang={lang}
        />

        <Card style={styles.reviewCard}>
          <Row label={t('transfer.to')} value={recipientName} />
          {email.trim() ? <Row label={t('transfer.email')} value={email.trim()} /> : null}
          {phone.trim() ? <Row label={t('transfer.phone')} value={phone.trim()} /> : null}
          {message.trim() ? (
            <Row label={t('transfer.message')} value={message.trim()} />
          ) : null}
          <Row label={t('transfer.delivery')} value={t('transfer.deliveryUnknown')} />
        </Card>

        <Card tone="gold" style={styles.notice}>
          <Glyph name="info" size={18} />
          <Text style={styles.noticeText}>
            {t('transfer.reviewNotice', { name: recipientName })}
          </Text>
        </Card>

        {sendError ? (
          <Text style={styles.errorLine}>{t(`transfer.errors.${sendError}`)}</Text>
        ) : null}

        <Button
          label={t('transfer.confirmCta')}
          onPress={send}
          loading={sending}
          loadingLabel={t('transfer.sending')}
        />
        <Button
          label={t('transfer.edit')}
          variant="secondary"
          onPress={() => setStep('compose')}
          disabled={sending}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlowHeader
        title={t('transfer.title')}
        subtitle={t('transfer.subtitle')}
        onBack={() => (router.canGoBack() ? router.back() : goWallet())}
      />

      <GiftPreview
        card={card}
        balance={balance}
        sessions={sessions}
        sessionCard={sessionCard}
        lang={lang}
      />

      {recipients.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t('transfer.saved')}</Text>
          <View style={styles.savedList}>
            {recipients.slice(0, 4).map((recipient) => (
              <Pressable
                key={recipient.id}
                onPress={() => applyRecipient(recipient)}
                accessibilityRole="button"
                accessibilityLabel={recipient.name}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Card style={styles.savedRow}>
                  <Avatar name={recipient.name} size={38} tone="lavender" />
                  <View style={styles.savedCopy}>
                    <Text style={styles.savedName} numberOfLines={1}>
                      {recipient.name}
                    </Text>
                    <Text style={styles.savedMeta} numberOfLines={1}>
                      {recipient.email || recipient.phone || ''}
                    </Text>
                  </View>
                  <Glyph name="arrowRight" size={16} color={colors.textMuted} />
                </Card>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.form}>
        <TextField
          label={t('transfer.name')}
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearError('name');
          }}
          autoCapitalize="words"
          placeholder={t('transfer.namePlaceholder')}
          error={errors.name ? t(FIELD_ERROR_KEY[errors.name]) : undefined}
        />
        <TextField
          label={t('transfer.email')}
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clearError('email');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={t('transfer.emailPlaceholder')}
          error={errors.email ? t(FIELD_ERROR_KEY[errors.email]) : undefined}
        />
        <TextField
          label={t('transfer.phone')}
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            clearError('phone');
          }}
          keyboardType="phone-pad"
          placeholder={t('transfer.phonePlaceholder')}
          error={errors.phone ? t(FIELD_ERROR_KEY[errors.phone]) : undefined}
        />
        <Text style={styles.contactHint}>{t('transfer.contactHint')}</Text>

        <TextField
          label={t('transfer.message')}
          value={message}
          onChangeText={(value) => setMessage(value.slice(0, MESSAGE_LIMIT))}
          placeholder={t('transfer.messagePlaceholder')}
          multiline
          numberOfLines={4}
          style={styles.messageInput}
        />
        <Text style={styles.counter}>
          {t('transfer.messageCounter', { count: message.length, max: MESSAGE_LIMIT })}
        </Text>
      </View>

      <Button label={t('transfer.continueCta')} onPress={review} />
    </Screen>
  );
}

function GiftPreview({
  card,
  balance,
  sessions,
  sessionCard,
  lang,
}: {
  card: GiftCard;
  balance: number;
  sessions: number;
  sessionCard: boolean;
  lang: 'en' | 'ar';
}) {
  const { t } = useTranslation();
  return (
    <Card tone="teal" style={styles.preview}>
      <View style={styles.previewTop}>
        <IconTile
          icon={card.icon ?? 'gift'}
          imageUrl={card.image_url}
          size={46}
          tone="surface"
        />
        <View style={styles.previewCopy}>
          <Text style={styles.previewVendor} numberOfLines={1}>
            {card.partner_name ?? card.vendor_name ?? card.offer_title ?? t('cards.details')}
          </Text>
          <Text style={styles.previewLabel}>{t('transfer.cardLabel')}</Text>
        </View>
        <Glyph name="send" size={18} color={colors.tealDark} />
      </View>

      <Text style={styles.previewBalanceLabel}>
        {sessionCard ? t('sessions.remaining') : t('transfer.balanceLabel')}
      </Text>
      {sessionCard ? (
        <Text style={styles.previewSessions}>
          {t('sessions.leftOf', {
            remaining: String(sessions),
            total: String(card.total_sessions ?? 1),
          })}
        </Text>
      ) : (
        <Money minor={balance} style={styles.previewBalance} locale={lang} />
      )}
      <Text style={styles.previewExpiry}>
        {card.expires_at
          ? t('cards.expires', { date: formatDate(card.expires_at, lang) })
          : t('cards.noExpiry')}
      </Text>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  preview: { gap: spacing.xs },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  previewCopy: { flex: 1, gap: 1 },
  previewVendor: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  previewLabel: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  previewBalanceLabel: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  previewBalance: {
    fontSize: 34,
    color: colors.primaryDark,
  },
  previewSessions: {
    fontFamily: fonts.extrabold,
    fontSize: 30,
    color: colors.text,
  },
  previewExpiry: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  section: { gap: spacing.sm },
  sectionLabel: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  savedList: { gap: spacing.xs },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  savedCopy: { flex: 1, gap: 1 },
  savedName: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  savedMeta: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  pressed: { opacity: 0.88 },
  form: { gap: spacing.md },
  contactHint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    marginTop: -spacing.xs,
  },
  messageInput: { minHeight: 110, textAlignVertical: 'top' },
  counter: {
    alignSelf: 'flex-end',
    fontFamily: fonts.medium,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    marginTop: -spacing.sm,
  },
  reviewCard: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rowLabel: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  rowValue: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.text,
    textAlign: 'right',
  },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noticeText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 20,
  },
  errorLine: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.danger,
    textAlign: 'center',
  },
  successContent: { flex: 1, justifyContent: 'space-between' },
  successCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  successBlob: {
    position: 'absolute',
    top: '20%',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.lavenderTint,
  },
  successCircle: {
    width: 140,
    height: 140,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.tealTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  successTitle: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xxl,
    color: colors.text,
    textAlign: 'center',
  },
  successBody: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: spacing.sm,
  },
  linkCard: { alignSelf: 'stretch', gap: spacing.xs, marginTop: spacing.md },
  linkLabel: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  linkValue: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.tealDark,
  },
  linkHint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    lineHeight: 17,
  },
  footer: { gap: spacing.sm },
}));
