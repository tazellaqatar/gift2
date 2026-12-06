import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  sendVoucher,
  transferErrorCode,
  validateTransferRecipient,
} from './transfer';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

// These modules pull in React Native, which the pure tests do not need.
// Mocking them keeps the suite runnable outside a device bundle.
vi.mock('./supabase', () => ({
  hasSupabaseConfig: true,
  getSupabase: () => ({ rpc: mocks.rpc }),
}));

vi.mock('./whatsapp', () => ({
  isUsablePhone: (phone: string) => phone.replace(/\D/g, '').length >= 8,
}));

beforeEach(() => {
  mocks.rpc.mockReset();
});

describe('validateTransferRecipient', () => {
  it('accepts a name with an email', () => {
    expect(
      validateTransferRecipient({ name: ' Nour ', email: 'nour@example.com', phone: '' }),
    ).toEqual({});
  });

  it('accepts a name with only a phone', () => {
    expect(
      validateTransferRecipient({ name: 'Nour', email: '', phone: '+974 5555 1234' }),
    ).toEqual({});
  });

  it('requires a name', () => {
    expect(
      validateTransferRecipient({ name: '   ', email: 'nour@example.com', phone: '' }),
    ).toEqual({ name: 'nameRequired' });
  });

  it('requires at least one way to reach the recipient', () => {
    expect(validateTransferRecipient({ name: 'Nour', email: '', phone: '' })).toEqual({
      email: 'contactRequired',
    });
  });

  it('rejects a malformed email and phone', () => {
    expect(
      validateTransferRecipient({ name: 'Nour', email: 'not-an-email', phone: '123' }),
    ).toEqual({ email: 'emailInvalid', phone: 'phoneInvalid' });
  });
});

describe('sendVoucher', () => {
  it('trims the details and unwraps the one-row RPC result', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [
        {
          voucher_id: 'voucher-1',
          delivery_method: 'link',
          claim_token: 'token-1',
          recipient_user_id: null,
          recipient_name: 'Nour',
        },
      ],
      error: null,
    });

    await expect(
      sendVoucher({
        voucherId: 'voucher-1',
        name: ' Nour ',
        email: ' nour@example.com ',
        phone: ' ',
        message: ' Enjoy! ',
      }),
    ).resolves.toEqual({
      voucherId: 'voucher-1',
      delivery: 'link',
      claimToken: 'token-1',
      recipientUserId: null,
      recipientName: 'Nour',
    });

    expect(mocks.rpc).toHaveBeenCalledWith('send_voucher', {
      p_voucher_id: 'voucher-1',
      p_recipient_name: 'Nour',
      p_recipient_email: 'nour@example.com',
      p_recipient_phone: null,
      p_message: 'Enjoy!',
    });
  });

  it('throws the RPC error instead of pretending the card was sent', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'not allowed' },
    });

    await expect(
      sendVoucher({
        voucherId: 'voucher-1',
        name: 'Nour',
        email: 'nour@example.com',
        phone: '',
      }),
    ).rejects.toThrow('not allowed');
  });
});

describe('transferErrorCode', () => {
  it('recognises the database refusals worth their own copy', () => {
    expect(transferErrorCode(new Error('you cannot send a gift to yourself'))).toBe('self');
    expect(transferErrorCode(new Error('this gift has not arrived yet'))).toBe('waiting');
    expect(transferErrorCode(new Error('this gift has expired'))).toBe('expired');
    expect(transferErrorCode(new Error('this gift has no balance left'))).toBe('noBalance');
    expect(transferErrorCode(new Error('not allowed'))).toBe('notAllowed');
    expect(transferErrorCode(new Error('this gift cannot be sent'))).toBe('unavailable');
  });

  it('falls back to a generic failure', () => {
    expect(transferErrorCode(new Error('network down'))).toBe('unknown');
    expect(transferErrorCode(null)).toBe('unknown');
  });
});
