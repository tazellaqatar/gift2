import { describe, expect, it, vi } from 'vitest';

import { defaultAppConfig, sectionsForPage, SECTION_PAGE } from './app-config';

// The config module talks to Supabase and the device cache. These tests only
// read the defaults and the page split, so both are replaced with stubs.
vi.mock('./supabase', () => ({ getSupabase: () => ({}) }));
vi.mock('./cache', () => ({
  cacheAge: () => null,
  cached: (_key: string, _ttl: number, load: () => Promise<unknown>) => load(),
  peekCache: () => undefined,
  primeCache: () => undefined,
}));

describe('sectionsForPage', () => {
  it('puts the personal shelves on home and the shop shelves on the market', () => {
    const config = defaultAppConfig();

    // The local defaults keep every shelf visible, including the group-gift
    // strip, which only renders when a group gift is actually open.
    expect(sectionsForPage(config, 'home').map((section) => section.key)).toEqual([
      'activeBasket',
      'heroCard',
      'giftingBand',
    ]);
    expect(sectionsForPage(config, 'market').map((section) => section.key)).toContain('trending');
    expect(sectionsForPage(config, 'market').map((section) => section.key)).not.toContain(
      'heroCard',
    );
  });

  it('never lists the same shelf on both pages', () => {
    const config = defaultAppConfig();
    const home = sectionsForPage(config, 'home').map((section) => section.key);
    const market = sectionsForPage(config, 'market').map((section) => section.key);

    expect(new Set([...home, ...market]).size).toBe(home.length + market.length);
    expect(new Set(config.home.sections.map((section) => SECTION_PAGE[section.key]))).toEqual(
      new Set(['home', 'market']),
    );
  });

  it('drops a hidden shelf and keeps the admin order', () => {
    const config = defaultAppConfig();
    const sections = config.home.sections.map((section) => {
      if (section.key === 'heroCard') return { ...section, order: 900 };
      if (section.key === 'activeBasket') return { ...section, visible: false };
      if (section.key === 'trending') return { ...section, visible: false };
      return section;
    });
    const next = { ...config, home: { ...config.home, sections } };

    expect(sectionsForPage(next, 'home').map((section) => section.key)).toEqual([
      'giftingBand',
      'heroCard',
    ]);
    expect(sectionsForPage(next, 'market').map((section) => section.key)).not.toContain('trending');
  });
});
