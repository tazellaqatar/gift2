import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/src/components/Badge';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { IconTile, type IconTileTone } from '@/src/components/IconTile';
import { PhotoHero } from '@/src/components/PhotoHero';
import { ProductTile } from '@/src/components/ProductTile';
import { BasketPickerModal } from '@/src/components/BasketPickerModal';
import { Screen } from '@/src/components/Screen';
import { SectionHeader } from '@/src/components/SectionHeader';
import { BusinessSkeleton } from '@/src/components/Skeleton';
import { businessPhoto } from '@/src/lib/category-art';
import {
  offerBusinessId,
  offerStartingPriceMinor,
  offerTitle,
  offerTone,
} from '@/src/lib/catalog';
import { useThemeRefresh } from '@/src/lib/theme';
import { useAuth } from '@/src/lib/auth';
import { useBaskets } from '@/src/lib/baskets';
import {
  getBusiness,
  listOffersForBusiness,
  listVendorLocations,
  peekBusiness,
  peekLocations,
  peekOffersForBusiness,
} from '@/src/lib/data';
import { giftHref, pushOnce } from '@/src/lib/navigation';
import type { AccentTone, BusinessLocation, MarketplaceBusiness, Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '@/src/theme';

const PRODUCTS_PER_PAGE = 6;

export default function BusinessScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { activeBasket, baskets } = useBaskets();
  const { width: windowWidth } = useWindowDimensions();
  // Two product cards per row; flex: 1 used to fit the whole grid on one line.
  const gridCardWidth = Math.floor((windowWidth - spacing.gutter * 2 - spacing.sm) / 2);
  const { id, name: paramName, logo } = useLocalSearchParams<{
    id: string;
    name?: string;
    logo?: string;
  }>();

  // The home feed and the business list already hold this record. Start from
  // that copy (or the name passed in the route) so the title is right on the
  // first frame, then refresh quietly.
  const known = id ? peekBusiness(id) : null;
  const [offers, setOffers] = useState<Offer[]>(() => (id ? peekOffersForBusiness(id) : []));
  const [business, setBusiness] = useState<MarketplaceBusiness | null>(known);
  const [locations, setLocations] = useState<BusinessLocation[]>(() =>
    known ? peekLocations(known.id) : [],
  );
  const [loading, setLoading] = useState(Boolean(id) && !known);
  const [offersLoading, setOffersLoading] = useState(Boolean(id) && offers.length === 0);
  const [showAll, setShowAll] = useState(false);
  const [pickerOffer, setPickerOffer] = useState<Offer | null>(null);
  const request = useRef(0);

  function quickAdd(offer: Offer) {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    setPickerOffer(offer);
  }

  function addToWallet(offer: Offer) {
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/gift/[id]/design',
      params: { id: offer.id, intent: 'self' },
    });
  }

  function contributeTo(basketId: string) {
    const offer = pickerOffer;
    if (!offer) return;
    const amountMinor = offerStartingPriceMinor(offer);
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/basket/contribute',
      params: {
        basketId,
        items: JSON.stringify([{ offerId: offer.id, amountMinor }]),
      },
    });
  }

  function startNewBasket() {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    const offer = pickerOffer;
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/basket/create',
      params: offer ? { preset: offer.id } : undefined,
    });
  }

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    const token = ++request.current;
    const isActive = () => active && request.current === token;

    // Start both requests together. The business one is usually served from
    // memory; the offer query only asks for this business, not the whole
    // marketplace.
    const offersPromise = listOffersForBusiness(id);
    getBusiness(id)
      .then((found) => {
        if (!isActive()) return undefined;
        setBusiness(found);
        setLoading(false);
        const locationsPromise =
          found?.business_kind === 'vendor'
            ? listVendorLocations(found.id)
            : Promise.resolve<BusinessLocation[]>([]);
        return Promise.all([offersPromise, locationsPromise]).then(([offerRows, locationRows]) => {
          if (!isActive()) return;
          setOffers(offerRows);
          setLocations(locationRows);
        });
      })
      .catch(() => {
        if (!isActive()) return;
        setBusiness((current) => current ?? null);
        setLocations([]);
      })
      .finally(() => {
        if (!isActive()) return;
        setLoading(false);
        setOffersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const businessId = business?.id ?? id ?? '';
  const offersMatching = offers
    .filter((offer) => offerBusinessId(offer) === businessId)
    .sort((a, b) => {
      const aBundle = a.product_kind === 'bundle' ? 1 : 0;
      const bBundle = b.product_kind === 'bundle' ? 1 : 0;
      return bBundle - aBundle;
    });
  const visibleOffers = showAll ? offersMatching : offersMatching.slice(0, PRODUCTS_PER_PAGE);
  const primary = offersMatching[0];
  const tone = primary ? (offerTone(primary) as AccentTone) : 'lavender';
  const isPartner = business?.business_kind === 'partner';
  const name = business?.name ?? paramName ?? t('business.title');
  const location = business?.area ?? business?.city ?? primary?.location ?? null;
  const logoUrl = business?.logo_url ?? logo ?? null;
  const banner = business ? businessPhoto(business, offersMatching) : null;

  // The blueprint's "Dining · Coffee" line, built from the categories of the
  // cards this business actually sells.
  const categoryLine = [...new Set(offersMatching.map((offer) => offer.category))]
    .filter((category): category is NonNullable<typeof category> => Boolean(category))
    .slice(0, 3)
    .map((category) => t(`catalog.categories.${category}`))
    .join(' · ');

  // The one-line tagline above the branches line, taken from the business's
  // own description so it is never invented.
  const tagline = business?.description
    ? business.description.split(/(?<=\.)\s/)[0].slice(0, 110)
    : null;

  async function openMaps(address: string) {
    const query = encodeURIComponent(address);
    const url =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?q=${query}`
        : `https://www.google.com/maps/search/?api=1&query=${query}`;
    try {
      await Linking.openURL(url);
    } catch {
      // ignore
    }
  }

  if (loading && !business) {
    return (
      <Screen>
        <FlowHeader title={name} onBack={() => router.back()} />
        <BusinessSkeleton />
      </Screen>
    );
  }

  if (!business) {
    return (
      <Screen>
        <FlowHeader title={name} onBack={() => router.back()} />
        <EmptyState
          title={t('states.not-found.title')}
          body={t('states.not-found.body')}
          icon="store"
          tone="lavender"
        />
      </Screen>
    );
  }

  return (
    <Screen edges={[]} contentStyle={styles.bleed} style={styles.canvas} hideBlobs>
      <PhotoHero image={banner} height={260} bleed />

      {/* The sheet carries the logo, name and products over the banner. */}
      <View style={styles.sheet}>
      {/* The logo overlaps the photo, exactly as in the blueprint. */}
      <View style={styles.identity}>
        <View style={styles.logoRing}>
          <IconTile
            icon="store"
            imageUrl={logoUrl ?? undefined}
            size={72}
            tone={tone === 'sky' ? 'sky' : (tone as IconTileTone)}
          />
        </View>
        <View style={styles.identityCopy}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>
              {business.name}
            </Text>
            {isPartner ? <Badge label={t('business.partner')} tone="primary" /> : null}
          </View>
          {categoryLine ? <Text style={styles.categoryLine}>{categoryLine}</Text> : null}
          {tagline ? (
            <Text style={styles.tagline} numberOfLines={2}>
              {tagline}
            </Text>
          ) : null}
          <View style={styles.metaRow}>
            <MapPin size={13} color={colors.ink} />
            <Text style={styles.meta} numberOfLines={1}>
              {locations.length > 1
                ? t('business.availableAtAllBranches')
                : location ?? t('business.availableAtAllBranches')}
            </Text>
          </View>
        </View>
      </View>

      <SectionHeader
        title={t('business.featuredProducts')}
        actionLabel={
          offersMatching.length > PRODUCTS_PER_PAGE
            ? showAll
              ? t('common.showLess')
              : t('common.seeAll')
            : undefined
        }
        onAction={
          offersMatching.length > PRODUCTS_PER_PAGE ? () => setShowAll((current) => !current) : undefined
        }
        splash
      />
      {offersLoading && offersMatching.length === 0 ? (
        <Card style={styles.section}>
          <Text style={styles.body}>{t('common.loading')}</Text>
        </Card>
      ) : offersMatching.length === 0 ? (
        <EmptyState
          title={t('home.noOffers')}
          body={t('home.noOffersBody')}
          icon="gift"
          tone="lavender"
        />
      ) : (
        <View style={styles.grid}>
          {visibleOffers.map((offer) => (
            <ProductTile
              key={offer.id}
              offer={offer}
              width={gridCardWidth}
              onPress={() => pushOnce(giftHref(offer))}
              onAdd={() => quickAdd(offer)}
              addLabel={t('discovery.quickAdd')}
            />
          ))}
        </View>
      )}

      {isPartner ? (
        <Card tone="gold" style={styles.section}>
          <Text style={styles.sectionTitle}>{t('business.partnerGift')}</Text>
          <Text style={styles.body}>{t('business.partnerGiftBody')}</Text>
        </Card>
      ) : null}

      {business.description ? (
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>
            {t('business.about')} {business.name}
          </Text>
          <Text style={styles.body}>{business.description}</Text>
        </Card>
      ) : null}

      {!isPartner && locations.length > 0 ? (
        <>
          <SectionHeader title={t('business.locations')} splash />
          <View style={styles.list}>
            {locations.map((item) => (
              <Card key={item.id} style={styles.location}>
                <View style={styles.locationTop}>
                  <Text style={styles.locationArea}>{item.area}</Text>
                  <Badge label={item.hours} tone="success" />
                </View>
                <Text style={styles.locationAddress}>{item.address}</Text>
                <Text
                  style={styles.locationLink}
                  onPress={() => openMaps(item.address || item.area)}
                >
                  {t('business.openMaps')} →
                </Text>
              </Card>
            ))}
          </View>
        </>
      ) : null}
      </View>
          <BasketPickerModal
        visible={pickerOffer !== null}
        itemTitle={pickerOffer ? offerTitle(pickerOffer, (i18n?.language ?? 'en')) : undefined}
        baskets={baskets}
        selectedId={activeBasket?.id ?? null}
        onClose={() => setPickerOffer(null)}
        onSelect={contributeTo}
        onCreateNew={startNewBasket}
        onAddToWallet={() => pickerOffer && addToWallet(pickerOffer)}
      />
</Screen>
  );
}

const styles = themedStyles(() => ({
  // The banner runs edge-to-edge and under the status bar. The canvas is the
  // sheet's white too, so the page stays white through the bottom overscroll.
  canvas: { backgroundColor: colors.surface },
  bleed: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0, flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    marginTop: -radii.xl,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginTop: -44,
    paddingHorizontal: spacing.xs,
  },
  logoRing: {
    padding: 4,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
  },
  identityCopy: { flex: 1, gap: 2, paddingTop: 32 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  name: { fontFamily: fonts.extrabold, fontSize: fontSizes.xxl, color: colors.text, flexShrink: 1 },
  categoryLine: { fontFamily: fonts.medium, fontSize: fontSizes.sm, color: colors.textMuted },
  tagline: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 19,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  meta: { fontFamily: fonts.medium, fontSize: fontSizes.xs, color: colors.textMuted, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { gap: spacing.sm },
  sectionTitle: { fontFamily: fonts.bold, fontSize: fontSizes.lg, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: fontSizes.md, color: colors.textMuted, lineHeight: 21 },
  list: { gap: spacing.sm },
  location: { gap: spacing.xs },
  locationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  locationArea: { fontFamily: fonts.bold, fontSize: fontSizes.md, color: colors.text },
  locationAddress: { fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  locationLink: {
    fontFamily: fonts.semibold,
    fontSize: fontSizes.sm,
    color: colors.tealDark,
    marginTop: spacing.xs,
  },
}));
