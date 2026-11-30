import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';

import { IntegrationError, mapRpcError } from './errors';

/**
 * Server-only plumbing for the simplified `/v1/cards/*` surface used by the
 * hosted redeem modal and the mobile SDKs.
 *
 * It is an adapter, not a second ledger: every call authenticates a merchant
 * credential and then defers to the existing integration_reserve /
 * integration_capture / integration_release RPCs.
 */

export type V1KeyKind = 'secret' | 'publishable';

export interface V1Context {
  admin: ReturnType<typeof createAdminClient>;
  requestId: string;
  credentialId: string;
  platformId: string;
  platformCode: string;
  platformName: string;
  environment: string;
  mappingId: string;
  keyKind: V1KeyKind;
  startedAt: number;
}

interface LookupRow {
  credential_id: string;
  platform_id: string;
  platform_code: string;
  platform_name: string;
  platform_status: string;
  credential_status: string;
  environment: string;
  mapping_id: string | null;
  key_kind: V1KeyKind;
}

const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_SECONDS = 60;
const CARD_LOOKUP_MAX = 10;
const CARD_LOOKUP_WINDOW_SECONDS = 60;
const RESERVATION_TTL_SECONDS = 600;

export function requestId(): string {
  return `req_${randomUUID().replace(/-/g, '')}`;
}

export function ok<T extends Record<string, unknown>>(
  id: string,
  data: T,
  status = 200,
): NextResponse {
  return NextResponse.json({ request_id: id, ...data }, { status });
}

export function fail(error: IntegrationError, id: string): NextResponse {
  return NextResponse.json(
    {
      request_id: id,
      error: {
        code: error.code,
        message: error.message,
        retryable: error.retryable,
      },
    },
    {
      status: error.status,
      headers: error.status === 429 ? { 'Retry-After': '60' } : undefined,
    },
  );
}

/** QAR-style decimal (150.00) to integer minor units (15000). */
export function toMinor(value: unknown, field: string): number {
  const numeric =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number(value.trim())
        : Number.NaN;

  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new IntegrationError('INVALID_REQUEST', {
      detail: `${field} must be a positive amount`,
    });
  }

  const minor = Math.round(numeric * 100);
  if (!Number.isSafeInteger(minor) || minor <= 0) {
    throw new IntegrationError('INVALID_REQUEST', { detail: `${field} is out of range` });
  }
  return minor;
}

export function fromMinor(minor: number | null): number {
  if (minor === null || !Number.isFinite(minor)) return 0;
  return Number((minor / 100).toFixed(2));
}

