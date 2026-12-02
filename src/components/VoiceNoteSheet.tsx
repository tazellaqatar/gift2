// src/components/VoiceNoteSheet.tsx
// Records a voice note for the card/basket book. Styled as a bottom sheet to
// match the rest of the app.
import React, { useEffect } from 'react';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { colors, fonts, fontSizes, radii, spacing, themedStyles } from '../theme';
import { Glyph } from './Glyph';
import { VoiceWaveform } from './VoiceWaveform';

interface VoiceNoteSheetProps {
  visible: boolean;
  onClose: () => void;
  onSave: (uri: string, durationMs: number) => void;
}

function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function VoiceNoteSheet({ visible, onClose, onSave }: VoiceNoteSheetProps) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: 'document' });
  // Poll fast enough that the timer and the wave visibly move while speaking.
  const state = useAudioRecorderState(recorder, 100);
  const entering = useSharedValue(0);

  useEffect(() => {
    entering.value = visible
      ? withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) })
      : 0;
    if (visible) {
      (async () => {
        const permission = await AudioModule.requestRecordingPermissionsAsync();
        if (!permission.granted) return;
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
        try {
          await recorder.prepareToRecordAsync();
          recorder.record();
        } catch (error) {
          console.error('[voice-sheet] record failed', error);
        }
      })();
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  async function stop() {
    try {
      await recorder.stop();
    } catch {
      // Already stopped.
    }
  }

  async function start() {
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (error) {
      console.error('[voice-sheet] record failed', error);
    }
  }

  function discard() {
    stop().catch(() => undefined);
    onClose();
  }

  function save() {
    stop().catch(() => undefined);
    if (recorder.uri) onSave(recorder.uri, Math.round(state.durationMillis ?? 0));
    else onClose();
  }

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - entering.value) * 60 }],
    opacity: entering.value,
  }));

  if (!visible) return null;

  const durationMs = state.durationMillis ?? 0;
  const seconds = Math.max(1, durationMs / 1000);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={styles.scrim} onPress={discard} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      <Animated.View style={[styles.sheet, { maxHeight: height * 0.72 }, sheetStyle]}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Pressable onPress={discard} accessibilityRole="button" style={styles.round} hitSlop={6}>
            <Glyph name="x" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.title}>{t('send.addVoiceNote')}</Text>
          <View style={styles.roundPlaceholder} />
        </View>

        <View style={styles.body}>
          <View style={styles.waveCard}>
            <View style={styles.waveTop}>
              <View style={[styles.liveDot, state.isRecording && styles.liveDotActive]} />
              <Text style={styles.liveLabel}>
                {state.isRecording ? t('send.recording') : t('send.voiceNote')}
              </Text>
            </View>
            <VoiceWaveform
              durationSeconds={seconds}
              liveLevel={state.isRecording ? 0.35 : 0}
              width={Math.min(260, width - spacing.gutter * 2 - spacing.lg * 2 - 8)}
              height={52}
              barColor={colors.ink}
            />
            <Text style={styles.timer}>{clock(durationMs)}</Text>
          </View>

          <View style={styles.controls}>
            <Pressable
              onPress={discard}
              accessibilityRole="button"
              accessibilityLabel={t('send.removeMedia')}
              style={({ pressed }) => [styles.sideBtn, pressed && styles.pressed]}
            >
              <Glyph name="trash" size={20} color={colors.text} />
            </Pressable>

            <Pressable
              onPress={() => (state.isRecording ? stop() : void start())}
              accessibilityRole="button"
              accessibilityLabel={state.isRecording ? t('send.stopRecording') : t('send.addVoiceNote')}
              style={({ pressed }) => [styles.recordBtn, pressed && styles.pressed]}
            >
              {state.isRecording ? (
                <View style={styles.stopSquare} />
              ) : (
                <Glyph name="mic" size={26} color={colors.textOnInk} />
              )}
            </Pressable>

            <Pressable
              onPress={save}
              accessibilityRole="button"
              accessibilityLabel={t('common.done')}
              style={({ pressed }) => [styles.sideBtn, styles.saveBtn, pressed && styles.pressed]}
            >
              <Glyph name="check" size={20} color={colors.textOnInk} />
            </Pressable>
          </View>

          <Text style={styles.hint}>
            {state.isRecording ? t('send.stopRecording') : t('common.done')}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radii.offer,
    borderTopRightRadius: radii.offer,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  grabber: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.borderSoft,
    marginTop: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  round: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundPlaceholder: { width: 40, height: 40 },
  title: { fontFamily: fonts.extrabold, fontSize: fontSizes.lg, color: colors.text },
  body: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    alignItems: 'center',
  },
  waveCard: {
    width: '100%',
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  waveTop: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.borderSoft },
  liveDotActive: { backgroundColor: colors.danger },
  liveLabel: { fontFamily: fonts.semibold, fontSize: fontSizes.sm, color: colors.textMuted },
  timer: { fontFamily: fonts.extrabold, fontSize: fontSizes.xl, color: colors.text, letterSpacing: 0.5 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  sideBtn: {
    width: 52,
    height: 52,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: { backgroundColor: colors.tealDark, borderColor: colors.border },
  recordBtn: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopSquare: { width: 24, height: 24, borderRadius: 6, backgroundColor: colors.textOnInk },
  hint: { fontFamily: fonts.regular, fontSize: fontSizes.xs, color: colors.textMuted },
  pressed: { opacity: 0.85 },
}));