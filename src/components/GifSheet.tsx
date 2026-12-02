// src/components/GifSheet.tsx
// The "Choose a GIF" sheet: search and pick from GIPHY's free GIF library.
// Tapping one returns its URL to the card builder / basket book.
import React, { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { env } from '../lib/env';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';
import { Glyph } from './Glyph';
import { TextField } from './TextField';

interface GifSheetProps {
  visible: boolean;
  onClose: () => void;
  onPick: (uri: string) => void;
}

interface Choice {
  id: string;
  /** Small preview for the grid. */
  preview: string;
  /** Full-size GIF attached to the card. */
  url: string;
  label: string;
}

const GIPHY_BASE = 'https://api.giphy.com/v1/gifs';
const PAGE_SIZE = 24;

async function fetchGiphy(query: string, signal: AbortSignal): Promise<Choice[]> {
  const key = env.giphyApiKey;
  if (!key) return [];
  const trimmed = query.trim();
  const endpoint = trimmed ? `${GIPHY_BASE}/search` : `${GIPHY_BASE}/trending`;
  const params = new URLSearchParams({
    api_key: key,
    limit: String(PAGE_SIZE),
    rating: 'g',
    bundle: 'messaging_non_clips',
  });
  if (trimmed) {
    params.set('q', trimmed);
    params.set('lang', 'en');
  }
  const res = await fetch(`${endpoint}?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`GIPHY ${res.status}`);
  const json = (await res.json()) as {
    data?: {
      id?: string;
      title?: string;
      images?: {
        fixed_width?: { url?: string; webp?: string };
        original?: { url?: string };
        downsized_medium?: { url?: string };
      };
    }[];
  };
  return (json.data ?? [])
    .map((item) => {
      const preview = item.images?.fixed_width?.webp || item.images?.fixed_width?.url || '';
      const url =
        item.images?.downsized_medium?.url ||
        item.images?.original?.url ||
        item.images?.fixed_width?.url ||
        '';
      if (!item.id || !url) return null;
      return { id: item.id, preview: preview || url, url, label: item.title || 'GIF' } satisfies Choice;
    })
    .filter((item): item is Choice => item !== null);
}

export function GifSheet({ visible, onClose, onPick }: GifSheetProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const [choices, setChoices] = useState<Choice[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slide = useSharedValue(0);
  const requestId = useRef(0);

  useEffect(() => {
    if (!visible) {
      slide.value = 0;
      return;
    }
    slide.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [visible, slide]);

  useEffect(() => {
    if (!visible || !env.giphyApiKey) return;

    const id = ++requestId.current;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        setLoading(true);
        setError(null);
        fetchGiphy(query, controller.signal)
          .then((items) => {
            if (requestId.current !== id) return;
            setChoices(items);
          })
          .catch((err) => {
            if (requestId.current !== id || controller.signal.aborted) return;
            console.error('[gif-sheet] GIPHY request failed', err);
            setError(t('cardBack.gifSearchFailed'));
            setChoices([]);
          })
          .finally(() => {
            if (requestId.current === id) setLoading(false);
          });
      },
      query.trim() ? 350 : 0,
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [visible, query, t]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - slide.value) * height }],
  }));

  const columns = 3;
  // Sheet has 2px left+right borders; grid has gutter padding on both sides.
  const sheetInnerWidth = width - 4;
  const thumb = Math.floor((sheetInnerWidth - spacing.gutter * 2 - spacing.sm * (columns - 1)) / columns);
  const hasKey = Boolean(env.giphyApiKey);

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('cardBack.close')} />
      <Animated.View style={[styles.sheet, { maxHeight: height * 0.82 }, sheetStyle]}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Pressable onPress={onClose} accessibilityRole="button" style={styles.round}>
            <Glyph name="x" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.title}>{t('send.addGif')}</Text>
          <View style={styles.roundPlaceholder} />
        </View>
        <View style={styles.searchWrap}>
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder={t('cardBack.searchGifs')}
            editable={hasKey}
          />
        </View>

        {!hasKey ? (
          <View style={styles.center}>
            <Text style={styles.empty}>{t('cardBack.gifUnavailable')}</Text>
          </View>
        ) : loading && choices.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.text} />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.empty}>{error}</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
            {choices.map((choice) => (
              <Pressable
                key={choice.id}
                onPress={() => onPick(choice.url)}
                accessibilityRole="button"
                accessibilityLabel={choice.label}
                style={({ pressed }) => [styles.thumb, { width: thumb, height: thumb }, pressed && styles.pressed]}
              >
                <Image source={choice.preview} style={styles.image} contentFit="cover" cachePolicy="memory-disk" />
              </Pressable>
            ))}
            {!loading && choices.length === 0 ? (
              <Text style={styles.empty}>{t('cardBack.noGifs')}</Text>
            ) : null}
          </ScrollView>
        )}

        <View style={styles.footer}>
          <Text style={styles.attribution}>{t('cardBack.gifPoweredBy')}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderTopLeftRadius: radii.offer, borderTopRightRadius: radii.offer,
    borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2, borderColor: colors.border,
    backgroundColor: colors.surface, overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: radii.pill, backgroundColor: colors.borderSoft, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md },
  round: { width: 40, height: 40, borderRadius: radii.pill, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  roundPlaceholder: { width: 40, height: 40 },
  title: { fontFamily: fonts.extrabold, fontSize: fontSizes.lg, color: colors.text },
  searchWrap: { paddingHorizontal: spacing.gutter },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.gutter, paddingBottom: spacing.md },
  thumb: { borderRadius: radii.md, borderWidth: 2, borderColor: colors.border, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  image: { width: '100%', height: '100%' },
  center: { minHeight: 180, alignItems: 'center', justifyContent: 'center', padding: spacing.gutter },
  empty: { width: '100%', textAlign: 'center', paddingVertical: spacing.lg, fontFamily: fonts.regular, fontSize: fontSizes.sm, color: colors.textMuted },
  footer: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.md, paddingTop: spacing.xs, alignItems: 'center' },
  attribution: { fontFamily: fonts.semibold, fontSize: fontSizes.xs, color: colors.textMuted, letterSpacing: 0.4 },
  pressed: { opacity: 0.82 },
}));