import { z } from "zod";
import type { AdminPage } from "./admin-records";

export const accountDetailsSchema = z.object({
  id: z.string().uuid(),
  profileComplete: z.boolean(),
  fullName: z.string().nullable(),
  college: z.string().nullable(),
  yearOfStudy: z.string().nullable(),
  city: z.string().nullable(),
  phone: z.string().nullable(),
  registrationCount: z.number().int().nonnegative(),
  confirmedCount: z.number().int().nonnegative(),
  pendingCount: z.number().int().nonnegative(),
});

export type AdminAccountDetails = z.infer<typeof accountDetailsSchema>;
export type AdminAccount = AdminAccountDetails & {
  email: string | null;
  emailVerified: boolean;
  createdAt: string;
  lastSignInAt: string | null;
};

type AuthAccount = {
  id: string;
  email?: string;
  email_confirmed_at?: string;
  created_at: string;
  last_sign_in_at?: string;
  user_metadata?: Record<string, unknown>;
};

/** Explicit allowlist: never serialize whole Auth User objects to the browser. */
export async function readAdminAccountPage(
  input: { page: number; pageSize: number },
  dependencies: {
    listUsers: (page: number, perPage: number) => Promise<{ users: AuthAccount[]; total: number }>;
    details: (ids: string[]) => Promise<unknown>;
  },
): Promise<AdminPage<AdminAccount>> {
  if (
    !Number.isInteger(input.page) ||
    input.page < 1 ||
    input.page > 40000 ||
    !Number.isInteger(input.pageSize) ||
    input.pageSize < 1 ||
    input.pageSize > 100
  )
    throw new Error("Invalid account page.");
  const { users, total } = await dependencies.listUsers(input.page, input.pageSize);
  if (!Number.isSafeInteger(total) || total < 0 || users.length > input.pageSize)
    throw new Error("Invalid account count.");
  const details = users.length
    ? z.array(accountDetailsSchema).parse(await dependencies.details(users.map((user) => user.id)))
    : [];
  const byId = new Map(details.map((row) => [row.id, row]));
  const records = users.map((user): AdminAccount => {
    const row = byId.get(user.id);
    // Missing query results must not be silently mislabelled as an incomplete profile.
    if (!row) throw new Error("Account details could not be loaded.");
    const name = user.user_metadata?.full_name ?? user.user_metadata?.name;
    return {
      ...row,
      fullName: row.fullName || (typeof name === "string" ? name.slice(0, 120) : null),
      email: user.email ?? null,
      emailVerified: Boolean(user.email_confirmed_at),
      createdAt: user.created_at,
      lastSignInAt: user.last_sign_in_at ?? null,
    };
  });
  return { records, total, ...input };
}
