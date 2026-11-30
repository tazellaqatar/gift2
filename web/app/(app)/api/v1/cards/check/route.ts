import { cardReasonError } from '@/lib/integrations/errors';
import {
  IntegrationError,
  fromMinor,
  ok,
  optionalBodyString,
  readJsonBody,
  requireBodyString,
  rpcRow,
  runV1,
  throttleCardCode,
} from '@/lib/integrations/v1';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface CardStateRow {
  found: boolean;
  valid: boolean;
  reason: string | null;
  currency: string | null;
  masked_code: string | null;
  available_minor: number | null;
}

/**
 * POST /v1/cards/check — read-only balance inquiry.
 */
export async function POST(request: Request) {
  return runV1(
    request,
    async (context) => {
      const body = await readJsonBody(request);
      const code = requireBodyString(body, 'code');
      const currency = optionalBodyString(body, 'currency', 8);

      await throttleCardCode(context, code);

      const { data, error } = await context.admin.rpc('integration_card_state', {
        p_platform_id: context.platformId,
        p_mapping_id: context.mappingId,
        p_card_code: code,
        p_currency: currency,
      });
      if (error) throw error;

      const row = rpcRow<CardStateRow>(data);
      if (!row || !row.found) throw new IntegrationError('CARD_NOT_FOUND');
      if (!row.valid) throw cardReasonError(row.reason);

      return ok(context.requestId, {
        valid: true,
        available_balance: fromMinor(row.available_minor),
        currency: row.currency,
        merchant_locked: true,
        masked_code: row.masked_code,
      });
    },
    { allowPublishable: true },
  );
}
