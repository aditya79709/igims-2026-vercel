# CEREBREXIA database safety and recovery

## What is actually ready

Latest release check: the three Check-in Team migrations were applied and the website was published on 9 September 2026. The latest verified encrypted snapshot is `/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-09-09T12-23-04-632Z-oHVOBh/`, including the new check-in schema. Verification completed at 12:23:26 UTC. Export, checksum, full encrypted-stream authentication and archive reading passed; this is not a full live-data restore rehearsal. **163 tests** and TypeScript passed. Older snapshots below were retained, not overwritten. No plan purchase, Google Drive upload or automatic schedule was activated. See [the release record](checkin-team-release-2026-09-09.md).

Checked on 9 September 2026. Production project: `yjlcqepuhhqxafuykbbz`, Mumbai, Supabase Postgres 17.6. The connected organisation reports **Free**. No plan was purchased or changed.

- A read-only live logical database export was encrypted directly with **age** and saved outside the website repository. No plaintext live SQL dump was written to disk.
- Original pre-migration backup directory (retained): `/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-09-09T07-40-52-847Z-472MKo/`.
- Archive: `database.dump.age` (764,717 bytes), with `manifest.json` and `verification.json`.
- Completed verification at **2026-09-09 07:41:11 UTC / 13:11:11 IST**: checksum matched, the complete encrypted stream authenticated, and PostgreSQL could read its archive catalogue. All 17 application tables were present in the catalogue.
- Encryption recovery identity: `/Users/aditya/.cerebrexia-recovery/2026.identity`. This is a **secret**, not a login password. It was generated locally, not printed or stored in the repository. Its `.recipient` companion is the public encryption recipient.
- The backup directory is owner-only (700); the identity and backup files are owner-only (600).
- A separate **synthetic** recovery drill restored 28 tables into a fresh isolated local database. All tested table values, Delegate IDs, QR references, outbox rows, consumed admissions and RLS settings matched. A used pass still returned `already_used` after restoration. Anonymous access stayed denied. Wrong keys, tampering and export failures were rejected.
- Drill evidence: `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-recovery-drill-4MU3sn/`. This was not a restore of the real production project. The application suite passed 162 tests; TypeScript also passed.
- Source and deployment ignores now exclude database archives and recovery identities. Backup tooling is operator-only and is not part of the frontend or a public API.

**Not yet ready:** automatic scheduling, Google Drive/off-site upload, PITR, a full hosted Supabase restore rehearsal, organisation recovery-key custody, or a documented measured production recovery time. A manual snapshot does not protect transactions created after that snapshot. No one can promise zero data loss from this setup.

## Current safety findings

The live read-only inventory found 8 Auth users, 16 registration rows and no Storage API objects. Counts can change after this check. All 17 application-owned `public` tables have forced RLS enabled. Provider-managed `auth`/`storage` tables were not modified.

