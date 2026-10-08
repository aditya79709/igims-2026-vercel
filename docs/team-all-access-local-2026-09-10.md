# All-day/all-event coordinator access — local review

Status: published to Supabase and Vercel on 10 September 2026. See `team-all-access-production-2026-09-10.md` for deployment, verification and remaining activation prerequisites. Existing live accounts, passwords and assignments are untouched. Production recording remains closed.

## Admin workflow

1. Team & Entry → Team Logins → choose the person's account.
2. In Allowed event/day, choose one item or a shortcut: All 3 festival days, All published events, All days & events.
3. Enter the gate name, e.g. Main Gate.
4. Review the scope and confirm. Existing grants are preserved. New future events are not automatically included.
5. Ask the coordinator to refresh the scanner. They select the current entry they are managing, not “everything”, before starting the camera.

Current catalogue: 3 days + 65 events = 68 explicit grants for one gate. These are scanner permissions only. Attendee entitlements, payment checks, duplicate prevention and admin authorization do not change. Permissions can be removed individually; the long list is collapsible.

## Implementation and safety

- Server validates the admin session, request origin and rate limit before expanding a scope using the server's published event catalogue. Caller-supplied permission arrays and wildcards are rejected.
- Migration `20260910173445_staff_bulk_gate_assignments.sql` replaces the existing service-only `admin_manage_staff` implementation. It writes explicit grants and audit data in one short, locked transaction. The filename was aligned with the hosted migration version after applying through Supabase.
- Repeated grants do not duplicate rows. Invalid input rolls back the entire operation. The old 30-assignment limit is replaced with a bounded 200 distinct event/gate assignments per account to accommodate the current full catalogue. Inactive accounts cannot receive grants.
- No new public tables, no security-definer functions, no weakening of RLS or browser role permissions.
- Existing revoke, account-disable and password-reset operations remain supported. Admission history is never deleted.

## Checks

13 focused tests passed, including actual-catalogue bulk grants, atomic failures, idempotence, bounded capacity, audit entries, inactive accounts, anonymous/customer rejection and no unpaid/wrong-event admission bypass. TypeScript check passed. Local browser preview rendered without runtime errors or horizontal overflow at phone 390px, tablet 820px and laptop 1440px widths. Confirmation and preview-only save protection were exercised.

## Preview and publishing

Local preview: http://127.0.0.1:8083/cerebrexia-ops?preview=dashboard → Team & Entry.
The preview uses a fictional account and intentionally disables saving real permissions.

Publishing completed after a fresh verified encrypted backup, hosted RPC permission checks and rollback-only database tests. The database migration was applied before the matching application. This feature does not by itself open production recording; finish the controlled real-phone test and intended gate setup separately.
