import { z } from "zod";

// Reference shape produced by the extension's makeRef() (lib.js):
// RL- plus 4 chars from an unambiguous alphabet (no 0/O/1/I/L).
export const REF_PATTERN = /^RL-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

const phone = z
  .string()
  .trim()
  .min(7)
  .max(24)
  .regex(/^\+?[\d\s().-]+$/, "must be a phone number")
  .refine((v) => {
    const digits = v.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "must have 7-15 digits");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const isoDate = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "must be an ISO date-time");

export const createReceiptSchema = z.object({
  ref: z.string().trim().regex(REF_PATTERN, "ref must look like RL-XXXX"),
  kind: z.enum(["scheduled", "call-now"]),
  callerName: optionalText(80),
  callerMobile: phone.optional(),
  recipientNumber: phone,
  recipientLabel: optionalText(80),
  scheduledFor: isoDate,
  reason: optionalText(60),
  detail: optionalText(500),
  host: optionalText(253),
});

export type CreateReceiptInput = z.infer<typeof createReceiptSchema>;

export const actionSchema = z.object({
  t: z.string().min(20).max(200),
  action: z.enum(["confirm", "reschedule", "cancel", "edit"]),
  scheduledFor: isoDate.optional(),
  reason: optionalText(500), // cancel reason, or edited reason
  detail: z.string().trim().max(500).optional(), // may be "" to clear
  callerMobile: phone.optional(),
});

export type ActionInput = z.infer<typeof actionSchema>;

/** Sanity window for a scheduled time: not long past, not absurdly future. */
export function validateScheduledFor(
  scheduledFor: Date,
  now: Date,
  opts: { requireFuture?: boolean } = {},
): string | null {
  const t = scheduledFor.getTime();
  const twoYears = now.getTime() + 2 * 365 * 24 * 60 * 60 * 1000;
  if (t > twoYears) return "scheduledFor is more than 2 years away";
  if (opts.requireFuture && t <= now.getTime()) return "scheduledFor must be in the future";
  if (!opts.requireFuture && t < now.getTime() - 24 * 60 * 60 * 1000) {
    return "scheduledFor is more than a day in the past";
  }
  return null;
}
