import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface OpenRedeemModalOptions {
  apiKey: string;
  orderId: string;
  cartTotal: number;
  currency?: string;
  locale?: 'en' | 'ar';
  merchant?: string;
  baseUrl?: string;
}

export interface RedeemResult {
  applied: boolean;
  reservationId?: string;
  code?: string;
  appliedAmount?: number;
  currency?: string;
  remainingToPay?: number;
  expiresAt?: string;
  errorCode?: string;
  errorMessage?: string;
}

type BridgeEvent = {
  event?: string;
  data?: Record<string, unknown>;
};

let resolver: ((value: RedeemResult) => void) | null = null;

function settle(result: RedeemResult) {
  resolver?.(result);
  resolver = null;
}

export function openRedeemModal(options: OpenRedeemModalOptions): Promise<RedeemResult> {
  if (resolver) settle({ applied: false, errorCode: 'BUSY', errorMessage: 'Modal is already open.' });
  return new Promise<RedeemResult>((resolve) => {
    resolver = resolve;
    TazellaRedeemController.open(options);
  });
}

type ControllerState = {
  open: boolean;
  options: OpenRedeemModalOptions | null;
};

let controllerSetState: ((state: ControllerState) => void) | null = null;

const TazellaRedeemController = {
  open(options: OpenRedeemModalOptions) {
    controllerSetState?.({ open: true, options });
  },
  close(result: RedeemResult) {
    controllerSetState?.({ open: false, options: null });
    settle(result);
  },
};

export function TazellaRedeemHost({ style }: { style?: StyleProp<ViewStyle> }) {
  const [state, setState] = useState<ControllerState>({ open: false, options: null });
  const settled = useRef(false);

  controllerSetState = setState;

  const uri = useMemo(() => {
    const options = state.options;
    if (!options) return 'about:blank';
    const base = (options.baseUrl ?? 'https://giftcards-jade.vercel.app').replace(/\/$/, '');
    const query = new URLSearchParams({
      key: options.apiKey,
      order_id: options.orderId,
      cart_total: options.cartTotal.toFixed(2),
      currency: options.currency ?? 'QAR',
      locale: options.locale ?? 'en',
    });
    if (options.merchant) query.set('merchant', options.merchant);
    return `${base}/redeem?${query.toString()}`;
  }, [state.options]);

  const close = useCallback((result: RedeemResult) => {
    if (settled.current) return;
    settled.current = true;
    TazellaRedeemController.close(result);
  }, []);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let payload: BridgeEvent;
      try {
        payload = JSON.parse(event.nativeEvent.data) as BridgeEvent;
      } catch {
        return;
      }

      const data = payload.data ?? {};
      if (payload.event === 'GIFT_CARD_APPLIED') {
        close({
          applied: true,
          reservationId: String(data.reservationId ?? ''),
          code: typeof data.code === 'string' ? data.code : undefined,
          appliedAmount: typeof data.appliedAmount === 'number' ? data.appliedAmount : undefined,
          currency: typeof data.currency === 'string' ? data.currency : undefined,
          remainingToPay:
            typeof data.remainingToPay === 'number' ? data.remainingToPay : undefined,
          expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined,
        });
      } else if (payload.event === 'GIFT_CARD_FAILED') {
        close({
          applied: false,
          errorCode: typeof data.code === 'string' ? data.code : 'FAILED',
          errorMessage: typeof data.message === 'string' ? data.message : 'Gift card failed.',
        });
      } else if (payload.event === 'GIFT_CARD_CANCELLED') {
        close({ applied: false, errorCode: 'CANCELLED', errorMessage: 'Cancelled.' });
      }
    },
    [close],
  );

  if (!state.open || !state.options) return null;
  settled.current = false;

  return (
    <Modal
      visible
      animationType="slide"
      transparent
      onRequestClose={() => close({ applied: false, errorCode: 'CANCELLED', errorMessage: 'Cancelled.' })}
    >
      <SafeAreaView style={[styles.container, style]}>
        <WebView
          source={{ uri }}
          originWhitelist={['https://*', 'http://*']}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          style={styles.webview}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'rgba(15,23,42,0.25)' },
  webview: { flex: 1, backgroundColor: 'transparent' },
});

export default {
  openRedeemModal,
  TazellaRedeemHost,
};
