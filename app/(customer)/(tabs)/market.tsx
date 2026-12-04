import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BasketPickerModal } from '@/src/components/BasketPickerModal';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { EmptyState } from '@/src/components/EmptyState';
import { PageHeader } from '@/src/components/PageHeader';
import { Screen } from '@/src/components/Screen';
import { SearchBar } from '@/src/components/SearchBar';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SponsoredCarousel, SponsoredStrip } from '@/src/components/SponsoredCarousel';
import {
  CategoryShortcut,
  CuratedCollectionCard,
  FeaturedBusinessCard,
  MerchantSavingsCard,
  PrepaidOfferCard,
  RecommendationRow,
  TrendingGiftCard,
} from '@/src/components/DiscoveryCards';
import {
  configuredCollections,
  sectionsForPage,
  selectFeaturedBusinesses,
  useAppConfig,
  type HomeSectionKey,
} from '@/src/lib/app-config';
import {
  CURATED_COLLECTIONS,
  offerBusinessId,
  offerSavingPercent,
  offerStartingPriceMinor,
  offerTitle,
  offersForCollection,
} from '@/src/lib/catalog';
import { useThemeRefresh } from '@/src/lib/theme';
import {
  categoryLabel,
  listActiveOffers,
  listAppCategories,
  listBusinessesByIds,
  listMarketplaceBusinesses,
  listMyInterests,
  listNewBusinesses,
  listPopularOffers,
  peekAppCategories,
  peekBusinesses,
  peekOffers,
  type AppCategory,
} from '@/src/lib/data';
import { businessHref, giftHref, pushOnce } from '@/src/lib/navigation';
import { useBaskets } from '@/src/lib/baskets';
import { useAuth } from '@/src/lib/auth';
import type { MarketplaceBusiness, Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

/**
 * The marketplace: everything a customer can buy. The personal home is its own
 * tab, so this page carries only discovery — search, shelves and sponsored
 * placements — and never the wallet summary.
 */
export default function MarketplaceScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { activeBasket, baskets } = useBaskets();
  const { config, refresh: refreshConfig } = useAppConfig();
  const [offers, setOffers] = useState<Offer[]>(() => peekOffers());
  const [businesses, setBusinesses] = useState<MarketplaceBusiness[]>(() => peekBusinesses());
  const [manualBusinesses, setManualBusinesses] = useState<MarketplaceBusiness[]>([]);
  const [categories, setCategories] = useState<AppCategory[]>(() => peekAppCategories());
  const [loading, setLoading] = useState(offers.length === 0 && businesses.length === 0);
  const [error, setError] = useState(false);
  const [pickerOffer, setPickerOffer] = useState<Offer | null>(null);
  const [popularOffers, setPopularOffers] = useState<Offer[]>([]);
  const [newBusinesses, setNewBusinesses] = useState<MarketplaceBusiness[]>([]);
  const [interests, setInterests] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([listActiveOffers(), listMarketplaceBusinesses(), listAppCategories()])
      .then(([offerRows, businessRows, categoryRows]) => {
        if (!active) return;
        setOffers(offerRows);
        setBusinesses(businessRows);
        setCategories(categoryRows);
      })
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // Manually featured businesses are loaded by id, so an admin's picks work
  // even when a business would not rank in the automatic shelf.
  const manualIds = config.featured.businessIds.join(',');
  useEffect(() => {
    let active = true;
    const ids = manualIds ? manualIds.split(',') : [];
    const task =
      ids.length > 0 && config.featured.mode !== 'auto'
        ? listBusinessesByIds(ids)
        : Promise.resolve([] as MarketplaceBusiness[]);
    task
      .then((rows) => {
        if (active) setManualBusinesses(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [config.featured.mode, manualIds]);

  // Popularity comes from real activity, and new businesses from the
  // directory. Both shelves are optional: a failed request just hides them.
  useEffect(() => {
    let active = true;
    listPopularOffers(10)
      .then((rows) => active && setPopularOffers(rows))
      .catch(() => undefined);
    listNewBusinesses(6)
      .then((rows) => active && setNewBusinesses(rows))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Interests are chosen while onboarding; they are what makes the
  // "recommended" shelf personal instead of a second trending list.
  useEffect(() => {
    let active = true;
    if (!user) return undefined;
    listMyInterests()
      .then((slugs) => active && setInterests(slugs))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user]);

  // Admin merchandising changes are picked up whenever the tab is focused.
  useFocusEffect(
    useCallback(() => {
      void refreshConfig();
    }, [refreshConfig]),
  );

  const featuredBusinesses = useMemo(
    () => selectFeaturedBusinesses(businesses, manualBusinesses, config.featured),
    [businesses, manualBusinesses, config.featured],
  );
  const homeCategories = useMemo(
    () => categories.filter((row) => row.showOnHome).slice(0, config.categories.homeLimit),
    [categories, config.categories.homeLimit],
  );
  const homeCollections = useMemo(
    () => configuredCollections(config.collections, CURATED_COLLECTIONS),
    [config.collections],
  );
  const trending = useMemo(
    () => offersForCollection(offers, 'trending').slice(0, config.home.trendingLimit),
    [offers, config.home.trendingLimit],
  );
  // Personalised by the interests saved during onboarding. Without interests
  // the shelf is hidden rather than relabelled, so nothing pretends to know
  // the customer.
  const recommended = useMemo(() => {
    if (!user || interests.length === 0) return [];
    const wanted = new Set(interests);
    const matching = offers.filter(
      (offer) =>
        (offer.category && wanted.has(offer.category)) &&
        !trending.slice(0, 4).some((item) => item.id === offer.id) &&
        !popularOffers.slice(0, 4).some((item) => item.id === offer.id),
    );
    const pool = matching.length > 0 ? matching : offers;
    return pool.slice(0, config.home.recommendedLimit);
  }, [interests, offers, popularOffers, trending, user, config.home.recommendedLimit]);

  // The business a customer can save at, paired with its best prepaid offer.
  const saveAt = useMemo(() => {
    const byBusiness = new Map<string, { business: MarketplaceBusiness; offer: Offer }>();
    const ranked = [...offers]
      .filter((offer) => offerSavingPercent(offer) > 0)
      .sort((a, b) => offerSavingPercent(b) - offerSavingPercent(a));
    for (const offer of ranked) {
      const id = offerBusinessId(offer);
      if (!id || byBusiness.has(id)) continue;
      const business =
        businesses.find((row) => row.id === id) ??
        manualBusinesses.find((row) => row.id === id) ??
        null;
      if (!business) continue;
      byBusiness.set(id, { business, offer });
    }
    return [...byBusiness.values()].slice(0, 6);
  }, [businesses, manualBusinesses, offers]);

  // Prepaid offers ranked by real activity. Until popularity has been
  // recorded, the same shelf falls back to the catalogue, ranked by the
  // saving the customer actually gets.
  const popularPrepaid = useMemo(() => {
    const saves = (offer: Offer) => offerSavingPercent(offer) > 0;
    const ranked = popularOffers.filter(saves);
    const source = ranked.length > 0 ? ranked : offers.filter(saves);
    return [...source].sort((a, b) => offerSavingPercent(b) - offerSavingPercent(a)).slice(0, 8);
  }, [offers, popularOffers]);

  const basketOfferIds = useMemo(
    () =>
      new Set(
        baskets
          .filter((basket) => basket.status !== 'completed')
          .flatMap((basket) => basket.items.map((item) => item.offer_id)),
      ),
    [baskets],
  );

  function quickAdd(offer: Offer) {
    // Guests can browse and open gift details, but baskets need an account.
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    // The customer picks the gift box the card should join before paying.
    setPickerOffer(offer);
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
    // The card is carried into the new box so it is not lost.
    router.push({
      pathname: '/(customer)/basket/create',
      params: offer ? { preset: offer.id } : undefined,
    });
  }

  function reasonFor(offer: Offer, index: number): string {
    if (offer.category === 'coffee' || offer.category === 'desserts') {
      return t('discovery.reasonTreat');
    }
   
    if (offer.location) return t('discovery.reasonNearby', { area: offer.location });
    return t('discovery.reasonNew', { index: index + 1 });
  }

  // Every home section is a node so the admin can hide or reorder shelves
  // without a new build. Header, search and footer stay fixed.
  const sectionNodes: Partial<Record<HomeSectionKey, React.ReactNode>> = {
    heroCarousel: <SponsoredCarousel placementKey="homepage_hero_carousel" limit={8} />,
    saveAtBusinesses: (
      <>
        <SectionHeader
          title={t('discovery.saveAtTitle')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/businesses')}
        />
        <Text style={styles.shelfBody}>{t('discovery.saveAtBody')}</Text>
        <View style={styles.list}>
          {saveAt.map((row) => (
            <MerchantSavingsCard
              key={row.business.id}
              business={row.business}
              offer={row.offer}
              onPress={() => pushOnce(businessHref(row.business))}
            />
          ))}
        </View>
      </>
    ),
    popularPrepaid: (
      <>
        <SectionHeader
          title={t('discovery.popularPrepaid')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/collection/trending')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.hScrollOuter}
          contentContainerStyle={styles.hScroll}
        >
          {popularPrepaid.map((offer) => (
            <PrepaidOfferCard
              key={offer.id}
              offer={offer}
              onPress={() => router.push(giftHref(offer) as never)}
            />
          ))}
        </ScrollView>
      </>
    ),
    newBusinesses: newBusinesses.length > 0 ? (
      <>
        <SectionHeader
          title={t('discovery.newBusinesses')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/businesses')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.hScrollOuter}
          contentContainerStyle={styles.hScroll}
        >
          {newBusinesses.map((business, index) => (
            <FeaturedBusinessCard
              key={business.id}
              business={business}
              index={index}
              onPress={() => pushOnce(businessHref(business))}
            />
          ))}
        </ScrollView>
      </>
    ) : null,
    featuredBusinesses: (
      <>
        <SectionHeader
          title={t('discovery.featuredBusinesses')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/businesses')}
        />
        {loading ? (
          <ActivityIndicator color={colors.teal} style={styles.loader} />
        ) : error ? (
          <Card tone="pink" style={styles.errorCard}>
            <EmptyState
              title={t('states.error.title')}
              body={t('states.error.body')}
              icon="warning"
              tone="pink"
            />
            <Button label={t('common.retry')} onPress={() => router.replace('/(customer)/(tabs)')} />
          </Card>
        ) : featuredBusinesses.length === 0 ? (
          <EmptyState
            title={t('home.noOffers')}
            body={t('home.noOffersBody')}
            icon="warning"
            tone="lavender"
          />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.hScrollOuter}
            contentContainerStyle={styles.hScrollFeatured}
          >
            {featuredBusinesses.map((business, index) => (
              <FeaturedBusinessCard
                key={business.id}
                business={business}
                index={index}
                onPress={() => pushOnce(businessHref(business))}
              />
            ))}
          </ScrollView>
        )}
      </>
    ),
    categories: (
      <>
        <SectionHeader
          title={t('discovery.featuredCategories')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/categories')}
        />
        {homeCategories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.hScrollOuter}
            contentContainerStyle={styles.hScroll}
          >
            {homeCategories.map((category) => (
              <CategoryShortcut
                key={category.slug}
                label={categoryLabel(
                  category,
                  i18n.language,
                  category.titleKey ? t(category.titleKey) : '',
                )}
                icon={category.icon}
                tone={category.tone}
                onPress={() => router.push(`/(customer)/category/${category.slug}`)}
              />
            ))}
          </ScrollView>
        ) : null}
      </>
    ),
    collections: (
      <>
        <SectionHeader title={t('discovery.featuredCollections')} />
        {homeCollections.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.hScrollOuter}
            contentContainerStyle={styles.hScroll}
          >
            {homeCollections.map((collection) => (
              <CuratedCollectionCard
                key={collection.slug}
                label={t(collection.titleKey)}
                subtitle={t(collection.subtitleKey)}
                icon={collection.icon}
                tone={collection.tone}
                onPress={() => router.push(`/(customer)/collection/${collection.slug}`)}
              />
            ))}
          </ScrollView>
        ) : null}
      </>
    ),
    sponsoredGifts: (
      <SponsoredStrip placementKey="homepage_featured_gift_card" variant="gift_card" limit={4} />
    ),
    trending: (
      <>
        <SectionHeader
          title={t('discovery.trending')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/collection/trending')}
        />
        {loading ? (
          <ActivityIndicator color={colors.teal} style={styles.loader} />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.hScrollOuter}
            contentContainerStyle={styles.hScroll}
          >
            {trending.map((offer) => (
              <TrendingGiftCard
                key={offer.id}
                offer={offer}
                added={basketOfferIds.has(offer.id)}
                onPress={() => router.push(giftHref(offer) as never)}
                onAdd={() => quickAdd(offer)}
                addLabel={t('discovery.quickAdd')}
              />
            ))}
          </ScrollView>
        )}
      </>
    ),
    recommended: recommended.length > 0 ? (
      <>
        <SectionHeader
          title={t('discovery.recommended')}
          actionLabel={t('common.seeAll')}
          onAction={() => router.push('/(customer)/collection/popular')}
          splash
        />
        <View style={styles.list}>
          {recommended.map((offer, index) => (
            <RecommendationRow
              key={offer.id}
              offer={offer}
              reason={reasonFor(offer, index)}
              onPress={() => router.push(giftHref(offer) as never)}
            />
          ))}
        </View>
      </>
    ) : null,
  };

  const orderedSections = sectionsForPage(config, 'market').map((section) => (
    <React.Fragment key={section.key}>{sectionNodes[section.key] ?? null}</React.Fragment>
  ));

  return (
    <>
      <Screen tabbed>
        <PageHeader title={t('discovery.marketTitle')} subtitle={t('discovery.marketSubtitle')} splash />

        <SearchBar
          value=""
          onChangeText={() => undefined}
          onPress={() => router.push('/(customer)/search')}
          placeholder={t('discovery.searchPlaceholder')}
          accessibilityLabel={t('common.search')}
          style={styles.search}
        />

        {orderedSections}

        <Text style={styles.footnote}>{t('discovery.footnote', { language: i18n.language })}</Text>
      </Screen>

      <BasketPickerModal
        visible={pickerOffer !== null}
        itemTitle={pickerOffer ? offerTitle(pickerOffer, i18n.language) : undefined}
        baskets={baskets}
        selectedId={activeBasket?.id ?? null}
        onClose={() => setPickerOffer(null)}
        onSelect={contributeTo}
        onCreateNew={startNewBasket}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  search: { marginTop: spacing.xs },
  shelfBody: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    marginTop: -spacing.xs,
  },
  // The rows break out of the page gutter so cards can scroll to the screen
  // edges. The gutter is re-applied inside the content container so the first
  // and last card still line up with the page margin.
  hScrollOuter: { marginHorizontal: -spacing.gutter },
  hScroll: { gap: spacing.sm, paddingHorizontal: spacing.gutter },
  hScrollFeatured: {
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    justifyContent: 'flex-end',
  },
  loader: { marginVertical: spacing.lg },
  list: { gap: spacing.sm },
  errorCard: { gap: spacing.sm },
  footnote: {
    marginTop: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
  },
}));
