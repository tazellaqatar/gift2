'use server';

import { str } from './_form';

import { escapeHtml } from '@/lib/security';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireApprovedBusinessBuyer } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendEmail, claimUrl, appClaimUrl } from '@/lib/email';
import { parseRecipientRows } from '@/lib/bulk';

function fail(path: string, message: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(message)}`);
}

/**
 * Assigns a pasted recipient list to the gift cards of a bulk order.
 * The first row goes to card one, the second to card two, and so on.
 */
export async function assignBulkRecipients(formData: FormData) {
  const ctx = await requireApprovedBusinessBuyer();
  const orderId = str(formData, 'order_id');
  const raw = str(formData, 'recipients');
  if (!orderId) fail('/business/orders', 'Missing order.');
  if (!raw) fail(`/business/orders/${orderId}/recipients`, 'Paste the recipient list first.');

  const { data: order } = await ctx.supabase
    .from('bulk_orders')
    .select('id, quantity, buyer_user_id')
    .eq('id', orderId)
    .eq('buyer_user_id', ctx.user.id)
    .maybeSingle();
  if (!order) fail('/business/orders', 'Order not found.');

  const { rows } = parseRecipientRows(raw);
  if (rows.length === 0) fail(`/business/orders/${orderId}/recipients`, 'No valid rows found. Use name,email per line.');

  const { error } = await ctx.supabase.rpc('assign_bulk_recipients', {
    p_bulk_order_id: orderId,
    p_rows: rows.slice(0, order.quantity),
  });
  if (error) fail(`/business/orders/${orderId}/recipients`, error.message);

  revalidatePath(`/business/orders/${orderId}`);
  revalidatePath(`/business/orders/${orderId}/recipients`);
  redirect(`/business/orders/${orderId}?assigned=1`);
}

function giftEmailHtml(params: {
  company: string;
  recipientName: string | null;
  title: string;
  faceValue: string;
  link: string;
  message: string | null;
}): string {
  return `<!doctype html>
<html><body style="margin:0;background:#f6f4ef;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1c1c1c">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border:2px solid #1c1c1c;border-radius:18px;padding:28px">
      <p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#6b6b6b">Tazella · ${escapeHtml(params.company)}</p>
      <h1 style="margin:0 0 14px;font-size:22px">You received a gift card</h1>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.5">${params.recipientName ? `Hi ${escapeHtml(params.recipientName)},` : 'Hello,'}<br />${escapeHtml(params.company)} sent you a ${escapeHtml(params.title)} worth ${escapeHtml(params.faceValue)}.</p>
      ${params.message ? `<p style="margin:0 0 18px;font-size:15px;line-height:1.5;padding:14px;border-left:3px solid #1c1c1c;background:#faf8f3">${escapeHtml(params.message)}</p>` : ''}
      <a href="${params.link}" style="display:inline-block;background:#1c1c1c;color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:999px">Open your gift card</a>
      <p style="margin:18px 0 0;font-size:13px;color:#6b6b6b">Or open this link on your phone:<br /><span style="word-break:break-all">${params.link}</span></p>
    </div>
    <p style="margin:16px 0 0;font-size:12px;color:#8a8a8a;text-align:center">Gift cards are stored in the Tazella app and can be spent in parts.</p>
  </div>
</body></html>`;
}

function giftEmailText(params: {
  company: string;
  recipientName: string | null;
  title: string;
  faceValue: string;
  link: string;
  message: string | null;
}): string {
  return [
    params.recipientName ? `Hi ${params.recipientName},` : 'Hello,',
    `${params.company} sent you a ${params.title} worth ${params.faceValue}.`,
    params.message ?? '',
    `Open your gift card: ${params.link}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Sends the gift card links to every recipient of a bulk order.
 *
 * The cards have to be issued first (payment confirmed). Each recipient gets
 * their own link, exactly like a normal gift. When no email provider is
 * configured the message is queued in the outbox so the links can still be
 * downloaded and sent by hand.
 */
