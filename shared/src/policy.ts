/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { formatPaise } from './money';
import type {
  DecisionOutcome,
  MandateRules,
  MerchantRef,
  PolicyAgent,
  PolicyMandate,
  PolicyResult,
  RiskAssessment,
  RuleEvaluation,
  SpendRequestInput,
  UsageWindow,
} from './types';

export interface PolicyContext {
  agent: PolicyAgent;
  mandate: PolicyMandate;
  request: SpendRequestInput;
  merchant: MerchantRef;
  usage: UsageWindow;
  risk: RiskAssessment;
  now: Date;
  orgTimezone: string;
  tokenScopes: string[];
  riskReviewThreshold?: number;
  riskDeclineThreshold?: number;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function zonedParts(date: Date, timeZone: string): { hour: number; weekday: number } {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: 'numeric',
    weekday: 'short',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const weekdayName = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekdayName);
  return { hour, weekday: weekday < 0 ? date.getUTCDay() : weekday };
}

function withinWindow(now: Date, hours: NonNullable<MandateRules['allowedHours']>, tz: string): boolean {
  const { hour, weekday } = zonedParts(now, tz);
  if (!hours.days.includes(weekday)) return false;
  if (hours.start <= hours.end) return hour >= hours.start && hour < hours.end;
  return hour >= hours.start || hour < hours.end;
}

function rule(
  ruleName: string,
  label: string,
  input: string,
  limit: string,
  ok: boolean,
  passMessage: string,
  failMessage: string,
): RuleEvaluation {
  return { rule: ruleName, label, input, limit, result: ok ? 'pass' : 'fail', message: ok ? passMessage : failMessage };
}

