import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/src/components/Button';
import { Chip } from '@/src/components/Chip';
import { ProgressDots } from '@/src/components/ProgressDots';
import { Screen } from '@/src/components/Screen';
import { SplashText } from '@/src/components/SplashText';
import { categoryLabel, listAppCategories, saveMyInterests, type AppCategory } from '@/src/lib/data';
import { markOnboardingSeen } from '@/src/lib/onboarding';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

/**
 * The step that makes the home screen personal. Picking a few categories is
 * stored against the account and later decides which businesses lead the home
 * shelves, so “recommended” has a real signal instead of a guess.
 */
export default function PersonalizeSlide() {
  const { t, i18n } = useTranslation();
  const [categories, setCategories] = useState<AppCategory[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    listAppCategories()
      .then((rows) => {
        if (active) setCategories(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const picked = useMemo(() => new Set(selected), [selected]);

  function toggle(slug: string) {
    setSelected((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
  }

  async function persist(): Promise<void> {
    if (selected.length === 0) return;
    await saveMyInterests(selected);
  }

  async function next() {
    setSaving(true);
    await persist();
    setSaving(false);
    router.push('/(onboarding)/send');
  }

  async function skip() {
    await persist();
    await markOnboardingSeen();
    router.replace('/(customer)/(tabs)');
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.step}>3 / 4</Text>
        <Pressable onPress={skip} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.skip}>{t('onboarding.skip')}</Text>
        </Pressable>
      </View>

      <View style={styles.art}>
        <View style={styles.blob} />
        <Text style={styles.artIcon}>💸</Text>
      </View>

      <SplashText fontSize={fontSizes.xxl} style={styles.title}>
                {t('onboarding.personalize.pickTitle')}
      </SplashText>
      <Text style={styles.body}>{t('onboarding.personalize.pickBody')}</Text>

      <View style={styles.chips}>
        {categories.map((category) => (
          <Chip
            key={category.slug}
            label={categoryLabel(
              category,
              i18n.language,
              category.titleKey ? t(category.titleKey) : '',
            )}
            active={picked.has(category.slug)}
            onPress={() => toggle(category.slug)}
          />
        ))}
      </View>

      {selected.length === 0 ? (
        <Text style={styles.hint}>{t('onboarding.personalize.emptyHint')}</Text>
      ) : (
        <Text style={styles.hint}>
          {t('onboarding.personalize.saved')}
        </Text>
      )}

      <ProgressDots count={4} active={2} />

      <Button label={t('onboarding.next')} onPress={next} loading={saving} />
    </Screen>
  );
}

const styles = themedStyles(() => ({
  content: { gap: spacing.md, paddingTop: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.textMuted },
  skip: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.tealDark },
  art: { alignItems: 'center', justifyContent: 'center', height: 140 },
  blob: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: colors.tealTint,
    borderWidth: 2,
    borderColor: colors.border,
  },
  artIcon: { fontSize: 54 },
  title: { textAlign: 'center', color: colors.text },
  body: {
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    lineHeight: 20,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  hint: {
    fontFamily: fonts.medium,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
    textAlign: 'center',
  },
  dots: { marginVertical: spacing.sm },
}));
