import { createHash } from 'node:crypto';

import { cardReasonError } from '@/lib/integrations/errors';
import {
  IntegrationError,
  fromMinor,
  ok,
  optionalBodyString,
  readJsonBody,
  requireBodyString,
  reservationTtl,
  rpcRow,
  runV1,
  throttleCardCode,
  toMinor,
} from '@/lib/integrations/v1';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface CardStateRow {
  found: boolean;
  valid: boolean;
  reason: string | null;
  currency: string | null;
}

interface ReserveRow {
  reservation_reference: string;
  status: string;
  amount_minor: number;
  currency: string;
}

interface CaptureRow {
  status: string;
  redemption_id: string | null;
  redemption_reference: string | null;
  amount_minor: number;
  currency: string;
  new_balance_minor: number | null;
  captured_at: string | null;
}

function stableKey(scope: string): string {
  return `v1_${createHash('sha256').update(scope).digest('hex').slice(0, 40)}`;
}

/**
 * POST /v1/cards/redeem — single-step mode for merchants without a backend
 * webhook. Requires the secret key. Reserve and capture happen in sequence;
 * if capture fails the hold is released.
 */
export async function POST(request: Request) {
  return runV1(
    request,
    async (context) => {
      const body = await readJsonBody(request);
      const code = requireBodyString(body, 'code');
      const orderId = requireBodyString(body, 'order_id');
      const cartTotalMinor = toMinor(body.cart_total, 'cart_total');
      let currency = optionalBodyString(body, 'currency', 8);

      await throttleCardCode(context, code);

      if (!currency) {
        const { data, error } = await context.admin.rpc('integration_card_state', {
          p_platform_id: context.platformId,
          p_mapping_id: context.mappingId,
          p_card_code: code,
          p_currency: null,
        });
        if (error) throw error;
        const state = rpcRow<CardStateRow>(data);
        if (!state || !state.found) throw new IntegrationError('CARD_NOT_FOUND');
        if (!state.valid) throw cardReasonError(state.reason);
        currency = state.currency;
      }

      if (!currency) throw new IntegrationError('INVALID_REQUEST', { detail: 'currency is required' });

      const { data: reserveData, error: reserveError } = await context.admin.rpc(
        'integration_reserve',
        {
          p_platform_id: context.platformId,
          p_mapping_id: context.mappingId,
          p_card_code: code,
          p_external_order_id: orderId,
          p_external_branch_id: null,
          p_order_amount_minor: cartTotalMinor,
          p_requested_amount_minor: null,
          p_currency: currency,
          p_ttl_seconds: reservationTtl(),
          p_idempotency_key: stableKey(`redeem-reserve:${orderId}:${code}`),
        },
      );
      if (reserveError) throw reserveError;

      const reservation = rpcRow<ReserveRow>(reserveData);
      if (!reservation) throw new IntegrationError('RESERVATION_NOT_FOUND');

      const { data: captureData, error: captureError } = await context.admin.rpc(
        'integration_capture',
        {
          p_platform_id: context.platformId,
          p_reservation_reference: reservation.reservation_reference,
          p_external_payment_reference: orderId,
          p_confirmed_order_amount_minor: cartTotalMinor,
          p_currency: currency,
          p_idempotency_key: stableKey(`redeem-capture:${orderId}:${code}`),
          p_mapping_id: context.mappingId,
        },
      );

      if (captureError) {
        // Never leave a hold behind when the single-step mode fails.
        await context.admin.rpc('integration_release', {
          p_platform_id: context.platformId,
          p_reservation_reference: reservation.reservation_reference,
          p_reason: 'redeem_failed',
          p_idempotency_key: stableKey(`redeem-release:${orderId}:${code}`),
          p_mapping_id: context.mappingId,
        });
        throw captureError;
      }

      const row = rpcRow<CaptureRow>(captureData);
      if (!row) throw new IntegrationError('RESERVATION_NOT_FOUND');
      if (row.status === 'reconciliation') throw new IntegrationError('RECONCILIATION_REQUIRED');
      if (row.status !== 'captured') throw new IntegrationError('RESERVATION_NOT_CAPTURABLE');

      return ok(context.requestId, {
        status: 'CONFIRMED',
        reservation_id: reservation.reservation_reference,
        deducted_amount: fromMinor(row.amount_minor),
        currency: row.currency,
        remaining_card_balance: fromMinor(row.new_balance_minor),
        transaction_id: row.redemption_reference ?? row.redemption_id,
        confirmed_at: row.captured_at,
      });
    },
    { allowPublishable: false },
  );
}
