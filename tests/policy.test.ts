/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, expect, it } from 'vitest';
import { evaluatePolicy, type PolicyContext } from '../shared/src/policy';
import type { MandateRules } from '../shared/src/types';

const now = new Date('2026-12-04T09:00:00.000Z'); // 14:30 in Asia/Kolkata

function rules(overrides: Partial<MandateRules> = {}): MandateRules {
  return {
    purpose: 'Books travel for approved business trips.',
    merchantIds: [1, 2],
    categoryCodes: ['airlines', 'hotels'],
    countries: ['IN'],
    perTxnCapPaise: 6_000_000,
    dailyCapPaise: 20_000_000,
    weeklyCapPaise: 100_000_000,
    monthlyCapPaise: 400_000_000,
    totalCeilingPaise: 1_500_000_000,
    currency: 'INR',
    startsAt: '2026-10-01T00:00:00.000Z',
    expiresAt: '2027-04-01T00:00:00.000Z',
    allowedHours: null,
    approvalThresholdPaise: 2_500_000,
    instrumentId: 1,
    ...overrides,
  };
}

function context(overrides: Partial<PolicyContext> = {}): PolicyContext {
  return {
    agent: { id: 1, status: 'active', environment: 'live' },
    mandate: { status: 'active', signedAt: '2026-10-01T01:00:00.000Z', rules: rules() },
    request: { mandateId: 1, merchantId: 1, amountPaise: 1_250_000, currency: 'INR', purpose: 'Client dinner' },
    merchant: { id: 1, name: 'Skyline Air', categoryCode: 'airlines', country: 'IN', denied: false },
    usage: { dailyPaise: 0, weeklyPaise: 0, monthlyPaise: 0, totalPaise: 0 },
    risk: { score: 0, signals: [] },
    now,
    orgTimezone: 'Asia/Kolkata',
    tokenScopes: ['read_mandates', 'request_spend', 'read_receipts'],
    ...overrides,
  };
}

describe('policy engine', () => {
  it('approves a request inside every rule', () => {
    const result = evaluatePolicy(context());
    expect(result.outcome).toBe('approved');
    expect(result.rules.every((r) => r.result !== 'fail')).toBe(true);
  });

  it('declines above the per-transaction cap and names the rule', () => {
    const result = evaluatePolicy(context({ request: { ...context().request, amountPaise: 7_000_000 } }));
    expect(result.outcome).toBe('declined');
    const failed = result.rules.find((r) => r.result === 'fail');
    expect(failed?.rule).toBe('per_txn_cap');
    expect(result.primaryReason).toContain('per-transaction');
  });

  it('declines at a denied merchant', () => {
    const result = evaluatePolicy(context({ merchant: { ...context().merchant, denied: true } }));
    expect(result.outcome).toBe('declined');
    expect(result.rules.find((r) => r.result === 'fail')?.rule).toBe('merchant_allowed');
  });

  it('declines outside the mandate dates', () => {
    const result = evaluatePolicy(context({ now: new Date('2027-05-01T09:00:00.000Z') }));
    expect(result.outcome).toBe('declined');
    expect(result.rules.find((r) => r.result === 'fail')?.rule).toBe('mandate_dates');
  });

  it('declines when the agent is frozen', () => {
    const result = evaluatePolicy(context({ agent: { ...context().agent, status: 'frozen' } }));
    expect(result.outcome).toBe('declined');
    expect(result.rules.find((r) => r.result === 'fail')?.rule).toBe('agent_active');
  });

  it('sends amounts above the approval threshold to a human', () => {
    const result = evaluatePolicy(context({ request: { ...context().request, amountPaise: 3_000_000 } }));
    expect(result.outcome).toBe('needs_approval');
  });

  it('declines when the monthly cap would be exceeded', () => {
    const result = evaluatePolicy(context({ usage: { dailyPaise: 0, weeklyPaise: 0, monthlyPaise: 399_500_000, totalPaise: 399_500_000 } }));
    expect(result.outcome).toBe('declined');
    expect(result.rules.find((r) => r.result === 'fail')?.rule).toBe('monthly_cap');
  });

  it('declines a merchant outside the allowed list', () => {
    const result = evaluatePolicy(context({ merchant: { id: 99, name: 'Copper Kettle Catering', categoryCode: 'food', country: 'IN' } }));
    expect(result.outcome).toBe('declined');
    expect(result.rules.find((r) => r.result === 'fail')?.rule).toBe('merchant_allowed');
  });
});
