/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');
export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128, 'Use at most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password') });
export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: emailSchema,
  password: passwordSchema,
  organisation: z.string().trim().min(2, 'Enter your organisation').max(80),
});
export const forgotSchema = z.object({ email: emailSchema });
export const resetSchema = z.object({ token: z.string().min(10), password: passwordSchema });

export const hoursSchema = z.object({
  start: z.number().int().min(0).max(23),
  end: z.number().int().min(1).max(24),
  days: z.array(z.number().int().min(0).max(6)).min(1),
});

export const mandateRulesSchema = z.object({
  purpose: z.string().trim().min(3, 'Describe the purpose').max(200),
  merchantIds: z.array(z.number().int().positive()).max(60),
  categoryCodes: z.array(z.string().min(1)).max(20),
  countries: z.array(z.string().length(2)).max(20),
  perTxnCapPaise: z.number().int().positive().max(9999999999),
  dailyCapPaise: z.number().int().positive().max(9999999999),
  weeklyCapPaise: z.number().int().positive().max(9999999999),
  monthlyCapPaise: z.number().int().positive().max(9999999999),
  totalCeilingPaise: z.number().int().positive().max(9999999999),
  currency: z.string().length(3),
  startsAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  allowedHours: hoursSchema.nullable(),
  approvalThresholdPaise: z.number().int().nonnegative().max(9999999999),
  instrumentId: z.number().int().positive().nullable(),
});

export const agentSchema = z.object({
  name: z.string().trim().min(2).max(60),
  operator: z.string().trim().min(2).max(80),
  purpose: z.string().trim().min(3).max(200),
  environment: z.enum(['test', 'live']),
  riskTier: z.enum(['low', 'medium', 'high']),
  contact: z.string().trim().max(120).optional().default(''),
  publicKeyJwk: z.string().optional(),
});

export const spendRequestSchema = z.object({
  mandateId: z.number().int().positive(),
  merchantId: z.number().int().positive(),
  amountPaise: z.number().int().positive(),
  currency: z.string().length(3).default('INR'),
  purpose: z.string().trim().min(3).max(200),
  cart: z
    .array(z.object({ description: z.string().min(1).max(120), amountPaise: z.number().int().positive() }))
    .max(40)
    .optional(),
  nonce: z.string().min(8).max(80).optional(),
  timestamp: z.string().datetime().optional(),
  signature: z.string().optional(),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export const approvalActionSchema = z.object({
  action: z.enum(['approve', 'decline']),
  reason: z.string().trim().max(300).optional(),
  password: z.string().optional(),
});

export const freezeSchema = z.object({ reason: z.string().trim().min(3).max(200), password: z.string().optional() });

export const webhookSchema = z.object({
  url: z.string().url(),
  events: z.array(z.enum(['decision', 'approval', 'freeze', 'expiry'])).min(1),
});

export const inviteSchema = z.object({
  email: emailSchema,
  role: z.enum(['owner', 'finance_admin', 'approver', 'developer', 'auditor']),
  approvalLimitPaise: z.number().int().nonnegative().default(0),
});

export const fundSchema = z.object({ amountPaise: z.number().int().positive(), note: z.string().max(200).optional() });

export type LoginInput = z.infer<typeof loginSchema>;
export type MandateRulesInput = z.infer<typeof mandateRulesSchema>;
export type SpendRequestPayload = z.infer<typeof spendRequestSchema>;
