import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BasketPickerModal } from '@/src/components/BasketPickerModal';
import { useAuth } from '@/src/lib/auth';
import { useBaskets } from '@/src/lib/baskets';
import { offerStartingPriceMinor, offerTitle } from '@/src/lib/catalog';
import type { Offer } from '@/src/lib/types';

/**
 * Shared state + handlers for the "+" quick-add control. Every shop surface
 * that renders a ProductTile uses this so the picker (wallet primary, gift
 * baskets below) behaves identically everywhere.
 */
export function useQuickAdd() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const { activeBasket, baskets } = useBaskets();
  const [pickerOffer, setPickerOffer] = useState<Offer | null>(null);

  function quickAdd(offer: Offer) {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    setPickerOffer(offer);
  }

  function addToWallet(offer: Offer) {
    setPickerOffer(null);
    router.push({
      pathname: '/(customer)/gift/[id]/design',
      params: { id: offer.id, intent: 'self' },
    });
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
    router.push({
      pathname: '/(customer)/basket/create',
      params: offer ? { preset: offer.id } : undefined,
    });
  }

  function closePicker() {
    setPickerOffer(null);
  }

  const modal = (
    <BasketPickerModal
      visible={pickerOffer !== null}
      itemTitle={
        pickerOffer ? offerTitle(pickerOffer, i18n.language) : undefined
      }
      baskets={baskets}
      selectedId={activeBasket?.id ?? null}
      onClose={closePicker}
      onSelect={contributeTo}
      onCreateNew={startNewBasket}
      onAddToWallet={() => pickerOffer && addToWallet(pickerOffer)}
    />
  );

  return { pickerOffer, quickAdd, closePicker, modal };
}