Supabase security advisors reported no ERROR finding, 15 informational no-policy notices for intentionally server-only tables, and one WARN: leaked-password protection is disabled for Supabase Auth. Do not add public policies simply to hide those informational notices. See [the RLS advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) and [password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Supabase Auth's setting does not automatically protect the separate custom check-in usernames/passwords.

Paid/refunded registrations already cannot be deleted through the normal admin delete action. Pending/failed drafts can still be permanently deleted after confirmation; this is not a recycle bin. Retention and any future archive/recycle-bin feature require an explicit policy. Do not use permanent deletion to troubleshoot an unresolved payment.

The original snapshots preceded the Check-in Team migrations. Those migrations are now installed and included in the latest 12:23 UTC snapshot. Their ten new tables have forced RLS and restricted grants, verified during rollout; all 16 existing registration records were preserved. The website is published, but entry recording remains disabled pending team setup and a real-device test.

## Coverage and limits

| Data | Recovery approach |
| --- | --- |
| Registrations, profiles, coupons, payment references, sponsors, audit logs and email outbox | Included in the single-database logical snapshot |
| Auth database rows and migration history | Included in the database dump; Supabase Auth service configuration is separate |
| Check-in team, member passes and admission history | Included in the latest post-migration snapshot and future complete database snapshots |
| Policies, constraints, triggers and grants | Included; restored against an appropriately configured target |
| Supabase Storage images/files | **Not** included by database backups; currently no Storage objects were found |
| Website code, public images/video, Edge Function source and deployment settings | Separate organisation-owned source/asset backup and release records |
| Google OAuth, domain/DNS, Vercel/Supabase/Razorpay/Resend settings | Separate configuration inventory and account recovery access |
| Cluster roles/passwords, Vault/root encryption keys and external provider secrets | Not supplied by this archive; use the official Supabase restore process and a separate secrets vault |

The actual export used PostgreSQL client 18.6 against server 17.6. A restore onto an older major version than the client is not guaranteed; choose a compatible destination and inspect the dump before a hosted rehearsal. Prefer a matching maintained client major version for future production exports. Managed schemas/extensions and encrypted Auth/Vault fields require Supabase's documented recovery steps; this archive alone is not a one-click clone of every hosted service.

## Recommended protection layers

1. **Supabase platform recovery.** Paid plans provide accessible daily backups; PITR is a separate paid option with finer restore points. Vercel hosting upgrades do not enable these Supabase features. Confirm current pricing/compute requirements before purchase. Daily snapshots can lose changes since the previous snapshot; for busy paid registration and event entry, target an explicitly agreed recovery window and enable suitably frequent protection.
2. **Independent encrypted copy.** Keep the `.age` archive, manifest and verification record in a private organisation-owned Google Drive folder or another approved off-site store. Use two-step verification, restricted sharing and named recovery owners. Do not use public links. Google Drive is not automatically an immutable backup; deletion or account compromise can still affect it. Retain dated copies rather than replacing one file repeatedly.
3. **Separate recovery key.** Keep a second copy of the identity in an organisation password manager or encrypted offline medium, accessible to designated recovery owners. Do not upload the identity into the same Drive folder as the backup. If the Mac fails and it held the only key, an off-site encrypted archive cannot be decrypted.
4. **Automatic jobs and failure alerts.** Run backup jobs on a trusted always-on operator/CI machine, not through a website request. A Mac-only job cannot run while the Mac is off. Agree frequency and retention, alert on failure or an overdue snapshot, and verify uploaded checksums. No job or alert schedule was activated by this task.
5. **Restore practice.** Run an isolated hosted recovery rehearsal before opening sales and after substantial schema changes. Record restored counts and successful Auth, payment reconciliation, email-idempotency and QR checks. Keep test mail and payment outputs disabled.

## Repeat an encrypted export on this Mac

**Simplest option:** double-click `/Users/aditya/Project/Create Cerebrexia Backup.command`, leave the Terminal window open, and wait for **BACKUP SAVED AND VERIFIED**. This performs a manual backup and verification; it does not upload files or install an automatic schedule.

A read-only freshness check is available with:

```sh
node /Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/run-backup.mjs --status
```

It checks the latest matching project's completed archive and checksum, and flags missing/corrupt/overdue/future-dated snapshots. Its default 26-hour threshold is only a manual daily-backup reminder, not a sufficient recovery target during busy event sales. Status is explicitly **recent-local-snapshot**, not "all data safe"; it does not assert an off-site copy or continuous backup exists. Exit code 2 indicates a failed freshness/integrity check. No scheduled monitor was activated.

Tools were downloaded from the official Postgres.app and age release repositories into `/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/`, outside the application. These paths are local tooling, not a production dependency. Do not open or start the Postgres.app GUI to perform a backup.

From the repository directory, set tool paths (no secret values below):

```sh
export BACKUP_AGE_BIN=/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/age/age
export BACKUP_AGE_KEYGEN_BIN=/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/age/age-keygen
export BACKUP_PG_DUMP_BIN=/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/Postgres.app/Contents/Versions/18/bin/pg_dump
export BACKUP_PG_RESTORE_BIN=/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/Postgres.app/Contents/Versions/18/bin/pg_restore
export BACKUP_PSQL_BIN=/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/Postgres.app/Contents/Versions/18/bin/psql
export BACKUP_CA_FILE=/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/supabase-ca.crt
```

The CA certificate URL was checked against Supabase Studio's own configuration. TLS verification remains `verify-full`. Never bypass certificate validation to make a backup succeed. The metadata query explicitly starts a read-only transaction; `pg_dump` uses its own read-only consistent snapshot. Startup `PGOPTIONS` alone is not assumed to survive a connection pooler.

```sh
node scripts/database-backup.mjs backup \
  --output /Users/aditya/Project/Cerebrexia-Database-Backups \
  --recipient-file /Users/aditya/.cerebrexia-recovery/2026.identity.recipient \
  --project yjlcqepuhhqxafuykbbz \
  --env-file .vercel/.env.production.local
```

This reads the existing private connection configuration without printing it or passing passwords as command-line arguments. It uses the direct/session connection, not transaction-pooling port 6543. Never commit the environment file. A dedicated secret-managed backup connection should replace this local environment file on a future scheduled runner.

Then verify the exact dated directory printed by the backup command:

```sh
node scripts/database-backup.mjs verify \
  --backup /Users/aditya/Project/Cerebrexia-Database-Backups/EXACT-DATED-DIRECTORY \
  --identity /Users/aditya/.cerebrexia-recovery/2026.identity
```

Do not run `init-key` again for the existing identity. If rotating keys deliberately, retain old recovery keys for archives encrypted to them. Incomplete `.partial` files without a completed manifest are not backups. The script never deletes old backups automatically. Keep the full dated folder; upload only after verification succeeds.

## Incident recovery procedure

1. Identify whether the failure is the frontend, database, account compromise or payment provider. A Vercel deployment rollback restores application code, **not** lost database rows.
2. Preserve the latest accessible state and logs. Stop new checkout/check-in writes as appropriate. Do not mark a payment successful, issue a QR or allow entry on the frontend while the database is unreachable. An uncertain payment must be reconciled before asking the person to pay again.
3. Pick the latest verified snapshot or provider recovery point from before the incident. Note its timestamp and the transactions that may be missing. Keep the original project intact while possible.
4. Recover to a separate isolated Supabase project using the official process. Obtain approval for costs and any destructive action. Review archived SQL before execution. Keep outbound email, webhook delivery and scheduled jobs disabled during the rehearsal. Restoring an outbox can otherwise send old messages again.
5. Verify users/profiles, registrations, payment references, coupon usage, stable Delegate IDs/QR tokens, revoked passes, admission history, permissions and group assignments. Revoke restored stale login sessions where appropriate; do not re-enable disabled team accounts accidentally.
6. Reconcile Razorpay settlements and verified webhooks after the recovery point. Preserve idempotency and provider references: do not charge again or blindly replay mail. Gate entries after the recovery point also need reconciliation, because an older snapshot may not remember those admissions.
7. Reconfigure provider secrets, Auth/Google callbacks, Storage objects, scheduled work and root encryption keys as required. Only repoint the website once the restored stack is verified.
8. Record the incident, data-loss window and recovery time. Verify new backups and restore normal operations deliberately.

There is deliberately no public "restore database" button and no production restore command in the new tooling.

## Sources

- [Supabase backups, retention, PITR and Storage exclusions](https://supabase.com/docs/guides/platform/backups)
- [Supabase CLI backup and restore, including managed schemas and encryption-key considerations](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [PostgreSQL pg_dump: consistency, archive format, roles and version compatibility](https://www.postgresql.org/docs/current/app-pgdump.html)
- [Supabase TLS verification](https://supabase.com/docs/guides/platform/ssl-enforcement)
- [age encryption and recovery identities](https://github.com/FiloSottile/age)