function bearerKey(headers: Headers): string | null {
  const direct = headers.get('x-api-key');
  if (direct?.trim()) return direct.trim();

  const authorization = headers.get('authorization');
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  return match?.[1]?.trim() ?? null;
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

async function lookupCredential(
  admin: ReturnType<typeof createAdminClient>,
  key: string,
): Promise<LookupRow> {
  const { data, error } = await admin.rpc('integration_v1_lookup', {
    p_key_hash: hash(key),
  });
  if (error) {
    throw new IntegrationError('INTERNAL_ERROR', { detail: error.message });
  }

  const rows = (Array.isArray(data) ? data : data ? [data] : []) as LookupRow[];
  const row = rows[0];
  if (!row || row.credential_status !== 'active') {
    throw new IntegrationError('UNAUTHORIZED', { detail: 'unknown or revoked credential' });
  }
  if (row.platform_status !== 'active') {
    throw new IntegrationError('PLATFORM_NOT_ACTIVE', {
      detail: `platform status ${row.platform_status}`,
    });
  }
  if (!row.mapping_id) {
    throw new IntegrationError('MAPPING_NOT_ACTIVE', {
      detail: 'credential is not bound to a merchant mapping',
    });
  }
  return row;
}

export async function authenticateV1(
  request: Request,
  options: { allowPublishable?: boolean } = {},
): Promise<V1Context> {
  const key = bearerKey(request.headers);
  if (!key) throw new IntegrationError('UNAUTHORIZED', { detail: 'missing api key' });

  const admin = createAdminClient();
  const row = await lookupCredential(admin, key);
  const mappingId = row.mapping_id;
  if (!mappingId) {
    throw new IntegrationError('MAPPING_NOT_ACTIVE', {
      detail: 'credential is not bound to a merchant mapping',
    });
  }

  if (!options.allowPublishable && row.key_kind !== 'secret') {
    throw new IntegrationError('FORBIDDEN_SCOPE', {
      detail: 'this operation requires a secret key',
    });
  }

  const { error: rateError } = await admin.rpc('integration_rate_limit', {
    p_key: `v1:${row.credential_id}:${row.key_kind}`,
    p_max: RATE_LIMIT_MAX,
    p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
  });
  if (rateError) {
    if (rateError.message.toLowerCase().includes('too_many_requests')) {
      throw new IntegrationError('RATE_LIMITED');
    }
    console.warn('v1 rate limit unavailable:', rateError.message);
  }

  return {
    admin,
    requestId: requestId(),
    credentialId: row.credential_id,
    platformId: row.platform_id,
    platformCode: row.platform_code,
    platformName: row.platform_name,
    environment: row.environment,
    mappingId,
    keyKind: row.key_kind,
    startedAt: Date.now(),
  };
}

/** Stops brute-force code guessing without storing the code itself. */
export async function throttleCardCode(context: V1Context, code: string): Promise<void> {
  const { error } = await context.admin.rpc('integration_rate_limit', {
    p_key: `v1:card:${hash(code.trim().toUpperCase())}`,
    p_max: CARD_LOOKUP_MAX,
    p_window_seconds: CARD_LOOKUP_WINDOW_SECONDS,
  });
  if (error) {
    if (error.message.toLowerCase().includes('too_many_requests')) {
      throw new IntegrationError('RATE_LIMITED');
    }
    console.warn('v1 card rate limit unavailable:', error.message);
  }
}

export function reservationTtl(): number {
  return RESERVATION_TTL_SECONDS;
}

/**
 * Runs a handler with the standard error envelope. A v1 request never returns
 * a raw Postgres error or a stack trace.
 */
export async function runV1(
  request: Request,
  handler: (context: V1Context) => Promise<NextResponse>,
  options: { allowPublishable?: boolean } = {},
): Promise<NextResponse> {
  const id = requestId();
  const startedAt = Date.now();
  let context: V1Context | null = null;
  let statusCode = 500;

  try {
    context = await authenticateV1(request, options);
    const response = await handler(context);
    statusCode = response.status;
    return response;
  } catch (error) {
    const mapped = mapRpcError(error);
    statusCode = mapped.status;
    if (mapped.detail && mapped.status >= 500) {
      console.error('v1 cards request failed:', mapped.detail);
    }
    return fail(mapped, context?.requestId ?? id);
  } finally {
    if (context) {
      try {
        await context.admin.from('integration_request_log').insert({
          platform_id: context.platformId,
          credential_id: context.credentialId,
          operation: `v1:${request.method.toLowerCase()}:${new URL(request.url).pathname}`,
          status_code: statusCode,
          latency_ms: Date.now() - startedAt,
        });
      } catch (error) {
        console.warn('v1 request log failed:', error);
      }
    }
  }
}

export function requireBodyString(
  body: Record<string, unknown>,
  key: string,
  maxLength = 200,
): string {
  const value = body[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new IntegrationError('INVALID_REQUEST', { detail: `${key} is required` });
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new IntegrationError('INVALID_REQUEST', { detail: `${key} is too long` });
  }
  return trimmed;
}

export function optionalBodyString(
  body: Record<string, unknown>,
  key: string,
  maxLength = 200,
): string | null {
  const value = body[key];
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new IntegrationError('INVALID_REQUEST', { detail: `${key} must be a string` });
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLength) {
    throw new IntegrationError('INVALID_REQUEST', { detail: `${key} is too long` });
  }
  return trimmed;
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (!raw.trim()) {
    throw new IntegrationError('INVALID_REQUEST', { detail: 'empty body' });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new IntegrationError('INVALID_REQUEST', { detail: 'invalid json' });
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new IntegrationError('INVALID_REQUEST', { detail: 'body must be an object' });
  }
  return parsed as Record<string, unknown>;
}

export function rpcRow<T>(data: unknown): T | null {
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as T[];
  return rows[0] ?? null;
}

export { IntegrationError, mapRpcError };
