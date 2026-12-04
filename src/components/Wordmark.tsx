// src/components/Wordmark.tsx
import React from 'react';
import { useTranslation } from 'react-i18next';

import { fontSizes } from '../theme';
import { SplashText } from './SplashText';

/**
 * The Tazella wordmark, in the same highlighter lettering as the rest of the
 * app's display type, so the first thing on Home reads as the brand.
 */
export function Wordmark() {
  const { t } = useTranslation();
  return <SplashText fontSize={fontSizes.display - 4}>{t('common.appName')}</SplashText>;
}
