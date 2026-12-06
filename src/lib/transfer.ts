// src/lib/transfer.ts
// Sending a whole card from the wallet to somebody else.
//
// The database decides whether the recipient already has an account. When they
// do the card is claimed for them in place; otherwise the RPC mints a fresh
// claim token and returns it once, because only its hash is stored.
import { hasSupabaseConfig, getSupabase } from './supabase';
import { isUsablePhone } from './whatsapp';

export interface TransferInput {
  voucherId: string;
  name: string;
  email: string;
  phone: string;
  message?: string;
}

export interface TransferResult {
  voucherId: string;
  /** `in_app` means the recipient had an account and the card is already theirs. */
  delivery: 'in_app' | 'link';
  /** Raw claim token, only for a link transfer. */
  claimToken: string | null;
  recipientUserId: string | null;
  recipientName: string;
}

export type TransferField = 'name' | 'email' | 'phone';
export type TransferFieldError =
  | 'nameRequired'
  | 'contactRequired'
  | 'emailInvalid'
  | 'phoneInvalid';

export type TransferErrorCode =
  | 'self'
  | 'notAllowed'
  | 'waiting'
  | 'expired'
  | 'noBalance'
  | 'contactRequired'
  | 'notFound'
  | 'unavailable'
  | 'unknown';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Local checks before the RPC runs. The database repeats the important ones;
 * these exist so the form can point at the field that needs attention.
 */
export function validateTransferRecipient(
  input: Pick<TransferInput, 'name' | 'email' | 'phone'>,
): Partial<Record<TransferField, TransferFieldError>> {
  const errors: Partial<Record<TransferField, TransferFieldError>> = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const phone = input.phone.trim();

  if (!name) errors.name = 'nameRequired';

  // The backend can only deliver directly or build a claim link when it has
  // somewhere to look the recipient up / something to share.
  if (!email && !phone) {
    errors.email = 'contactRequired';
  } else {
    if (email && !EMAIL_RE.test(email)) errors.email = 'emailInvalid';
    if (phone && !isUsablePhone(phone)) errors.phone = 'phoneInvalid';
  }

  return errors;
}

export async function sendVoucher(input: TransferInput): Promise<TransferResult> {
  if (!hasSupabaseConfig) {
    throw new Error('Sending a card is unavailable in demo mode.');
  }

  const { data, error } = await getSupabase().rpc('send_voucher', {
    p_voucher_id: input.voucherId,
    p_recipient_name: input.name.trim(),
    p_recipient_email: input.email.trim() || null,
    p_recipient_phone: input.phone.trim() || null,
    p_message: input.message?.trim() || null,
  });
  if (error) throw error;

  // A `returns table` RPC comes back as an array with one row.
  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        voucher_id: string;
        delivery_method: 'in_app' | 'link';
        claim_token: string | null;
        recipient_user_id: string | null;
        recipient_name: string | null;
      }
    | null;
  if (!row) throw new Error('No transfer result was returned.');

  return {
    voucherId: row.voucher_id,
    delivery: row.delivery_method,
    claimToken: row.claim_token,
    recipientUserId: row.recipient_user_id,
    recipientName: row.recipient_name ?? input.name.trim(),
  };
}

/** Maps a database refusal onto a message the screen can translate. */
export function transferErrorCode(error: unknown): TransferErrorCode {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  const message = raw.toLowerCase();

  if (message.includes('yourself')) return 'self';
  if (message.includes('not arrived')) return 'waiting';
  if (message.includes('expired')) return 'expired';
  if (message.includes('no balance') || message.includes('no sessions')) return 'noBalance';
  if (message.includes('email or phone')) return 'contactRequired';
  if (message.includes('voucher not found')) return 'notFound';
  if (message.includes('not allowed')) return 'notAllowed';
  if (message.includes('cannot be sent')) return 'unavailable';
  return 'unknown';
}
