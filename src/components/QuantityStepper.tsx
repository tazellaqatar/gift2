// src/components/QuantityStepper.tsx
import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';

import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';

interface QuantityStepperProps {
  label: string;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease?: boolean;
  canIncrease?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The checkout's "- 1 +" control from the blueprint. */
export function QuantityStepper({
  label,
  onDecrease,
  onIncrease,
  canDecrease = true,
  canIncrease = true,
  style,
}: QuantityStepperProps) {
  return (
    <View style={[styles.wrap, style]}>
      <Pressable
        onPress={canDecrease ? onDecrease : undefined}
        accessibilityRole="button"
        accessibilityLabel="−"
        disabled={!canDecrease}
        hitSlop={6}
        style={({ pressed }) => [styles.button, !canDecrease && styles.disabled, pressed && styles.pressed]}
      >
        <Minus size={16} color={colors.ink} strokeWidth={2.6} />
      </Pressable>
      <Text style={styles.value}>{label}</Text>
      <Pressable
        onPress={canIncrease ? onIncrease : undefined}
        accessibilityRole="button"
        accessibilityLabel="+"
        disabled={!canIncrease}
        hitSlop={6}
        style={({ pressed }) => [styles.button, !canIncrease && styles.disabled, pressed && styles.pressed]}
      >
        <Plus size={16} color={colors.ink} strokeWidth={2.6} />
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
  },
  button: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tealTint,
  },
  value: {
    minWidth: 26,
    textAlign: 'center',
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
}));
