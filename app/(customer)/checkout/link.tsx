import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Share, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PartyPopper } from 'lucide-react-native';

import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { Screen } from '@/src/components/Screen';
import { claimShareUrl } from '@/src/lib/claim-link';
import { buyerClaimLink, buyerVoucherForOrder } from '@/src/lib/data';
import { hasSupabaseConfig } from '@/src/lib/supabase';
import { useGiftDraft } from '@/src/lib/gift-draft';
import { useThemeRefresh } from '@/src/lib/theme';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

/**
 * The recipient's shareable link for a single gift-card purchase.
 *
 * A real payment only stores a hash of the claim token, so the raw token handed
 * back by the demo order (or minted here with buyer_claim_link) is the only
 * moment the customer can copy a link. Show it on its own screen before the
 * receipt, where it cannot be lost by navigating away.
 */
export default function CheckoutLinkScreen() {
  useThemeRefresh();
  const { t } = useTranslation();
  const { orderId, claimToken } = useLocalSearchParams<{ orderId?: string; claimToken?: string }>();
  const { draft, reset } = useGiftDraft();
  const [link, setLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const started = useRef(false);

  const resolveLink = useCallback(
    async (force = false) => {
      if (!force && started.current) return;
      started.current = true;
      // The demo order returns its raw token at payment time; no RPC is needed.
      if (claimToken) {
        setLink(claimShareUrl(claimToken));
        setError(false);
        setLoading(false);
        return;
      }
      if (!orderId || !hasSupabaseConfig) {
        setError(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(false);
      try {
        const voucher = await buyerVoucherForOrder(orderId);
        if (!voucher) throw new Error('voucher not available yet');
        const token = await buyerClaimLink(voucher.id);
        setLink(claimShareUrl(token));
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [claimToken, orderId],
  );

  useEffect(() => {
    // Defer so the first state update happens after mount rather than inside
    // the effect body (which React flags as a cascading render).
    const timer = setTimeout(() => void resolveLink(), 0);
    return () => clearTimeout(timer);
  }, [resolveLink]);

  async function shareLink() {
    if (!link) return;
    try {
      await Share.share({
        message: t('checkout.linkShareMessage', {
          name: draft.recipient?.name ?? '',
          link,
        }),
        url: link,
      });
    } catch {
      // The customer dismissed the share sheet.
    }
  }

  function finish() {
    reset();
    // The gift was sent to somebody else, so it will not appear in My Wallet.
    router.replace('/(customer)/(tabs)');
  }

  return (
    <Screen>
      <FlowHeader title={t('checkout.paymentTitle')} onBack={finish} />

      <Card tone="teal" style={styles.hero}>
        <View style={styles.icon}>
          <PartyPopper size={22} color={colors.ink} />
        </View>
        <Text style={styles.title}>{t('checkout.linkReadyTitle')}</Text>
        <Text style={styles.body}>
          {t('checkout.linkReadyBody', { name: draft.recipient?.name ?? '' })}
        </Text>
      </Card>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.teal} />
          <Text style={styles.loadingText}>{t('checkout.linkLoading')}</Text>
        </View>
      ) : null}

      {error ? (
        <>
          <EmptyState
            title={t('checkout.linkErrorTitle')}
            body={t('checkout.linkError')}
            icon="link"
            tone="lavender"
          />
          <Button
            label={t('checkout.linkRetry')}
            onPress={() => void resolveLink(true)}
            loading={loading}
          />
        </>
      ) : null}

      {link ? (
        <>
          <Card style={styles.linkCard}>
            <Text style={styles.linkLabel}>{t('checkout.recipientLink')}</Text>
            <Text selectable style={styles.linkValue}>
              {link}
            </Text>
          </Card>
          <Button label={t('checkout.shareLinkCta')} onPress={shareLink} />
        </>
      ) : null}

      <Button label={t('checkout.linkDone')} variant="secondary" onPress={finish} />
    </Screen>
  );
}

const styles = themedStyles(() => ({
  hero: { gap: spacing.xs },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.extrabold, fontSize: fontSizes.lg, color: colors.text },
  body: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 20,
  },
  loading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  loadingText: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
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
}));
