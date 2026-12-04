import { useThemeRefresh } from '@/src/lib/theme';
import React from 'react';
import { View } from 'react-native';
import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { Compass, Gift, ShoppingBag, User, Wallet, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { colors, edges, fonts, fontSizes, radii, themedStyles } from '@/src/theme';

const TAB_ICONS = {
  explore: Compass,
  gift: Gift,
  market: ShoppingBag,
  wallet: Wallet,
  user: User,
} as const;

function renderTabIcon(icon: LucideIcon) {
  const Icon = icon;
  const render = (props: { focused: boolean; color: ColorValue; size: number }): React.ReactElement => (
    <View style={[styles.iconWrap, props.focused && styles.iconWrapActive]}>
      <Icon
        size={props.focused ? 21 : 20}
        color={props.color as string}
        strokeWidth={props.focused ? 2.6 : 2.2}
      />
    </View>
  );
  return render;
}

/**
 * The marketplace is the middle tab, so it is drawn as a raised button that
 * breaks out of the bar: the one destination the thumb lands on without
 * aiming, with the other four arranged around it.
 */
function renderMarketIcon(icon: LucideIcon) {
  const Icon = icon;
  const render = ({ focused }: { focused: boolean; color: ColorValue; size: number }): React.ReactElement => (
    <View style={[styles.marketButton, focused && styles.marketButtonActive]}>
      <Icon size={26} color={colors.ink} strokeWidth={2.4} />
    </View>
  );
  return render;
}

export default function CustomerTabsLayout() {
  useThemeRefresh();
  const { t } = useTranslation();

  const exploreIcon = renderTabIcon(TAB_ICONS.explore);
  const giftIcon = renderTabIcon(TAB_ICONS.gift);
  const marketIcon = renderMarketIcon(TAB_ICONS.market);
  const walletIcon = renderTabIcon(TAB_ICONS.wallet);
  const userIcon = renderTabIcon(TAB_ICONS.user);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: styles.tabBar,
        tabBarItemStyle: styles.tabItem,
        tabBarLabelStyle: styles.tabLabel,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          tabBarIcon: exploreIcon,
        }}
      />
      <Tabs.Screen
        name="baskets"
        options={{
          title: t('basket.tab'),
          tabBarIcon: giftIcon,
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: t('nav.shop'),
          tabBarIcon: marketIcon,
          tabBarLabelStyle: styles.marketLabel,
        }}
      />
      <Tabs.Screen
        name="gifts"
        options={{
          title: t('nav.gifts'),
          tabBarIcon: walletIcon,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile'),
          tabBarIcon: userIcon,
        }}
      />

      {/* Legacy routes kept for deep links but hidden from the tab bar. */}
    </Tabs>
  );
}

const styles = themedStyles(() => ({
  // The website's toolbar idiom: a white pill with a 2px ink outline and a
  // hard ink bottom edge, not a coloured bar with a soft drop shadow.
  tabBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    height: 70,
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderBottomWidth: 3,
    borderBottomColor: colors.borderSoft,
    borderRadius: radii.pill,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  tabItem: {
    backgroundColor: 'transparent',
    marginHorizontal: 2,
  },
  tabLabel: {
    fontFamily: fonts.extrabold,
    // Five tabs share the bar, so the labels are a point smaller than before.
    fontSize: fontSizes.xs - 2,
  },
  marketLabel: {
    fontFamily: fonts.extrabold,
    fontSize: fontSizes.xs - 2,
  },
  iconWrap: {
    width: 46,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Active tab is a mint sticker with its own ink outline and hard edge.
  iconWrapActive: {
    backgroundColor: colors.teal,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderBottomWidth: 2,
    borderBottomColor: edges.teal,
  },
  // The raised marketplace button: bigger than a tab icon and lifted out of
  // the bar, in the same sticker language (outline plus hard bottom edge).
  marketButton: {
    width: 58,
    height: 58,
    marginTop: -30,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderBottomWidth: 3,
    borderBottomColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marketButtonActive: {
    backgroundColor: colors.teal,
    borderBottomColor: edges.teal,
  },
}));
