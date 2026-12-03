// supabase/functions/mcp/receipts.ts
// Signed delivery receipts for agentic commerce.
//
// Receipts prove what Tazella observed (payment link created/sent, payment
// confirmed, delivery state) without exposing raw provider payloads or card
// data. Signatures are HMAC-SHA256 over a canonical JSON payload.

import { sha256Hex } from '../_shared/clients.ts';

type ReceiptType =
  | 'payment_link_created'
  | 'payment_link_sent'
  | 'payment_confirmed'
  | 'delivery_confirmed';

export interface DeliveryReceipt {
  receipt_id: string;
  type: ReceiptType;
  issued_at: string;
  order_ref: string | null;
  order_id: string | null;
  payment_link_id?: string | null;
  status: string;
  amount_minor?: number | null;
  currency?: string | null;
  rail: string;
  payload: Record<string, unknown>;
  signature_alg: 'HMAC-SHA256';
  signature: string;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = stableValue((value as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function receiptSecret(): string {
  const explicit = Deno.env.get('TAZELLA_RECEIPT_SECRET')?.trim();
  if (explicit) return explicit;
  const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  // Fallback keeps receipts signed in environments without a dedicated secret.
  // Operators should set TAZELLA_RECEIPT_SECRET in production.
  return `tazella-receipt:${serviceRole}`;
}

export async function createDeliveryReceipt(input: {
  type: ReceiptType;
  orderRef?: string | null;
  orderId?: string | null;
  paymentLinkId?: string | null;
  status: string;
  amountMinor?: number | null;
  currency?: string | null;
  rail?: string;
  payload?: Record<string, unknown>;
}): Promise<DeliveryReceipt> {
  const issuedAt = new Date().toISOString();
  const base = {
    type: input.type,
    issued_at: issuedAt,
    order_ref: input.orderRef ?? null,
    order_id: input.orderId ?? null,
    payment_link_id: input.paymentLinkId ?? null,
    status: input.status,
    amount_minor: input.amountMinor ?? null,
    currency: input.currency ?? null,
    rail: input.rail ?? 'tazella_mcp_http',
    payload: input.payload ?? {},
  };
  const signature = await hmacHex(receiptSecret(), canonicalJson(base));
  const receiptId = (await sha256Hex(`${signature}:${issuedAt}:${base.type}`)).slice(0, 32);
  return {
    receipt_id: `rcpt_${receiptId}`,
    ...base,
    signature_alg: 'HMAC-SHA256',
    signature,
  };
}

export async function verifyDeliveryReceipt(receipt: DeliveryReceipt): Promise<boolean> {
  const base = {
    type: receipt.type,
    issued_at: receipt.issued_at,
    order_ref: receipt.order_ref,
    order_id: receipt.order_id,
    payment_link_id: receipt.payment_link_id ?? null,
    status: receipt.status,
    amount_minor: receipt.amount_minor ?? null,
    currency: receipt.currency ?? null,
    rail: receipt.rail,
    payload: receipt.payload ?? {},
  };
  const expected = await hmacHex(receiptSecret(), canonicalJson(base));
  return expected === receipt.signature;
}
