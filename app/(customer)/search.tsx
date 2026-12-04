import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { giftHref } from '@/src/lib/navigation';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/src/components/EmptyState';
import { FlowHeader } from '@/src/components/FlowHeader';
import { OfferCard } from '@/src/components/OfferCard';
import { Screen } from '@/src/components/Screen';
import { ShowMore, usePaged } from '@/src/components/ShowMore';
import { SearchBar } from '@/src/components/SearchBar';
import { Chip } from '@/src/components/Chip';
import { SponsoredStrip } from '@/src/components/SponsoredCarousel';
import { offerSavingPercent } from '@/src/lib/catalog';
import { searchOffers } from '@/src/lib/search';
import { listActiveOffers } from '@/src/lib/data';
import { useThemeRefresh } from '@/src/lib/theme';
import type { Offer } from '@/src/lib/types';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

type Filter = 'all' | 'bundles' | 'store_credit';
type Sort = 'relevance' | 'saving' | 'newest';

const SORTS: Sort[] = ['relevance', 'saving', 'newest'];

export default function SearchScreen() {
  useThemeRefresh();
  const { t, i18n } = useTranslation();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('relevance');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listActiveOffers()
      .then((data) => active && setOffers(data))
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const results = useMemo(() => {
    const searched = searchOffers(offers, query, i18n.language);
    const filtered =
      filter === 'bundles'
        ? searched.filter((o) => o.product_kind === 'bundle')
        : filter === 'store_credit'
          ? searched.filter((o) => o.product_kind === 'store_credit')
          : searched;
    if (sort === 'saving') {
      return [...filtered].sort(
        (a, b) => offerSavingPercent(b) - offerSavingPercent(a),
      );
    }
    if (sort === 'newest') {
      return [...filtered].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    return filtered;
  }, [offers, query, i18n.language, filter, sort]);
  const page = usePaged(results, 6);
  const { reset } = page;
  // A new query/filter is a new list, so start from the top again.
  useEffect(() => {
    reset();
  }, [query, filter, sort, reset]);

  return (
    <Screen>
      <FlowHeader title={t('common.search')} onBack={() => router.back()} splash />

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder={t('explore.searchPlaceholder')}
        accessibilityLabel={t('common.search')}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {(['all', 'bundles', 'store_credit'] as const).map((item) => (
          <Chip
            key={item}
            label={t(item === 'all' ? 'explore.filterAll' : item === 'bundles' ? 'explore.filterBundles' : 'explore.filterStoreCredit')}
            active={filter === item}
            onPress={() => setFilter(item)}
          />
        ))}
        <View style={styles.filterDivider} />
        {SORTS.filter((item) => item !== 'relevance').map((item) => (
          <Chip
            key={item}
            label={t(item === 'saving' ? 'explore.sortSaving' : 'explore.sortNewest')}
            active={sort === item}
            onPress={() => setSort(sort === item ? 'relevance' : item)}
          />
        ))}
      </ScrollView>

      {/* Sponsored search results */}
      <SponsoredStrip placementKey="search_sponsored_result" variant="gift_card" limit={3} />

      {loading ? (
        <ActivityIndicator color={colors.teal} style={styles.loader} />
      ) : results.length === 0 ? (
        <EmptyState
          title={t('explore.noResults')}
          body={t('explore.noResultsBody')}
          icon="search"
          tone="lavender"
        />
      ) : (
        <>
          <Text style={styles.count}>{t('explore.results', { count: results.length })}</Text>
          <View style={styles.list}>
            {page.visible.map((offer, index) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                index={index}
                onPress={() => router.push(giftHref(offer) as never)}
              />
            ))}
          </View>
          {page.hasMore ? <ShowMore expanded={page.expanded} onPress={page.toggle} /> : null}
        </>
      )}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  loader: { marginTop: spacing.xxl },
  filters: { gap: spacing.xs, paddingVertical: spacing.xs },
  filterDivider: {
    width: 1,
    alignSelf: 'stretch',
    marginVertical: 6,
    backgroundColor: colors.borderSoft,
  },
  count: { fontFamily: fonts.medium, fontSize: fontSizes.sm, color: colors.textMuted },
  list: { gap: spacing.sm },
}));
