import React, { useState } from 'react';
import { ActivityIndicator, Share, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PartyPopper } from 'lucide-react-native';

import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { Chip } from '@/src/components/Chip';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { GiftBox3D } from '@/src/components/GiftBox3D';
import { Money } from '@/src/components/Money';
import { ParticipantStack } from '@/src/components/ParticipantStack';
import { Screen } from '@/src/components/Screen';
import { TextField } from '@/src/components/TextField';
import { useAuth } from '@/src/lib/auth';
import { useThemeRefresh } from '@/src/lib/theme';
import { basketTotal, useBaskets } from '@/src/lib/baskets';
import { claimShareUrl } from '@/src/lib/claim-link';
import { formatMoney } from '@/src/lib/money';
import type { DeliveryMethod } from '@/src/lib/gift-draft';
import { isUsablePhone, shareOnWhatsapp } from '@/src/lib/whatsapp';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

const METHODS: DeliveryMethod[] = ['email', 'sms', 'whatsapp', 'link'];

export default function SendBasketScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { ready, getBasket, sendBasket, basketClaimLink } = useBaskets();
  const basket = id ? getBasket(id) : null;

  // The creator's name and note fall back to whatever the basket already has,
  // so a late-hydrating basket fills the form without an effect copying state.
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const name = nameEdit ?? basket?.recipient_name ?? '';
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [method, setMethod] = useState<DeliveryMethod>('email');
  const [messageEdit, setMessageEdit] = useState<string | null>(null);
  const message = messageEdit ?? basket?.note ?? '';
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  // The recipient's claim link, shown after sending. Only the token hash is
  // stored in the database, so the raw link is captured here at mint time.
  const [sentLink, setSentLink] = useState<string | null>(null);
  const [linkError, setLinkError] = useState(false);
  const [whatsappOpened, setWhatsappOpened] = useState(false);

  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const isOwner = basket ? basket.creator_id === (user?.id ?? 'demo-user') : false;

  function finishSent() {
    if (!basket) return;
    // Close the send screen and the basket screen beneath it, then open the
    // finished basket fresh so Back returns to the tabs, not to this form.
    if (router.canDismiss()) {
      router.dismissAll();
      router.push(`/(customer)/basket/${basket.id}?sent=1`);
      return;
    }
    router.replace(`/(customer)/basket/${basket.id}?sent=1`);
  }

  async function shareLink() {
    if (!sentLink) return;
    try {
      await Share.share({
        message: t('basket.shareClaimMessage', {
          name: name.trim() || basket?.recipient_name || '',
          link: sentLink,
        }),
        url: sentLink,
      });
    } catch {
      // The user dismissed the share sheet.
    }
  }

  async function retryLink() {
    if (!basket || sending) return;
    setSending(true);
    try {
      const token = await basketClaimLink(basket.id);
      setSentLink(claimShareUrl(token));
      setLinkError(false);
    } catch {
      setLinkError(true);
    } finally {
      setSending(false);
    }
  }

  async function send() {
    if (!basket || sending) return;
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = t('common.required');
    if (method === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = t('auth.invalidEmail');
    }
    if (method === 'sms' && phone.trim().length < 6) nextErrors.phone = t('common.required');
    if (method === 'whatsapp' && !isUsablePhone(phone)) {
      nextErrors.phone = t('basket.whatsappNumber');
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSending(true);
    setLinkError(false);
    setWhatsappOpened(false);
    try {
      // Delivery is queued by the backend after the payment provider settles in
      // production. Demo mode completes after a short simulated hand-off.
      await sendBasket(basket.id, { recipientName: name.trim(), message: message.trim() });

      // Link and WhatsApp delivery both need the recipient's claim link, not
      // the contributor invite link. Mint it now and keep the raw token, because
      // only its hash is stored from here on.
      if (method === 'link' || method === 'whatsapp') {
        let link: string;
        try {
          const token = await basketClaimLink(basket.id);
          link = claimShareUrl(token);
        } catch {
          setLinkError(true);
          return;
        }
        setSentLink(link);

        if (method === 'whatsapp') {
          // The customer sends the message from their own conversation. The
          // message now carries the recipient claim link, so it opens the gift
          // rather than the contributor join screen.
          const opened = await shareOnWhatsapp(
            phone,
            t('basket.whatsappMessage', { name: name.trim(), link }),
          );
          if (!opened) {
            setErrors({ whatsapp: t('basket.whatsappError') });
            return;
          }
          setWhatsappOpened(true);
        }
        // Keep the link on screen so it can still be copied or shared if the
        // hand-off did not finish.
        return;
      }

      finishSent();
    } catch {
      setErrors({ form: t('common.errorGeneric') });
    } finally {
      setSending(false);
    }
  }

  if (!ready) {
    return (
      <Screen>
        <FlowHeader title={t('basket.sendTitle')} onBack={() => router.back()} />
        <ActivityIndicator color={colors.teal} style={styles.loader} />
      </Screen>
    );
  }

  if (!basket) {
    return (
      <Screen>
        <FlowHeader title={t('basket.sendTitle')} onBack={() => router.back()} />
        <EmptyState
          title={t('states.not-found.title')}
          body={t('states.not-found.body')}
          icon="gift"
          tone="lavender"
        />
      </Screen>
    );
  }

  // The recipient's link, minted when the box is sent. This is deliberately
  // shown before the "completed" state: the basket is marked completed by the
  // same action, and the raw link exists only in this moment.
  if (sentLink) {
    return (
      <Screen>
        <FlowHeader title={t('basket.sendTitle')} onBack={finishSent} />

        <Card tone="teal" style={styles.sentCard}>
          <View style={styles.sentIcon}>
            <PartyPopper size={22} color={colors.ink} />
          </View>
          <Text style={styles.sentTitle}>{t('basket.linkReadyTitle')}</Text>
          <Text style={styles.sentBody}>
            {t('basket.linkReadyBody', { name: name.trim() || basket.recipient_name })}
          </Text>
        </Card>

        <Card style={styles.linkCard}>
          <Text style={styles.linkLabel}>{t('basket.recipientLink')}</Text>
          <Text selectable style={styles.linkValue}>
            {sentLink}
          </Text>
        </Card>

        {errors.whatsapp ? <Text style={styles.whatsappError}>{errors.whatsapp}</Text> : null}
        {whatsappOpened ? <Text style={styles.sentNote}>{t('basket.whatsappOpened')}</Text> : null}

        <Button label={t('basket.shareLinkCta')} onPress={shareLink} />
        <Button label={t('basket.linkDone')} variant="secondary" onPress={finishSent} />
      </Screen>
    );
  }

  if (linkError) {
    return (
      <Screen>
        <FlowHeader title={t('basket.sendTitle')} onBack={finishSent} />
        <EmptyState
          title={t('basket.claimLinkErrorTitle')}
          body={t('basket.claimLinkError')}
          icon="link"
          tone="lavender"
        />
        <Button label={t('basket.linkRetry')} onPress={retryLink} loading={sending} />
        <Button label={t('basket.linkDone')} variant="secondary" onPress={finishSent} />
      </Screen>
    );
  }

  if (!isOwner) {
    return (
      <Screen>
        <FlowHeader title={t('basket.sendTitle')} onBack={() => router.back()} />
        <EmptyState
          title={t('basket.onlyOwnerTitle')}
          body={t('basket.onlyOwnerBody')}
          icon="lock"
          tone="lavender"
        />
        <Button label={t('basket.backToBaskets')} onPress={() => router.back()} />
      </Screen>
    );
  }

  if (basket.status === 'completed' && !sending) {
    return (
      <Screen>
        <FlowHeader title={t('basket.sendTitle')} onBack={() => router.back()} />
        <EmptyState
          title={t('basket.completedTitle')}
          body={t('basket.completedBody')}
          icon="congratulations"
          tone="gold"
        />
        <Button label={t('basket.backToBaskets')} onPress={() => router.back()} />
      </Screen>
    );
  }

  const total = basketTotal(basket);

  return (
    <Screen>
      <FlowHeader
        title={t('basket.sendTitle')}
        subtitle={t('basket.sendSubtitle')}
        onBack={() => router.back()}
      />

      <Card tone="gold" style={styles.hero}>
        <GiftBox3D basket={basket} size={170} showMeta={false} />
        <View style={styles.heroStats}>
          <View style={styles.heroStat}>
            <Text style={styles.heroValue}>{basket.items.length}</Text>
            <Text style={styles.heroLabel}>{t('basket.giftCards')}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStat}>
            <Text style={styles.heroValue}>{basket.participants.length}</Text>
            <Text style={styles.heroLabel}>{t('basket.contributors')}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStat}>
            <Money minor={total} style={styles.heroTotal} />
            <Text style={styles.heroLabel}>{t('basket.totalValue')}</Text>
          </View>
        </View>
        <View style={styles.peopleRow}>
          <ParticipantStack participants={basket.participants} size={28} max={5} />
          <Text style={styles.peopleText} numberOfLines={1}>
            {t('basket.byCreator', { name: basket.creator_name })}
          </Text>
        </View>
      </Card>

      <Card tone="teal" style={styles.info}>
        <PartyPopper size={18} color={colors.ink} />
        <Text style={styles.infoText}>{t('basket.sendBody')}</Text>
      </Card>

      <Card style={styles.form}>
        <Text style={styles.sectionTitle}>{t('basket.sendTo')}</Text>
        <TextField
          label={t('send.recipientName')}
          value={name}
          onChangeText={(value) => {
            setNameEdit(value);
            setErrors((prev) => ({ ...prev, name: '' }));
          }}
          autoCapitalize="words"
          error={errors.name}
        />
        <View style={styles.methods}>
          {METHODS.map((entry) => (
            <Chip
              key={entry}
              label={
                entry === 'email'
                  ? t('send.deliveryEmail')
                  : entry === 'sms'
                    ? t('send.deliverySms')
                    : entry === 'whatsapp'
                      ? t('send.deliveryWhatsapp')
                      : t('send.deliveryLink')
              }
              active={method === entry}
              onPress={() => setMethod(entry)}
            />
          ))}
        </View>
        {method === 'email' ? (
          <TextField
            label={t('send.recipientEmail')}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setErrors((prev) => ({ ...prev, email: '' }));
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
          />
        ) : null}
        {method === 'sms' || method === 'whatsapp' ? (
          <TextField
            label={
              method === 'whatsapp' ? t('basket.whatsappNumberLabel') : t('send.recipientPhone')
            }
            value={phone}
            onChangeText={(value) => {
              setPhone(value);
              setErrors((prev) => ({ ...prev, phone: '' }));
            }}
            keyboardType="phone-pad"
            error={errors.phone}
            hint={method === 'whatsapp' ? t('basket.sendWhatsappBody') : undefined}
          />
        ) : null}
        {errors.whatsapp ? <Text style={styles.whatsappError}>{errors.whatsapp}</Text> : null}
        <TextField
          label={t('basket.sendMessage')}
          value={message}
          onChangeText={setMessageEdit}
          placeholder={t('basket.sendMessagePlaceholder', { name: name.trim() || basket.recipient_name })}
          multiline
          numberOfLines={4}
          style={styles.messageInput}
        />
      </Card>

      <Card style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{t('basket.sendSummary')}</Text>
          <Text style={styles.summaryValue}>
            {t('basket.sendSummaryValue', {
              count: basket.items.length,
              amount: formatMoney(total, lang),
            })}
          </Text>
        </View>
      </Card>

      <Button
        label={method === 'whatsapp' ? t('basket.sendWhatsapp') : t('basket.sendConfirm')}
        onPress={send}
        loading={sending}
      />
    </Screen>
  );
}