export function evaluatePolicy(ctx: PolicyContext): PolicyResult {
  const { agent, mandate, request, merchant, usage, risk, now, orgTimezone, tokenScopes } = ctx;
  const rules: MandateRules = mandate.rules;
  const rulesOut: RuleEvaluation[] = [];
  const amount = request.amountPaise;

  rulesOut.push(
    rule(
      'agent_active',
      'Agent is active',
      agent.status,
      'active',
      agent.status === 'active',
      'The agent is active.',
      agent.status === 'frozen'
        ? 'The agent is frozen by the kill switch.'
        : `The agent is ${agent.status} and cannot spend.`,
    ),
  );

  const hasScope = tokenScopes.includes('request_spend');
  rulesOut.push(
    rule(
      'token_scope',
      'Token may request spend',
      tokenScopes.join(', ') || 'none',
      'request_spend',
      hasScope,
      'The token carries the request_spend scope.',
      'The agent token does not carry the request_spend scope.',
    ),
  );

  const signed = mandate.status === 'active' && !!mandate.signedAt;
  rulesOut.push(
    rule(
      'mandate_signed',
      'Mandate is signed and active',
      mandate.status === 'active' ? 'active, signed' : mandate.status,
      'active, signed',
      signed,
      'The mandate is signed and active.',
      mandate.status === 'revoked'
        ? 'The mandate has been revoked.'
        : mandate.status === 'expired'
          ? 'The mandate has expired.'
          : 'The mandate is a draft and has not been signed.',
    ),
  );

  const start = new Date(rules.startsAt).getTime();
  const expiry = new Date(rules.expiresAt).getTime();
  const inDates = now.getTime() >= start && now.getTime() <= expiry;
  rulesOut.push(
    rule(
      'mandate_dates',
      'Within mandate dates',
      now.toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      `${rules.startsAt.slice(0, 10)} to ${rules.expiresAt.slice(0, 10)}`,
      inDates,
      'The request falls within the mandate period.',
      now.getTime() < start
        ? `The mandate starts on ${rules.startsAt.slice(0, 10)}.`
        : `The mandate expired on ${rules.expiresAt.slice(0, 10)}.`,
    ),
  );

  const hoursOk = !rules.allowedHours || withinWindow(now, rules.allowedHours, orgTimezone);
  rulesOut.push(
    rule(
      'allowed_hours',
      'Allowed hours',
      new Intl.DateTimeFormat('en-GB', {
        timeZone: orgTimezone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(now),
      rules.allowedHours
        ? `${String(rules.allowedHours.start).padStart(2, '0')}:00–${String(rules.allowedHours.end).padStart(2, '0')}:00 ${rules.allowedHours.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ')}`
        : 'Any time',
      hoursOk,
      'The request is within the allowed hours.',
      `The request arrived outside the allowed hours (${String(rules.allowedHours?.start).padStart(2, '0')}:00–${String(rules.allowedHours?.end).padStart(2, '0')}:00 on ${rules.allowedHours?.days.map((d) => DAY_NAMES[d]).join(', ')}).`,
    ),
  );

  const merchantListed = rules.merchantIds.length === 0 || rules.merchantIds.includes(merchant.id);
  const merchantOk = merchantListed && !merchant.denied;
  rulesOut.push(
    rule(
      'merchant_allowed',
      'Merchant allowed',
      `${merchant.name} (#${merchant.id})`,
      merchant.denied
        ? 'Deny list wins'
        : rules.merchantIds.length === 0
          ? 'Any merchant'
          : `${rules.merchantIds.length} allowed merchant(s)`,
      merchantOk,
      `${merchant.name} is an allowed merchant.`,
      merchant.denied
        ? `${merchant.name} is on the organisation deny list.`
        : `${merchant.name} is not on the mandate's allowed merchant list.`,
    ),
  );

  const categoryOk = rules.categoryCodes.length === 0 || rules.categoryCodes.includes(merchant.categoryCode);
  rulesOut.push(
    rule(
      'category_allowed',
      'Category allowed',
      merchant.categoryCode,
      rules.categoryCodes.length ? rules.categoryCodes.join(', ') : 'Any category',
      categoryOk,
      `The ${merchant.categoryCode} category is allowed.`,
      `The ${merchant.categoryCode} category is outside the mandate's allowed categories.`,
    ),
  );

  const countryOk = rules.countries.length === 0 || rules.countries.includes(merchant.country);
  rulesOut.push(
    rule(
      'country_allowed',
      'Country allowed',
      merchant.country,
      rules.countries.length ? rules.countries.join(', ') : 'Any country',
      countryOk,
      `${merchant.country} is an allowed country.`,
      `${merchant.country} is outside the mandate's allowed countries.`,
    ),
  );

  const currencyOk = request.currency === rules.currency;
  rulesOut.push(
    rule(
      'currency',
      'Currency matches',
      request.currency,
      rules.currency,
      currencyOk,
      `The request is in ${rules.currency}.`,
      `The request is in ${request.currency}; the mandate allows ${rules.currency}.`,
    ),
  );

  const perTxnOk = amount <= rules.perTxnCapPaise;
  rulesOut.push(
    rule(
      'per_txn_cap',
      'Per-transaction cap',
      formatPaise(amount),
      formatPaise(rules.perTxnCapPaise),
      perTxnOk,
      `The amount is within the per-transaction cap of ${formatPaise(rules.perTxnCapPaise)}.`,
      `The amount ${formatPaise(amount)} exceeds the per-transaction cap of ${formatPaise(rules.perTxnCapPaise)}.`,
    ),
  );

  const dailyOk = usage.dailyPaise + amount <= rules.dailyCapPaise;
  rulesOut.push(
    rule(
      'daily_cap',
      'Daily cap',
      `${formatPaise(usage.dailyPaise)} used plus ${formatPaise(amount)}`,
      formatPaise(rules.dailyCapPaise),
      dailyOk,
      `Today's spend stays within the daily cap of ${formatPaise(rules.dailyCapPaise)}.`,
      `The daily cap of ${formatPaise(rules.dailyCapPaise)} would be exceeded: ${formatPaise(usage.dailyPaise)} used plus ${formatPaise(amount)} requested.`,
    ),
  );

  const weeklyOk = usage.weeklyPaise + amount <= rules.weeklyCapPaise;
  rulesOut.push(
    rule(
      'weekly_cap',
      'Weekly cap',
      `${formatPaise(usage.weeklyPaise)} used plus ${formatPaise(amount)}`,
      formatPaise(rules.weeklyCapPaise),
      weeklyOk,
      `This week's spend stays within the weekly cap of ${formatPaise(rules.weeklyCapPaise)}.`,
      `The weekly cap of ${formatPaise(rules.weeklyCapPaise)} would be exceeded: ${formatPaise(usage.weeklyPaise)} used plus ${formatPaise(amount)} requested.`,
    ),
  );

  const monthlyOk = usage.monthlyPaise + amount <= rules.monthlyCapPaise;
  rulesOut.push(
    rule(
      'monthly_cap',
      'Monthly cap',
      `${formatPaise(usage.monthlyPaise)} used plus ${formatPaise(amount)}`,
      formatPaise(rules.monthlyCapPaise),
      monthlyOk,
      `This month's spend stays within the monthly cap of ${formatPaise(rules.monthlyCapPaise)}.`,
      `The monthly cap of ${formatPaise(rules.monthlyCapPaise)} would be exceeded: ${formatPaise(usage.monthlyPaise)} used plus ${formatPaise(amount)} requested.`,
    ),
  );

  const ceilingOk = usage.totalPaise + amount <= rules.totalCeilingPaise;
  rulesOut.push(
    rule(
      'total_ceiling',
      'Total ceiling',
      `${formatPaise(usage.totalPaise)} used plus ${formatPaise(amount)}`,
      formatPaise(rules.totalCeilingPaise),
      ceilingOk,
      `The total ceiling of ${formatPaise(rules.totalCeilingPaise)} is not reached.`,
      `The total ceiling of ${formatPaise(rules.totalCeilingPaise)} would be exceeded: ${formatPaise(usage.totalPaise)} used plus ${formatPaise(amount)} requested.`,
    ),
  );

  if (request.cart && request.cart.length > 0) {
    const cartTotal = request.cart.reduce((sum, item) => sum + item.amountPaise, 0);
    const cartOk = cartTotal === amount;
    rulesOut.push(
      rule(
        'cart_total',
        'Cart total matches amount',
        formatPaise(cartTotal),
        formatPaise(amount),
        cartOk,
        'The itemised cart totals the requested amount.',
        `The itemised cart totals ${formatPaise(cartTotal)} but the request asks for ${formatPaise(amount)}.`,
      ),
    );
  } else {
    rulesOut.push({
      rule: 'cart_total',
      label: 'Cart total matches amount',
      input: 'No cart supplied',
      limit: 'Optional',
      result: 'skipped',
      message: 'No itemised cart was supplied; the amount was checked against the caps.',
    });
  }

  const reviewAt = ctx.riskReviewThreshold ?? 70;
  const declineAt = ctx.riskDeclineThreshold ?? 90;
  const riskOk = risk.score <= declineAt;
  rulesOut.push({
    rule: 'risk_score',
    label: 'Risk score',
    input: `${risk.score}/100${risk.signals.length ? ` (${risk.signals.map((s) => s.label).join('; ')})` : ''}`,
    limit: `decline above ${declineAt}, review above ${reviewAt}`,
    result: !riskOk ? 'fail' : risk.score > reviewAt ? 'review' : 'pass',
    message: !riskOk
      ? `The risk score of ${risk.score} is above the decline threshold of ${declineAt}.`
      : risk.score > reviewAt
        ? `The risk score of ${risk.score} is above the review threshold of ${reviewAt}, so a person must look.`
        : `The risk score of ${risk.score} is within tolerance.`,
  });

  const thresholdOk = amount <= rules.approvalThresholdPaise;
  rulesOut.push({
    rule: 'approval_threshold',
    label: 'Approval threshold',
    input: formatPaise(amount),
    limit: formatPaise(rules.approvalThresholdPaise),
    result: thresholdOk ? 'pass' : 'review',
    message: thresholdOk
      ? `The amount is at or below the approval threshold of ${formatPaise(rules.approvalThresholdPaise)}.`
      : `The amount is above the approval threshold of ${formatPaise(rules.approvalThresholdPaise)} and needs a person.`,
  });

  const hardFail = rulesOut.find((r) => r.result === 'fail');
  let outcome: DecisionOutcome;
  let primaryReason: string;
  if (hardFail) {
    outcome = 'declined';
    primaryReason = hardFail.message;
  } else if (risk.score > reviewAt) {
    outcome = 'needs_approval';
    primaryReason = `The risk score of ${risk.score} is above the review threshold of ${reviewAt}, so a person must approve.`;
  } else if (!thresholdOk) {
    outcome = 'needs_approval';
    primaryReason = `The amount ${formatPaise(amount)} is above the approval threshold of ${formatPaise(rules.approvalThresholdPaise)}, so a person must approve.`;
  } else {
    outcome = 'approved';
    primaryReason = `${formatPaise(amount)} to ${merchant.name} fits the mandate: within the per-transaction cap of ${formatPaise(rules.perTxnCapPaise)} and the ${formatPaise(rules.monthlyCapPaise)} monthly cap.`;
  }

  return { outcome, rules: rulesOut, primaryReason, riskScore: risk.score, riskSignals: risk.signals };
}

const OUTCOME_WORD: Record<DecisionOutcome, string> = {
  approved: 'Approved',
  declined: 'Declined',
  needs_approval: 'Needs approval',
};

/** One plain-language sentence built only from the structured decision. */
export function buildReceiptSentence(
  outcome: DecisionOutcome,
  primaryReason: string,
  amountPaise: number,
  merchantName: string,
): string {
  if (outcome === 'approved') {
    return `${OUTCOME_WORD[outcome]}: ${primaryReason}`;
  }
  return `${OUTCOME_WORD[outcome]}: ${primaryReason}`;
}

export function policySummary(rules: MandateRules): string {
  const merchants =
    rules.merchantIds.length === 0 ? 'any merchant' : `${rules.merchantIds.length} allowed merchant(s)`;
  const cats = rules.categoryCodes.length ? ` in ${rules.categoryCodes.join(', ')}` : '';
  const hours = rules.allowedHours
    ? `, only ${String(rules.allowedHours.start).padStart(2, '0')}:00–${String(rules.allowedHours.end).padStart(2, '0')}:00 on ${rules.allowedHours.days.map((d) => DAY_NAMES[d]).join(', ')}`
    : '';
  return `This mandate allows ${formatPaise(rules.perTxnCapPaise)} per transaction at ${merchants}${cats}, up to ${formatPaise(rules.monthlyCapPaise)} a month and ${formatPaise(rules.totalCeilingPaise)} in total until ${rules.expiresAt.slice(0, 10)}${hours}. Anything above ${formatPaise(rules.approvalThresholdPaise)} needs a person.`;
}