export async function sendBulkGiftLinks(formData: FormData) {
  const ctx = await requireApprovedBusinessBuyer();
  const orderId = str(formData, 'order_id');
  const onlyId = str(formData, 'allocation_id');
  if (!orderId) fail('/business/orders', 'Missing order.');

  const { data: order } = await ctx.supabase
    .from('bulk_orders')
    .select('*, bulk_offers(title), products(title), vendors(name), business_accounts(company_name)')
    .eq('id', orderId)
    .eq('buyer_user_id', ctx.user.id)
    .maybeSingle();
  if (!order) fail('/business/orders', 'Order not found.');

  if (!['fulfilled', 'partially_fulfilled'].includes(order.status)) {
    fail(`/business/orders/${orderId}`, 'Gift cards are issued once payment is confirmed.');
  }

  let query = ctx.supabase
    .from('bulk_order_vouchers')
    .select('*')
    .eq('bulk_order_id', orderId)
    .not('recipient_email', 'is', null);

  if (onlyId) query = query.eq('id', onlyId);

  const { data: allocations } = await query.order('assignment_index', { ascending: true });

  if (!allocations || allocations.length === 0) {
    fail(`/business/orders/${orderId}`, 'Add recipients first, then send the cards.');
  }

  const admin = createAdminClient();
  const company = (order.business_accounts as any)?.company_name ?? 'Tazella';
  const title = (order.bulk_offers as any)?.title ?? (order.products as any)?.title ?? 'gift card';
  const faceValue = `QAR ${(Number(order.face_value_minor) / 100).toFixed(2)}`;

  let sent = 0;
  let queued = 0;
  let failed = 0;

  for (const allocation of allocations as any[]) {
    const link = allocation.claim_token ? claimUrl(allocation.claim_token) : appClaimUrl(allocation.claim_token ?? '');
    const subject = `You have a gift card from ${company}`;
    const html = giftEmailHtml({
      company,
      recipientName: allocation.recipient_name,
      title,
      faceValue,
      link,
      message: allocation.gift_message ?? order.gift_message ?? null,
    });
    const text = giftEmailText({
      company,
      recipientName: allocation.recipient_name,
      title,
      faceValue,
      link,
      message: allocation.gift_message ?? order.gift_message ?? null,
    });

    const result = await sendEmail({ to: allocation.recipient_email, subject, html, text });

    const status = result.delivered ? 'sent' : result.reason === 'email_provider_not_configured' ? 'queued' : 'failed';

    await admin.from('bulk_email_outbox').insert({
      bulk_order_id: orderId,
      bulk_order_voucher_id: allocation.id,
      recipient_email: allocation.recipient_email,
      recipient_name: allocation.recipient_name,
      subject,
      body: text,
      claim_url: allocation.claim_token ? link : null,
      status,
      provider: result.delivered ? 'resend' : 'none',
      provider_message_id: result.id ?? null,
      error: result.error ?? null,
      attempts: 1,
      sent_at: result.delivered ? new Date().toISOString() : null,
    });

    await ctx.supabase
      .from('bulk_order_vouchers')
      .update({
        delivery_status: status === 'sent' ? 'sent' : status === 'queued' ? 'queued' : 'failed',
        sent_at: result.delivered ? new Date().toISOString() : null,
        send_error: result.error ?? null,
      })
      .eq('id', allocation.id);

    // Marking the card as delivered fires the in-app notification for the buyer.
    if (result.delivered && allocation.voucher_id) {
      await admin
        .from('vouchers')
        .update({ delivery_status: 'delivered', updated_at: new Date().toISOString() })
        .eq('id', allocation.voucher_id);
    }

    if (status === 'sent') sent += 1;
    else if (status === 'queued') queued += 1;
    else failed += 1;
  }

  await ctx.supabase
    .from('bulk_orders')
    .update({ sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', orderId);

  revalidatePath(`/business/orders/${orderId}`);
  redirect(
    `/business/orders/${orderId}?sent=1&summary=${encodeURIComponent(`${sent} sent · ${queued} queued · ${failed} failed`)}`,
  );
}