const styles = themedStyles(() => ({
  loader: { marginTop: spacing.xxl },
  hero: { gap: spacing.sm, alignItems: 'stretch' },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingTop: spacing.sm,
  },
  heroStat: { flex: 1, alignItems: 'center', gap: 0 },
  heroValue: { fontFamily: fonts.extrabold, fontSize: fontSizes.xl, color: colors.text },
  heroTotal: { fontSize: fontSizes.lg, color: colors.text },
  heroLabel: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  heroDivider: { width: 1, height: 28, backgroundColor: colors.borderSoft },
  peopleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  peopleText: { flex: 1, fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.textMuted },
  info: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  infoText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 18,
  },
  form: { gap: spacing.sm },
  sectionTitle: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  sentCard: { gap: spacing.xs },
  sentIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentTitle: { fontFamily: fonts.extrabold, fontSize: fontSizes.lg, color: colors.text },
  sentBody: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 20,
  },
  sentNote: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.success,
    textAlign: 'center',
  },
  linkCard: { gap: spacing.xs },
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
  whatsappError: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.xs,
    color: colors.danger,
  },
  messageInput: { minHeight: 96, textAlignVertical: 'top' },
  summary: {},
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  summaryLabel: { fontFamily: fonts.medium, fontSize: fontSizes.sm, color: colors.textMuted },
  summaryValue: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: fontSizes.sm,
    color: colors.text,
    textAlign: 'right',
  },
}));
