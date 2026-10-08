import { z } from "zod";

export const rosterPersonSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    college: z.string().trim().min(2).max(200),
  })
  .strict();
export const groupRosterSchema = z.object({
  delegateId: z.string(),
  version: z.number().int(),
  count: z.number().int().min(2).max(100),
  paymentStatus: z.string(),
  bookingName: z.string(),
  members: z.array(
    rosterPersonSchema.extend({
      id: z.string().uuid(),
      position: z.number().int(),
      status: z.enum(["draft", "approved", "revoked"]),
      delegateId: z.string().nullable(),
      passToken: z.string().uuid().nullable(),
    }),
  ),
});
export type GroupRoster = z.infer<typeof groupRosterSchema>;
