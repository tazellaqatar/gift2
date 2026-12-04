// src/components/CategoryCircle.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { glyphIcon } from '../lib/glyphs';
import type { AccentTone } from '../lib/types';
import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';

const TONES: Record<AccentTone, string> = {
  get teal() { return colors.teal; },
  get pink() { return colors.pink; },
  get lavender() { return colors.lavender; },
  get gold() { return colors.gold; },
  get sky() { return colors.sky; },
};

interface CategoryCircleProps {
  label: string;
  /** Semantic glyph key from `src/lib/glyphs.ts`. */
  icon?: string;
  tone?: AccentTone;
  onPress: () => void;
}

/**
 * The circular category chip: the category glyph on its accent circle with a
 * 2px ink outline, and the label underneath. Every category is drawn this way
 * so the row stays uniform.
 */
export function CategoryCircle({ label, icon, tone = 'teal', onPress }: CategoryCircleProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.wrap, pressed && styles.pressed]}
    >
      <View style={[styles.circle, { backgroundColor: TONES[tone] ?? TONES.teal }]}>
        {/* createElement, not a JSX alias: the table holds stable components. */}
        {React.createElement(glyphIcon(icon), { size: 26, color: colors.ink, strokeWidth: 2 })}
      </View>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  wrap: { alignItems: 'center', width: 78, gap: spacing.xs },
  circle: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    color: colors.text,
    textAlign: 'center',
  },
  pressed: { opacity: 0.88, transform: [{ translateY: 2 }] },
}));
