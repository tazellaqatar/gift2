import { createHash } from 'node:crypto';

import {
  IntegrationError,
  ok,
  optionalBodyString,
  readJsonBody,
  requireBodyString,
  rpcRow,
  runV1,
} from '@/lib/integrations/v1';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface ReleaseRow {
  reservation_reference: string;
  status: string;
  released_at: string | null;
  release_reason: string | null;
}

function idempotencyKey(request: Request, fallback: string): string {
  const supplied =
    request.headers.get('idempotency-key') ?? request.headers.get('x-idempotency-key');
  if (supplied?.trim()) return supplied.trim().slice(0, 200);
  return `v1_${createHash('sha256').update(fallback).digest('hex').slice(0, 40)}`;
}

/**
 * POST /v1/cards/release — cancel a hold when the card is removed or payment
 * fails. Safe to call with either key kind: it can only cancel a hold.
 */
export async function POST(request: Request) {
  return runV1(
    request,
    async (context) => {
      const body = await readJsonBody(request);
      const reservationId = requireBodyString(body, 'reservation_id');
      const reason = optionalBodyString(body, 'reason') ?? 'merchant_cancelled';

      const { data, error } = await context.admin.rpc('integration_release', {
        p_platform_id: context.platformId,
        p_reservation_reference: reservationId,
        p_reason: reason,
        p_idempotency_key: idempotencyKey(request, `release:${reservationId}`),
        p_mapping_id: context.mappingId,
      });
      if (error) throw error;

      const row = rpcRow<ReleaseRow>(data);
      if (!row) throw new IntegrationError('RESERVATION_NOT_FOUND');

      return ok(context.requestId, {
        status: 'CANCELLED',
        reservation_id: row.reservation_reference,
        released_at: row.released_at,
      });
    },
    { allowPublishable: true },
  );
}
