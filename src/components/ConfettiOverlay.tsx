import React, { useEffect, useMemo } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';

import { colors } from '../theme';

type Piece = {
  key: string;
  x: number;
  startY: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  rotate: number;
  color: string;
  shape: 'rect' | 'circle';
};

const PALETTE = [
  colors.teal,
  colors.gold,
  colors.pink,
  colors.lavender,
  colors.tealDark,
  '#F4D6A0',
  '#F7B7C8',
  '#BFE3D5',
];

function makePieces(width: number, height: number, count: number): Piece[] {
  return Array.from({ length: count }, (_, i) => ({
    key: `c-${i}`,
    x: Math.random() * width,
    startY: -40 - Math.random() * 80,
    size: 6 + Math.random() * 8,
    delay: Math.random() * 900,
    duration: 2600 + Math.random() * 1800,
    drift: (Math.random() - 0.5) * 90,
    rotate: 180 + Math.random() * 540,
    color: PALETTE[i % PALETTE.length],
    shape: i % 3 === 0 ? 'circle' : 'rect',
  }));
}

export function ConfettiOverlay({ run = true }: { run?: boolean }) {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => makePieces(width, height, 42), [width, height]);
  const anims = useMemo(() => pieces.map(() => new Animated.Value(0)), [pieces]);

  useEffect(() => {
    if (!run) return;
    const animations = anims.map((value, i) =>
      Animated.timing(value, {
        toValue: 1,
        duration: pieces[i].duration,
        delay: pieces[i].delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    Animated.parallel(animations).start();
  }, [anims, pieces, run]);

  if (!run) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => {
        const progress = anims[i];
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [p.startY, height + 40],
        });
        const translateX = progress.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, p.drift, p.drift * 0.6],
        });
        const rotate = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${p.rotate}deg`],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.1, 0.85, 1],
          outputRange: [0, 1, 1, 0],
        });
        return (
          <Animated.View
            key={p.key}
            style={{
              position: 'absolute',
              left: p.x,
              top: 0,
              width: p.size,
              height: p.shape === 'circle' ? p.size : p.size * 1.4,
              borderRadius: p.shape === 'circle' ? p.size / 2 : 2,
              backgroundColor: p.color,
              opacity,
              transform: [{ translateY }, { translateX }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
}
