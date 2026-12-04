import { useThemeRefresh } from '@/src/lib/theme';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { Chip } from '@/src/components/Chip';
import { FlowHeader } from '@/src/components/FlowHeader';
import { Screen } from '@/src/components/Screen';
import { TextField } from '@/src/components/TextField';
import { useGiftDraft } from '@/src/lib/gift-draft';
import { colors, fonts, fontSizes, spacing, themedStyles } from '@/src/theme';

const SUGGESTIONS = ['birthday', 'thankYou', 'congrats', 'justBecause'] as const;
const MESSAGE_LIMIT = 100;

export default function MessageScreen() {
  useThemeRefresh();
  const { t } = useTranslation();
  const { draft, update } = useGiftDraft();
  const [message, setMessage] = useState(draft.message);

  function choose(suggestion: string) {
    const next = suggestion.slice(0, MESSAGE_LIMIT);
    setMessage(next);
    update({ message: next });
  }

  function change(next: string) {
    setMessage(next);
    update({ message: next.slice(0, MESSAGE_LIMIT) });
  }

  function nextStep() {
    update({ message: message.trim() });
    router.push('/(customer)/send/cover');
  }

  return (
    <Screen>
      <FlowHeader
        title={t('send.messageTitle')}
        subtitle={t('send.messageSubtitle')}
        step={2}
        total={5}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)'))}
      />

      {/* The blueprint's recipient choice: a gift for someone else, or a card
          the buyer keeps in their own wallet. */}
      <View style={styles.tabs}>
        <Chip
          label={t('send.forSomeone')}
          active={!draft.buyForSelf}
          onPress={() => update({ buyForSelf: false })}
          style={styles.tab}
        />
        <Chip
          label={t('send.forMyself')}
          active={draft.buyForSelf}
          onPress={() => update({ buyForSelf: true })}
          style={styles.tab}
        />
      </View>

      <View style={styles.field}>
        <TextField
          label={t('send.messageTitle')}
          value={message}
          onChangeText={change}
          placeholder={t('send.messagePlaceholder')}
          multiline
          numberOfLines={5}
          style={styles.input}
        />
        <Text style={styles.counter}>
          {t('send.messageCounter', { count: message.length, max: MESSAGE_LIMIT })}
        </Text>
      </View>

      <Text style={styles.label}>{t('send.suggested')}</Text>
      <View style={styles.suggestions}>
        {SUGGESTIONS.map((key) => (
          <Pressable
            key={key}
            onPress={() => choose(t(`send.suggestions.${key}`))}
            accessibilityRole="button"
            style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
          >
            <Card style={styles.suggestionCard}>
              <Text style={styles.suggestionText}>{t(`send.suggestions.${key}`)}</Text>
            </Card>
          </Pressable>
        ))}
      </View>

      <Button label={t('common.continue')} onPress={nextStep} />
    </Screen>
  );
}

const styles = themedStyles(() => ({
  tabs: { flexDirection: 'row', gap: spacing.sm },
  tab: { flex: 1 },
  field: { gap: 4 },
  input: { minHeight: 120, textAlignVertical: 'top' },
  counter: {
    alignSelf: 'flex-end',
    fontFamily: fonts.medium,
    fontSize: fontSizes.xs,
    color: colors.textMuted,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  suggestions: { gap: spacing.sm },
  suggestion: { borderRadius: 20 },
  suggestionCard: { paddingVertical: spacing.sm + 2 },
  suggestionText: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.sm,
    color: colors.text,
    lineHeight: 19,
  },
  pressed: { opacity: 0.85 },
}));
