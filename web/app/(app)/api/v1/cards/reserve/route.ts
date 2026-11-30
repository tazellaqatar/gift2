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
  reservation_id: string;
  reservation_reference: string;
  status: string;
  currency: string;
  amount_minor: number;
  available_minor: number;
  order_amount_minor: number;
  remaining_order_amount_minor: number;
  expires_at: string;
}

/**
 * POST /v1/cards/reserve — temporary hold (10 minutes) before payment.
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

      const { data, error } = await context.admin.rpc('integration_reserve', {
        p_platform_id: context.platformId,
        p_mapping_id: context.mappingId,
        p_card_code: code,
        p_external_order_id: orderId,
        p_external_branch_id: null,
        p_order_amount_minor: cartTotalMinor,
        p_requested_amount_minor: null,
        p_currency: currency,
        p_ttl_seconds: reservationTtl(),
        p_idempotency_key: `v1_reserve_${orderId}`,
      });
      if (error) throw error;

      const row = rpcRow<ReserveRow>(data);
      if (!row) throw new IntegrationError('RESERVATION_NOT_FOUND');

      return ok(
        context.requestId,
        {
          reservation_id: row.reservation_reference,
          applied_amount: fromMinor(row.amount_minor),
          remaining_card_balance: fromMinor(row.available_minor),
          order_total: fromMinor(row.order_amount_minor),
          remaining_to_pay: fromMinor(row.remaining_order_amount_minor),
          currency: row.currency,
          expires_at: row.expires_at,
        },
        201,
      );
    },
    { allowPublishable: true },
  );
}
