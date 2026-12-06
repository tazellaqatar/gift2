import { createHash, randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { describe, expect, it } from 'vitest';

import {
  actAs,
  createMoneyPathFixture,
  hasTestDatabase,
  inRolledBackTransaction,
  rejectionMessage,
  type MoneyPathFixture,
} from './harness';

const describeDb = hasTestDatabase ? describe : describe.skip;

type IssuedVoucher = {
  fixture: MoneyPathFixture;
  voucherId: string;
};

/** Creates an account the way sign-up does, so profiles.email matches. */
async function createAccount(
  client: Client,
  email: string,
  fullName: string,
): Promise<string> {
  const { rows } = await client.query(
    `insert into auth.users (id, instance_id, aud, role, email)
     values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $1)
     returning id`,
    [email],
  );
  const id = rows[0].id as string;
  await client.query('update public.profiles set full_name = $2 where id = $1', [id, fullName]);
  return id;
}

async function confirmPayment(client: Client, fixture: MoneyPathFixture) {
  await client.query('select * from public.myfatoorah_payment_confirmed($1, $2)', [
    fixture.orderId,
    'pay_transfer_1',
  ]);
}

async function fulfilOrder(client: Client, fixture: MoneyPathFixture) {
  const { rows } = await client.query(
    'select public.myfatoorah_fulfill_order($1, $2::jsonb) as result',
    [
      fixture.invoiceId,
      JSON.stringify([
        { claim_token_hash: fixture.claimTokenHash, card_code_hash: fixture.cardCodeHash },
      ]),
    ],
  );
  const result = rows[0].result as { voucher_ids: string[] };
  return result.voucher_ids[0];
}

/** Issues a gift voucher through the real checkout path. */
async function issueGiftVoucher(
  client: Client,
  options: { buyForSelf?: boolean } = {},
): Promise<IssuedVoucher> {
  const fixture = await createMoneyPathFixture(client);
  if (options.buyForSelf) {
    await client.query('update public.order_items set buy_for_self = true where id = $1', [
      fixture.orderItemId,
    ]);
  }
  await confirmPayment(client, fixture);
  return { fixture, voucherId: await fulfilOrder(client, fixture) };
}

/**
 * Claims an issued voucher for `userId`. The buyer mints a fresh link first,
 * because only the token hash is stored at purchase time.
 */
async function claimVoucher(client: Client, voucherId: string, buyerId: string, userId: string) {
  return actAs(client, buyerId, async () => {
    const { rows } = await client.query('select public.buyer_claim_link($1) as token', [voucherId]);
    const token = rows[0].token as string;
    await actAs(client, userId, async () => {
      await client.query('select public.claim_voucher($1)', [token]);
    });
    return token;
  });
}

async function sendVoucher(
  client: Client,
  senderId: string,
  voucherId: string,
  input: { name: string; email?: string | null; phone?: string | null; message?: string | null },
) {
  return actAs(client, senderId, async () => {
    const { rows } = await client.query(
      'select * from public.send_voucher($1, $2, $3, $4, $5)',
      [voucherId, input.name, input.email ?? null, input.phone ?? null, input.message ?? null],
    );
    return rows[0] as {
      voucher_id: string;
      delivery_method: 'in_app' | 'link';
      claim_token: string | null;
      recipient_user_id: string | null;
      recipient_name: string;
    };
  });
}

async function voucherRow(client: Client, voucherId: string) {
  const { rows } = await client.query('select * from public.vouchers where id = $1', [voucherId]);
  return rows[0];
}

async function notificationCount(client: Client, userId: string) {
  const { rows } = await client.query(
    'select count(*)::int as n from public.notifications where user_id = $1',
    [userId],
  );
  return rows[0].n as number;
}

async function resetTransferFlag(client: Client) {
  // send_voucher sets this transaction-locally. Real RPC calls each get their
  // own transaction, but the tests share one, so clear it between calls.
  await client.query("select set_config('tazella.voucher_transfer', '', true)");
}

describeDb('voucher transfer (real database, rolled back)', { timeout: 90_000 }, () => {
  it('delivers to an existing account, notifies them, and records the transfer', async () => {
    await inRolledBackTransaction(async (client) => {
      const senderEmail = `sender-${randomUUID()}@example.test`;
      const recipientEmail = `recipient-${randomUUID()}@example.test`;

      const senderId = await createAccount(client, senderEmail, 'Sender Name');
      const recipientId = await createAccount(client, recipientEmail, 'Recipient Name');

      const { fixture, voucherId } = await issueGiftVoucher(client);
      await claimVoucher(client, voucherId, fixture.buyerId, senderId);

      const buyerNotificationsBefore = await notificationCount(client, fixture.buyerId);
      await resetTransferFlag(client);

      const result = await sendVoucher(client, senderId, voucherId, {
        name: 'Recipient Name',
        email: recipientEmail,
        message: 'Enjoy!',
      });

      expect(result.delivery_method).toBe('in_app');
      expect(result.claim_token).toBeNull();
      expect(result.recipient_user_id).toBe(recipientId);
      expect(result.recipient_name).toBe('Recipient Name');

      const voucher = await voucherRow(client, voucherId);
      expect(voucher.claimed_by).toBe(recipientId);
      expect(voucher.claimed_at).not.toBeNull();
      expect(voucher.status).toBe('claimed');
      expect(voucher.buyer_id).toBe(fixture.buyerId);
      expect(voucher.recipient_name).toBe('Recipient Name');
      expect(voucher.recipient_email).toBe(recipientEmail);
      expect(voucher.gift_message).toBe('Enjoy!');
      expect(voucher.claim_token_hash).toBeNull();
      expect(voucher.scheduled_for).toBeNull();
      expect(voucher.delivery_status).toBe('delivered');

      // The transfer trigger must not write a buyer notice as if the card had
      // been claimed for the first time.
      expect(await notificationCount(client, fixture.buyerId)).toBe(buyerNotificationsBefore);

      const recipientNotes = await client.query(
        `select kind, title_key, body_key, payload
         from public.notifications
         where user_id = $1 and kind = 'transfer'`,
        [recipientId],
      );
      expect(recipientNotes.rows).toHaveLength(1);
      expect(recipientNotes.rows[0].title_key).toBe('notifications.transferTitle');
      expect(recipientNotes.rows[0].body_key).toBe('notifications.transferBody');
      expect(recipientNotes.rows[0].payload.name).toBe('Sender Name');
      expect(recipientNotes.rows[0].payload.gift_id).toBe(voucherId);

      const transfers = await client.query(
        'select * from public.voucher_transfers where voucher_id = $1',
        [voucherId],
      );
      expect(transfers.rows).toHaveLength(1);
      expect(transfers.rows[0]).toMatchObject({
        from_user_id: senderId,
        to_user_id: recipientId,
        recipient_name: 'Recipient Name',
        recipient_email: recipientEmail,
        message: 'Enjoy!',
        delivery_method: 'in_app',
      });

      const audit = await client.query(
        `select action, entity_type, entity_id, before_data, after_data
         from public.audit_log
         where action = 'voucher_transferred' and entity_id = $1`,
        [voucherId],
      );
      expect(audit.rows).toHaveLength(1);
      expect(audit.rows[0].entity_type).toBe('voucher');
      expect(audit.rows[0].before_data.claimed_by).toBe(senderId);
      expect(audit.rows[0].after_data.claimed_by).toBe(recipientId);
      expect(audit.rows[0].after_data.delivery_method).toBe('in_app');

      // Transfer history is readable by the two parties only, not by the
      // original buyer whose purchase row still names them.
      const visibleToSender = await actAs(client, senderId, async () => {
        const { rows } = await client.query(
          'select count(*)::int as n from public.voucher_transfers where voucher_id = $1',
          [voucherId],
        );
        return rows[0].n as number;
      });
      expect(visibleToSender).toBe(1);

      const visibleToRecipient = await actAs(client, recipientId, async () => {
        const { rows } = await client.query(
          'select count(*)::int as n from public.voucher_transfers where voucher_id = $1',
          [voucherId],
        );
        return rows[0].n as number;
      });
      expect(visibleToRecipient).toBe(1);

      const visibleToBuyer = await actAs(client, fixture.buyerId, async () => {
        const { rows } = await client.query(
          'select count(*)::int as n from public.voucher_transfers where voucher_id = $1',
          [voucherId],
        );
        return rows[0].n as number;
      });
      expect(visibleToBuyer).toBe(0);
    });
  });

  it('mints a claim link when the recipient has no account, and protects the card from the buyer', async () => {
    await inRolledBackTransaction(async (client) => {
      const senderEmail = `sender-${randomUUID()}@example.test`;
      const senderId = await createAccount(client, senderEmail, 'Sender Name');

      // Bought for the buyer, then passed to the sender: when the sender
      // re-gifts it, the self-purchase trigger must not reclaim it for the
      // original buyer.
      const { fixture, voucherId } = await issueGiftVoucher(client, { buyForSelf: true });

      expect((await voucherRow(client, voucherId)).claimed_by).toBe(fixture.buyerId);

      await resetTransferFlag(client);
      const first = await sendVoucher(client, fixture.buyerId, voucherId, {
        name: 'Sender Name',
        email: senderEmail,
      });
      expect(first.delivery_method).toBe('in_app');
      expect(first.recipient_user_id).toBe(senderId);

      await resetTransferFlag(client);
      const linkRecipient = `stranger-${randomUUID()}@example.test`;
      const second = await sendVoucher(client, senderId, voucherId, {
        name: 'Link Recipient',
        email: linkRecipient,
        message: 'A little something',
      });

      expect(second.delivery_method).toBe('link');
      expect(second.recipient_user_id).toBeNull();
      expect(second.recipient_name).toBe('Link Recipient');
      expect(second.claim_token).toMatch(/^[0-9a-f]{64}$/);

      let voucher = await voucherRow(client, voucherId);
      expect(voucher.buyer_id).toBe(fixture.buyerId);
      expect(voucher.claimed_by).toBeNull();
      expect(voucher.claimed_at).toBeNull();
      expect(voucher.status).toBe('issued');
      expect(voucher.claim_token_hash).toBe(
        createHash('sha256').update(second.claim_token as string).digest('hex'),
      );
      expect(voucher.recipient_email).toBe(linkRecipient);
      expect(voucher.recipient_name).toBe('Link Recipient');
      expect(voucher.gift_message).toBe('A little something');
      expect(voucher.delivery_status).toBe('delivered');

      const transfers = await client.query(
        'select from_user_id, to_user_id, delivery_method from public.voucher_transfers where voucher_id = $1 order by created_at',
        [voucherId],
      );
      expect(transfers.rows).toHaveLength(2);
      expect(transfers.rows[1]).toMatchObject({
        from_user_id: senderId,
        to_user_id: null,
        delivery_method: 'link',
      });

      // A later update outside the transfer must not trip the self-purchase
      // auto-claim and pull the card back to the original buyer.
      await resetTransferFlag(client);
      await client.query('update public.vouchers set updated_at = now() where id = $1', [
        voucherId,
      ]);
      voucher = await voucherRow(client, voucherId);
      expect(voucher.claimed_by).toBeNull();
      expect(voucher.status).toBe('issued');

      // No in-app recipient notification for a link transfer.
      const linkNotifications = await client.query(
        `select count(*)::int as n from public.notifications
         where user_id = $1 and kind = 'transfer'`,
        [senderId],
      );
      expect(linkNotifications.rows[0].n).toBe(1); // the first, direct transfer only

      // The original buyer must not be able to mint themselves a new link and
      // take back the card the recipient passed on.
      const reclaim = await rejectionMessage(client, () =>
        actAs(client, fixture.buyerId, () =>
          client.query('select public.buyer_claim_link($1)', [voucherId]),
        ),
      );
      expect(reclaim).toMatch(/sent on by its recipient/i);
    });
  });

  it('lets the original buyer rotate their own link without reclaiming the card', async () => {
    await inRolledBackTransaction(async (client) => {
      const { fixture, voucherId } = await issueGiftVoucher(client, { buyForSelf: true });

      await resetTransferFlag(client);
      const first = await sendVoucher(client, fixture.buyerId, voucherId, {
        name: 'Link Recipient',
        email: `stranger-${randomUUID()}@example.test`,
      });
      expect(first.delivery_method).toBe('link');

      // Resending is a token rotation. The self-purchase trigger must not read
      // the now-unclaimed row as a fresh self-purchase and claim it back.
      await resetTransferFlag(client);
      const rotated = await actAs(client, fixture.buyerId, async () => {
        const { rows } = await client.query('select public.buyer_claim_link($1) as token', [
          voucherId,
        ]);
        return rows[0].token as string;
      });
      expect(rotated).toMatch(/^[0-9a-f]{64}$/);
      expect(rotated).not.toBe(first.claim_token);

      const voucher = await voucherRow(client, voucherId);
      expect(voucher.claimed_by).toBeNull();
      expect(voucher.status).toBe('issued');
      expect(voucher.claim_token_hash).toBe(
        createHash('sha256').update(rotated).digest('hex'),
      );
    });
  });

  it('refuses a gift to the sender themself', async () => {
    await inRolledBackTransaction(async (client) => {
      const { fixture, voucherId } = await issueGiftVoucher(client, { buyForSelf: true });
      const { rows } = await client.query('select email from auth.users where id = $1', [
        fixture.buyerId,
      ]);
      const email = rows[0].email as string;

      await resetTransferFlag(client);
      const refusal = await rejectionMessage(client, () =>
        sendVoucher(client, fixture.buyerId, voucherId, { name: 'Self Buyer', email }),
      );
      expect(refusal).toMatch(/cannot send a gift to yourself/i);
    });
  });

  it('refuses a sender who is not the current holder', async () => {
    await inRolledBackTransaction(async (client) => {
      const senderEmail = `sender-${randomUUID()}@example.test`;
      const senderId = await createAccount(client, senderEmail, 'Sender Name');
      const { fixture, voucherId } = await issueGiftVoucher(client);
      await claimVoucher(client, voucherId, fixture.buyerId, senderId);

      await resetTransferFlag(client);
      const refusal = await rejectionMessage(client, () =>
        sendVoucher(client, fixture.buyerId, voucherId, {
          name: 'Somebody Else',
          email: `other-${randomUUID()}@example.test`,
        }),
      );
      expect(refusal).toMatch(/not allowed/i);

      // The holder still can.
      await resetTransferFlag(client);
      const result = await sendVoucher(client, senderId, voucherId, {
        name: 'Somebody Else',
        email: `other-${randomUUID()}@example.test`,
      });
      expect(result.delivery_method).toBe('link');
    });
  });
});
