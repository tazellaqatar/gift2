// supabase/functions/mcp/policy.ts
// Money and agent-traffic policy for the Tazella MCP surface.
//
// This is the policy engine on the money: it defines which rails can carry
// agent traffic, what limits apply, and what an agent is allowed to claim.
// It is intentionally explicit and machine-readable so AI clients, partners,
// and auditors can inspect the same rules the runtime enforces.

export const AGENT_RAILS = [
  {
    id: 'tazella_mcp_http',
    name: 'Tazella MCP (Streamable HTTP)',
    status: 'active',
    kind: 'mcp',
    description:
      'Direct MCP tool access to the Tazella catalogue, order preparation, payment links, and verification tools.',
  },
  {
    id: 'visa_intelligent_commerce_connect',
    name: 'Visa Intelligent Commerce Connect',
    status: 'supported',
    kind: 'agent_commerce_rail',
    description:
      'Accepts agentic commerce traffic through Visa Intelligent Commerce Connect rails. Tazella does not invent a proprietary payment rail; agent traffic must map to a real supported rail and Tazella policy checks before money moves.',
  },
] as const;

export type AgentRailId = (typeof AGENT_RAILS)[number]['id'];

export const MONEY_POLICY = {
  version: '2026-06-03',
  currency: 'QAR',
  max_order_minor: 10_000_000,
  max_quantity: 10,
  max_gift_message_length: 500,
  payment_link_ttl_minutes: 30,
  requires_customer_auth_for_money: true,
  requires_idempotency_for_writes: true,
  agent_may_not_claim_issued_before_paid: true,
  agent_may_not_collect_card_data: true,
  redemption_verification_requires_reference: true,
  signed_delivery_receipts: true,
  accepted_rails: AGENT_RAILS.map((rail) => rail.id),
} as const;

export function getPolicyDocument() {
  return {
    policy: MONEY_POLICY,
    rails: AGENT_RAILS,
    rules: [
      'Agents must use live catalogue data; never invent businesses, gift cards, prices, or availability.',
      'Money-moving actions require a signed-in Tazella customer access token and an idempotency key.',
      'Agents must not claim a gift card has been purchased, issued, or delivered until a verified status or signed receipt confirms it.',
      'Agents must not collect or transmit raw card numbers, CVV, or supplier secrets.',
      'Agent traffic is accepted only through supported rails, including Visa Intelligent Commerce Connect, and is subject to Tazella money policy.',
      'Redemption verification returns only the minimum data needed to verify status; it does not expose private customer PII.',
      'Delivery receipts are signed by Tazella and can be verified by recomputing the HMAC signature.',
    ],
  };
}

export function assertRailAllowed(rail: string | null | undefined): AgentRailId {
  const value = (rail ?? 'tazella_mcp_http').trim();
  const found = AGENT_RAILS.find((item) => item.id === value);
  if (!found) {
    throw new Error(
      `Unsupported rail: ${value}. Supported rails: ${AGENT_RAILS.map((r) => r.id).join(', ')}`,
    );
  }
  return found.id;
}
