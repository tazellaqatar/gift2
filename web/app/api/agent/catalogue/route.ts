import { NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/supabase/admin';

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
const MCP_ENDPOINT = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/mcp` : '';

const RAILS = [
  {
    id: 'tazella_mcp_http',
    name: 'Tazella MCP (Streamable HTTP)',
    status: 'active',
    kind: 'mcp',
  },
  {
    id: 'visa_intelligent_commerce_connect',
    name: 'Visa Intelligent Commerce Connect',
    status: 'supported',
    kind: 'agent_commerce_rail',
  },
];

const POLICY = {
  version: '2026-06-03',
  currency: 'QAR',
  requires_customer_auth_for_money: true,
  requires_idempotency_for_writes: true,
  agent_may_not_claim_issued_before_paid: true,
  agent_may_not_collect_card_data: true,
  redemption_verification_requires_reference: true,
  signed_delivery_receipts: true,
  accepted_rails: RAILS.map((r) => r.id),
};

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data: businesses } = await admin
      .from('marketplace_businesses')
      .select('id,name,slug,description,logo_url,city,area,rating,gift_count')
      .eq('business_kind', 'vendor')
      .gt('gift_count', 0)
      .order('rating', { ascending: false })
      .limit(100);

    type BusinessRow = {
      id: string; name: string; slug: string | null; description: string | null;
      logo_url: string | null; city: string | null; area: string | null;
      rating: number | null; gift_count: number | null;
    };
    type ProductRow = {
      id: string; vendor_id: string | null; title: string; title_ar: string | null;
      description: string | null; fulfilment_type: string; currency: string | null;
      min_amount_minor: number | null; max_amount_minor: number | null;
      preset_amounts_minor: number[] | null; valid_until: string | null; expiry_days: number | null;
    };

    const businessRows = (businesses ?? []) as BusinessRow[];
    const vendorIds = businessRows.map((b) => b.id).filter(Boolean);
    const { data: products } = vendorIds.length
      ? await admin
          .from('products')
          .select('id,vendor_id,title,title_ar,description,fulfilment_type,currency,min_amount_minor,max_amount_minor,preset_amounts_minor,valid_until,expiry_days')
          .in('vendor_id', vendorIds)
          .eq('status', 'published')
          .eq('is_active', true)
          .limit(500)
      : { data: [] as ProductRow[] };

    const byVendor = new Map<string, Record<string, unknown>[]>();
    for (const p of (products ?? []) as ProductRow[]) {
      if (!p.vendor_id) continue;
      const list = byVendor.get(p.vendor_id) ?? [];
      list.push({
        gift_card_id: p.id,
        name: p.title,
        name_ar: p.title_ar,
        description: p.description,
        fulfilment_type: p.fulfilment_type,
        currency: p.currency || 'QAR',
        min_amount_minor: p.min_amount_minor,
        max_amount_minor: p.max_amount_minor,
        preset_amounts_minor: p.preset_amounts_minor,
        valid_until: p.valid_until,
        expiry_days: p.expiry_days,
      });
      byVendor.set(p.vendor_id, list);
    }

    return NextResponse.json(
      {
        name: 'Tazella Agent Catalogue',
        machine_readable: true,
        version: new Date().toISOString().slice(0, 10),
        mcp_endpoint: MCP_ENDPOINT,
        supported_rails: RAILS,
        policy: POLICY,
        capabilities: {
          catalogue_search: true,
          order_preparation: true,
          payment_links: true,
          redemption_verification: true,
          signed_delivery_receipts: true,
        },
        businesses: businessRows.map((b) => ({
          business_id: b.id,
          name: b.name,
          slug: b.slug,
          description: b.description,
          logo_url: b.logo_url,
          city: b.city,
          area: b.area,
          rating: b.rating,
          gift_cards: byVendor.get(b.id) ?? [],
        })),
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, s-maxage=300',
        },
      },
    );
  } catch (error) {
    console.error('[agent catalogue] failed', error);
    return NextResponse.json(
      { error: 'catalogue_unavailable' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
