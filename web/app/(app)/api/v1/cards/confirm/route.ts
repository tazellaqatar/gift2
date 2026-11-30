import { createHash } from 'node:crypto';

import {
  IntegrationError,
  fromMinor,
  ok,
  optionalBodyString,
  readJsonBody,
  requireBodyString,
  rpcRow,
  runV1,
} from '@/lib/integrations/v1';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface StatusRow {
  reservation_reference: string;
  status: string;
  currency: string;
}

interface CaptureRow {
  reservation_reference: string;
  status: string;
  redemption_id: string | null;
  redemption_reference: string | null;
  amount_minor: number;
  currency: string;
  new_balance_minor: number | null;
  captured_at: string | null;
}

function idempotencyKey(request: Request, fallback: string): string {
  const supplied =
    request.headers.get('idempotency-key') ?? request.headers.get('x-idempotency-key');
  if (supplied?.trim()) return supplied.trim().slice(0, 200);
  return `v1_${createHash('sha256').update(fallback).digest('hex').slice(0, 40)}`;
}

/**
 * POST /v1/cards/confirm — server-to-server final deduction.
 * Requires the secret key; a publishable key can never move money.
 */
export async function POST(request: Request) {
  return runV1(
    request,
    async (context) => {
      const body = await readJsonBody(request);
      const reservationId = requireBodyString(body, 'reservation_id');
      const orderId = optionalBodyString(body, 'order_id');

      const { data: statusData, error: statusError } = await context.admin.rpc(
        'integration_status',
        {
          p_platform_id: context.platformId,
          p_reservation_reference: reservationId,
        },
      );
      if (statusError) throw statusError;
      const status = rpcRow<StatusRow>(statusData);
      if (!status) throw new IntegrationError('RESERVATION_NOT_FOUND');

      const { data, error } = await context.admin.rpc('integration_capture', {
        p_platform_id: context.platformId,
        p_reservation_reference: reservationId,
        p_external_payment_reference: orderId,
        p_confirmed_order_amount_minor: null,
        p_currency: status.currency,
        p_idempotency_key: idempotencyKey(request, `confirm:${reservationId}:${orderId ?? ''}`),
        p_mapping_id: context.mappingId,
      });
      if (error) throw error;

      const row = rpcRow<CaptureRow>(data);
      if (!row) throw new IntegrationError('RESERVATION_NOT_FOUND');
      if (row.status === 'reconciliation') throw new IntegrationError('RECONCILIATION_REQUIRED');
      if (row.status !== 'captured') throw new IntegrationError('RESERVATION_NOT_CAPTURABLE');

      return ok(context.requestId, {
        status: 'CONFIRMED',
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
