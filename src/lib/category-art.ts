// src/lib/category-art.ts
// Bundled category photography for the blueprint screens. A business or an
// offer shows its own upload first; these photographs are only the fallback so
// a card is never an empty coloured rectangle.
import type { MarketplaceBusiness, Offer } from './types';

const PHOTOS: Record<string, number> = {
  coffee: require('../../assets/categories/coffee.jpg'),
  dining: require('../../assets/categories/dining.jpg'),
  desserts: require('../../assets/categories/dining.jpg'),
  fitness: require('../../assets/categories/fitness.jpg'),
  beauty: require('../../assets/categories/beauty.jpg'),
  wellness: require('../../assets/categories/wellness.jpg'),
  shopping: require('../../assets/categories/beauty.jpg'),
};

/** The bundled photograph for a category, or null when there is not one. */
export function categoryPhoto(category?: string | null): number | null {
  if (!category) return null;
  return PHOTOS[category] ?? null;
}

/** An offer's own image, else its category's photograph. */
export function offerPhoto(offer: Offer): string | number | null {
  if (offer.image_url) return offer.image_url;
  return categoryPhoto(offer.category);
}

/**
 * The photograph at the top of a business page: the business banner, else the
 * image of its best offer, else the category photograph of its offers.
 */
export function businessPhoto(
  business: MarketplaceBusiness,
  offers: Offer[],
): string | number | null {
  if (business.banner_url) return business.banner_url;
  for (const offer of offers) {
    if (offer.image_url) return offer.image_url;
  }
  const category = offers.find((offer) => offer.category)?.category;
  return categoryPhoto(category);
}
