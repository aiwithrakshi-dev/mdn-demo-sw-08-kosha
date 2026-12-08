/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

export type Role = 'platform_admin' | 'owner' | 'finance_admin' | 'approver' | 'developer' | 'auditor';
export type Environment = 'test' | 'live';
export type RiskTier = 'low' | 'medium' | 'high';
export type AgentStatus = 'active' | 'frozen' | 'retired';
export type MandateStatus = 'draft' | 'active' | 'expired' | 'revoked';
export type DecisionOutcome = 'approved' | 'declined' | 'needs_approval';
export type ApprovalStatus = 'waiting' | 'approved' | 'declined' | 'expired';
export type InstrumentKind = 'wallet' | 'virtual_card_single_use' | 'virtual_card_merchant_locked';
export type AuthorizationStatus = 'authorized' | 'captured' | 'voided' | 'refunded' | 'expired';
export type AnomalyKind = 'amount_spike' | 'new_merchant' | 'velocity_burst' | 'off_hours' | 'repeated_declines';
export type RuleResult = 'pass' | 'fail' | 'skipped' | 'review';

export interface AllowedHours {
  start: number; // 0-23, organisation timezone
  end: number; // 0-24
  days: number[]; // 0 = Sunday
}

export interface MandateRules {
  purpose: string;
  merchantIds: number[];
  categoryCodes: string[];
  countries: string[];
  perTxnCapPaise: number;
  dailyCapPaise: number;
  weeklyCapPaise: number;
  monthlyCapPaise: number;
  totalCeilingPaise: number;
  currency: string;
  startsAt: string;
  expiresAt: string;
  allowedHours: AllowedHours | null;
  approvalThresholdPaise: number;
  instrumentId: number | null;
}

export interface MerchantRef {
  id: number;
  name: string;
  categoryCode: string;
  country: string;
  denied?: boolean;
}

export interface SpendRequestInput {
  mandateId: number;
  merchantId: number;
  amountPaise: number;
  currency: string;
  purpose: string;
  cart?: Array<{ description: string; amountPaise: number }>;
}

export interface UsageWindow {
  dailyPaise: number;
  weeklyPaise: number;
  monthlyPaise: number;
  totalPaise: number;
}

export interface RiskAssessment {
  score: number;
  signals: Array<{ code: string; label: string; points: number }>;
}

export interface PolicyAgent {
  id: number;
  status: AgentStatus;
  environment: Environment;
}

export interface PolicyMandate {
  status: MandateStatus;
  signedAt: string | null;
  rules: MandateRules;
}

export interface RuleEvaluation {
  rule: string;
  label: string;
  input: string;
  limit: string;
  result: RuleResult;
  message: string;
}

export interface PolicyResult {
  outcome: DecisionOutcome;
  rules: RuleEvaluation[];
  primaryReason: string;
  riskScore: number;
  riskSignals: RiskAssessment['signals'];
}

export interface ReceiptLine {
  rule: string;
  label: string;
  result: RuleResult;
  message: string;
}
