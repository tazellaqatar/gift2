import React, { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { ClaimCardArt } from '@/src/components/ClaimCardArt';
import { ConfettiOverlay } from '@/src/components/ConfettiOverlay';
import { GiftMediaView } from '@/src/components/GiftMediaView';
import { IconTile } from '@/src/components/IconTile';
import { Money } from '@/src/components/Money';
import { Screen } from '@/src/components/Screen';
import { useAuth } from '@/src/lib/auth';
import { fetchClaimBasket, fetchClaimGift, type ClaimBasket, type ClaimGift } from '@/src/lib/claim';
import { useThemeRefresh } from '@/src/lib/theme';
import { formatDate } from '@/src/lib/time';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';
import { Glyph } from '@/src/components/Glyph';

export default function ClaimLandingScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { token } = useLocalSearchParams<{ token: string }>();
  const { user } = useAuth();
  const [gift, setGift] = useState<ClaimGift | null>(null);
  const [basket, setBasket] = useState<ClaimBasket | null>(null);
  const [isBasket, setIsBasket] = useState(false);
  const [loading, setLoading] = useState(!!token);
  const [opened, setOpened] = useState(false);

  const [intro] = useState(() => new Animated.Value(0));
  const [envelope] = useState(() => new Animated.Value(0));
  const [reveal] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    if (!token) return;
    fetchClaimGift(token)
      .then((row) => {
        if (!active) return;
        if (row) {
          setGift(row);
        } else {
          fetchClaimBasket(token)
            .then((b) => {
              if (!active) return;
              if (b) {
                setBasket(b);
                setIsBasket(true);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => active && setGift(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [intro]);

  function handleOpen() {
    if (opened) return;
    setOpened(true);
    Animated.sequence([
      Animated.timing(envelope, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.back(1.1)),
        useNativeDriver: true,
      }),
      Animated.timing(reveal, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }

  if (!token || (!loading && !gift && !basket)) {
    return (
      <Screen>
        <View style={styles.center}>
          <View style={styles.heroCircle}>
            <Glyph name="help" size={40} />
          </View>
          <Text style={styles.title}>{t('claim.invalidTitle')}</Text>
          <Text style={styles.subtitle}>{t('claim.invalidBody')}</Text>
        </View>
      </Screen>
    );
  }

  const senderName = isBasket ? basket?.creatorName ?? '' : gift?.sender ?? '';
  const recipientName = isBasket ? basket?.recipientName ?? '' : '';
  const title = isBasket
    ? t('basket.claimTitle', { defaultValue: 'A gift book for you' })
    : t('claimExtra.revealTitle');
  const subtitle = isBasket
    ? t('basket.claimSubtitle', { defaultValue: 'From {{name}}', name: senderName })
    : t('claim.from', { name: senderName || gift?.vendor || '' });

  const cardLift = envelope.interpolate({ inputRange: [0, 1], outputRange: [0, -34] });
  const cardScale = envelope.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });
  const flapRotate = envelope.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-18deg'] });
  const revealOpacity = reveal.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const revealTranslate = reveal.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });
  const heroOpacity = intro.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const heroTranslate = intro.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  return (
    <Screen contentStyle={styles.content}>
      <ConfettiOverlay run={!loading && (!!gift || !!basket)} />

      <Animated.View style={[styles.hero, { opacity: heroOpacity, transform: [{ translateY: heroTranslate }] }]}>
        <View style={styles.heroBlobA} />
        <View style={styles.heroBlobB} />
        <View style={styles.heroCircle}>
          <Glyph name={isBasket ? 'book' : 'gift'} size={42} />
        </View>
        <Text style={styles.kicker}>{t('claim.title')}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </Animated.View>

      <Animated.View style={{ transform: [{ translateY: cardLift }, { scale: cardScale }] }}>
        <View style={styles.envelopeShell}>
          <Animated.View style={[styles.envelopeFlap, { transform: [{ rotateX: flapRotate }] }]} />
          <View style={styles.envelopeBody}>
            {isBasket ? (
              <View style={styles.basketCover}>
                <IconTile icon="book" size={72} tone="gold" />
                <Text style={styles.basketName} numberOfLines={2}>{basket?.name}</Text>
                <Text style={styles.basketMeta}>
                  {t('basket.forRecipient', { name: recipientName || t('send.recipientTitle') })}
                </Text>
              </View>
            ) : gift ? (
              <ClaimCardArt gift={gift} height={260} style={styles.cardArt} />
            ) : (
              <View style={styles.loadingCard}>
                <Text style={styles.loadingText}>{t('common.loading')}</Text>
              </View>
            )}
          </View>
        </View>
      </Animated.View>

      {!opened ? (
        <View style={styles.openBlock}>
          <Text style={styles.openHint}>
            {isBasket
              ? t('basket.claimBody', { defaultValue: 'Tap to open your gift book' })
              : t('claimExtra.revealBody')}
          </Text>
          <Button
            label={t('claimExtra.openCta', { defaultValue: 'Open your gift' })}
            onPress={handleOpen}
            disabled={loading || (!gift && !basket)}
          />
        </View>
      ) : (
        <Animated.View style={{ opacity: revealOpacity, transform: [{ translateY: revealTranslate }], gap: spacing.md }}>
          <Card tone="teal" style={styles.detailsCard}>
            <View style={styles.vendorRow}>
              <IconTile icon={isBasket ? 'book' : 'coffee'} size={56} tone="gold" />
              <View style={styles.vendorCopy}>
                <Text style={styles.vendor}>{isBasket ? basket?.name : gift?.vendor}</Text>
                <Text style={styles.from}>
                  {isBasket
                    ? t('basket.claimSubtitle', { defaultValue: 'From {{name}}', name: senderName })
                    : t('claim.from', { name: senderName })}
                </Text>
              </View>
              {!isBasket ? <Money minor={gift?.amountMinor ?? 0} style={styles.amount} /> : null}
            </View>

            {isBasket ? (
              <View style={styles.messageBox}>
                <Text style={styles.messageLabel}>{t('claim.messageLabel')}</Text>
                <Text style={styles.message}>
                  {basket?.note || t('basket.claimBody', { defaultValue: 'Open your gift book to see what’s inside.' })}
                </Text>
                <Text style={styles.expires}>
                  {basket?.itemCount ?? 0} {(basket?.itemCount ?? 0) === 1 ? 'gift card' : 'gift cards'}
                </Text>
              </View>
            ) : (
              <>
                {gift?.media.map((item, index) => (
                  <GiftMediaView
                    key={`${item.url}-${index}`}
                    media={item}
                    height={180}
                    style={styles.attachment}
                  />
                ))}
                <View style={styles.messageBox}>
                  <Text style={styles.messageLabel}>{t('claim.messageLabel')}</Text>
                  <Text style={styles.message}>{gift?.message || t('claimExtra.message')}</Text>
                </View>
                <Text style={styles.expires}>
                  {t('claim.expires', { date: formatDate(gift?.expiresAt ?? null, i18n.language) })}
                </Text>
              </>
            )}
          </Card>

          <Card style={styles.saveCard}>
            <Text style={styles.saveTitle}>
              {user ? t('claimExtra.addToWallet') : t('claimExtra.addTitle')}
            </Text>
            <Text style={styles.saveBody}>
              {user
                ? t('claimExtra.addBody')
                : t('claimExtra.addBody')}
            </Text>
            <Button
              label={user ? t('claimExtra.addToWallet') : t('claimExtra.createAccount')}
              onPress={() => router.push(`/claim/${token}/add`)}
            />
            {!user ? (
              <Button
                label={t('claimExtra.signIn')}
                variant="secondary"
                onPress={() => router.push(`/claim/${token}/login`)}
              />
            ) : null}
          </Card>
        </Animated.View>
      )}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  content: { gap: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingTop: 80 },
  hero: { alignItems: 'center', gap: spacing.xs, paddingTop: spacing.md },
  heroBlobA: {
    position: 'absolute',
    top: -10,
    left: '10%',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.pinkTint,
  },
  heroBlobB: {
    position: 'absolute',
    top: 20,
    right: '8%',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colors.tealTint,
  },
  heroCircle: {
    width: 110,
    height: 110,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.display,
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  envelopeShell: {
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    overflow: 'hidden',
  },
  envelopeFlap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: colors.lavenderTint,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
    zIndex: 2,
  },
  envelopeBody: {
    paddingTop: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 280,
  },
  cardArt: { alignSelf: 'center', maxWidth: 280 },
  basketCover: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  basketName: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xl,
    color: colors.text,
    textAlign: 'center',
  },
  basketMeta: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    textAlign: 'center',
  },
  loadingCard: { paddingVertical: spacing.xxl, alignItems: 'center' },
  loadingText: { fontFamily: fonts.medium, fontSize: fontSizes.md, color: colors.textMuted },
  openBlock: { gap: spacing.sm, alignItems: 'stretch' },
  openHint: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  detailsCard: { gap: spacing.sm },
  vendorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vendorCopy: { flex: 1, gap: 1 },
  vendor: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  from: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  amount: { fontSize: fontSizes.xl, color: colors.text },
  attachment: { marginTop: spacing.xs },
  messageBox: {
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 4,
  },
  messageLabel: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  message: { fontFamily: fonts.regular, fontSize: fontSizes.md, color: colors.text, lineHeight: 21 },
  expires: { fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.textMuted },
  saveCard: { gap: spacing.sm },
  saveTitle: { fontFamily: fonts.extrabold, fontSize: fontSizes.lg, color: colors.text },
  saveBody: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted, lineHeight: 20 },
}));
