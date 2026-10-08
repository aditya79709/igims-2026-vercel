// Operator-only recovery tooling. Never import this into the website or run in Vercel.
// Uses standard age encryption, not an application-specific cryptographic format.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rename,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { pipeline } from "node:stream/promises";
import { Writable } from "node:stream";

const repo = fileURLToPath(new URL("../", import.meta.url));
const within = (child, parent) => child === parent || child.startsWith(parent + sep);
const tools = () => ({
  age: process.env.BACKUP_AGE_BIN || "age",
  keygen: process.env.BACKUP_AGE_KEYGEN_BIN || "age-keygen",
  dump: process.env.BACKUP_PG_DUMP_BIN || "pg_dump",
  restore: process.env.BACKUP_PG_RESTORE_BIN || "pg_restore",
  psql: process.env.BACKUP_PSQL_BIN || "psql",
});

export async function privateDirectory(path) {
  if (!path || !isAbsolute(path)) throw new Error("Use an absolute, private backup directory.");
  const canonicalRepo = await realpath(repo);
  const resolved = resolve(path);
  // Resolve the closest existing ancestor before creating anything (including symlinks).
  let ancestor = resolved;
  while (true) {
    try {
      await lstat(ancestor);
      break;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      ancestor = dirname(ancestor);
    }
  }
  const physical = resolve(await realpath(ancestor), relative(ancestor, resolved));
  if (within(physical, canonicalRepo) || physical === "/" || physical === homedir())
    throw new Error(
      "Backups and recovery keys must be outside the website repository, in a dedicated folder.",
    );
  await mkdir(resolved, { recursive: true, mode: 0o700 });
  const info = await lstat(resolved);
  if (!info.isDirectory() || info.isSymbolicLink() || (info.mode & 0o077) !== 0)
    throw new Error("Use a private directory with permissions 700, not a symlink.");
  return realpath(resolved);
}

async function privateIdentity(path) {
  const info = await lstat(path);
  if (!info.isFile() || info.isSymbolicLink() || (info.mode & 0o077) !== 0)
    throw new Error("Recovery identity must be a private file (permissions 600), not a symlink.");
  if (within(await realpath(path), await realpath(repo)))
    throw new Error("Keep recovery keys outside the website repository.");
}

export function connectionEnvironment(raw, project, allowLocal = false) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Missing or invalid database connection configuration.");
  }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  const user = decodeURIComponent(url.username);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("Expected a PostgreSQL URL.");
  if (local) {
    if (!allowLocal) throw new Error("Local database access requires --local-test.");
  } else {
    if (!/^[a-z]{20}$/.test(project || ""))
      throw new Error("Provide the exact Supabase project reference.");
    const direct = url.hostname === `db.${project}.supabase.co` && user === "postgres";
    const pooler =
      /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) && user === `postgres.${project}`;
    if ((!direct && !pooler) || (url.port && url.port !== "5432") || url.pathname !== "/postgres")
      throw new Error(
        "Connection does not match the selected project or is not a direct/session-mode connection.",
      );
    if (!url.password) throw new Error("Database password is missing.");
  }
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("PG")),
  );
  return {
    ...env,
    PGHOST: url.hostname.replace(/^\[|\]$/g, ""),
    PGPORT: url.port || "5432",
    PGUSER: user,
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGSSLMODE: local ? "disable" : "verify-full",
    ...(local ? {} : { PGSSLROOTCERT: process.env.BACKUP_CA_FILE || "system" }),
    PGCONNECT_TIMEOUT: "15",
    PGAPPNAME: "cerebrexia-encrypted-backup",
    // Defense in depth; poolers may ignore startup options. Metadata explicitly
    // uses BEGIN READ ONLY below; pg_dump opens its own read-only snapshot.
    PGOPTIONS:
      "-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=5000",
  };
}

function child(binary, args, env = process.env) {
  const command = spawn(binary, args, { env, stdio: ["pipe", "pipe", "pipe"] });
  // Do not print provider stderr: it may contain data, credentials or SQL values.
  command.stderr.resume();
  const timer = setTimeout(() => command.kill("SIGKILL"), 180000);
  const done = new Promise((res, rej) => {
    command.once("error", () =>
      rej(new Error("Required backup tool could not start. Check configured tool paths.")),
    );
    command.once("close", (code) =>
      code === 0
        ? res()
        : rej(new Error(`Backup subprocess failed (exit ${code}); no backup is marked complete.`)),
    );
  }).finally(() => clearTimeout(timer));
  done.catch(() => {}); // Attached immediately, including while another pipeline is draining.
  return { command, done };
}

async function capture(binary, args, env) {
  const { command, done } = child(binary, args, env);
  command.stdin.end();
  let text = "";
  for await (const chunk of command.stdout) {
    text += chunk;
    if (text.length > 2_000_000) {
      command.kill();
      throw new Error("Unexpected backup metadata size.");
    }
  }
  await done;
  return text.trim();
}

async function sha256(file) {
  const hash = createHash("sha256");
  let bytes = 0;
  for await (const chunk of createReadStream(file)) {
    bytes += chunk.length;
    hash.update(chunk);
  }
  return { sha256: hash.digest("hex"), bytes };
}

export async function initializeIdentity(identity) {
  if (!identity || !isAbsolute(identity))
    throw new Error("Provide an absolute --identity path outside the repository.");
  await privateDirectory(dirname(identity));
  const { command, done } = child(tools().keygen, []);
  command.stdin.end();
  try {
    await Promise.all([
      done,
      pipeline(
        command.stdout,
        createWriteStream(identity, { flags: "wx", mode: 0o600, flush: true }),
      ),
    ]);
  } finally {
    command.kill();
  }
  const publicKey = await capture(tools().keygen, ["-y", identity]);
  await writeFile(identity + ".recipient", publicKey + "\n", { flag: "wx", mode: 0o600 });
  return {
    identity,
    recipientFile: identity + ".recipient",
    note: "Keep the identity separate from backup uploads. Never share it in chat.",
  };
}

export async function createBackup({ output, recipientFile, project, envFile, localTest = false }) {
  const dir = await privateDirectory(output);
  const config = envFile ? parseEnv(await readFile(envFile, "utf8")) : process.env;
  const env = connectionEnvironment(
    config.BACKUP_DATABASE_URL || config.STORAGE_POSTGRES_URL_NON_POOLING,
    project,
    localTest,
  );
  const recipient = (await readFile(recipientFile, "utf8")).trim();
  if (!/^age1[0-9a-z]{58}$/.test(recipient))
    throw new Error("Provide one valid age public recipient, not a private identity.");
  const meta = JSON.parse(
    await capture(
      tools().psql,
      [
        "-X",
        "-q",
        "-A",
        "-t",
        "-w",
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        `begin read only; select json_build_object('serverVersion',current_setting('server_version'),
      'readOnly',current_setting('transaction_read_only'),
      'publicTables',(select json_agg(tablename order by tablename) from pg_tables where schemaname='public'),
      'schemaNames',(select json_agg(nspname order by nspname) from pg_namespace where nspname not like 'pg_%' and nspname<>'information_schema')); commit;`,
      ],
      env,
    ),
  );
  if (meta.readOnly !== "on") throw new Error("Read-only backup session could not be verified.");
  const startedAt = new Date().toISOString();
  const folder = await mkdtemp(join(dir, `cerebrexia-${startedAt.replaceAll(/[:.]/g, "-")}-`));
  const encrypted = join(folder, "database.dump.age");
  const dump = child(
    tools().dump,
    ["--format=custom", "--no-password", "--lock-wait-timeout=5000"],
    env,
  );
  const encryption = child(tools().age, ["--encrypt", "--recipient", recipient]);
  dump.command.stdin.end();
  try {
    await Promise.all([
      dump.done,
      encryption.done,
      pipeline(dump.command.stdout, encryption.command.stdin),
      pipeline(
        encryption.command.stdout,
        createWriteStream(encrypted + ".partial", { flags: "wx", mode: 0o600, flush: true }),
      ),
    ]);
    await rename(encrypted + ".partial", encrypted);
    const digest = await sha256(encrypted);
    if (digest.bytes < 256) throw new Error("Backup is unexpectedly empty.");
    const manifest = {
      version: 1,
      status: "encrypted-export-complete",
      project: localTest ? "synthetic-local-test" : project,
      startedAt,
      completedAt: new Date().toISOString(),
      archive: "database.dump.age",
      ...digest,
      format: "pg_dump custom + age",
      metadata: meta,
      coverage:
        "Single-database logical snapshot: schema, table data, sequences, database policies and grants.",
      exclusions: [
        "Storage API file contents",
        "Cluster roles/passwords",
        "Provider settings and API secrets",
        "Vault/root encryption keys",
        "Website source/assets and external providers",
      ],
      recoveryDrill: "not-yet-run-for-this-export",
      offsiteCopy: "not-uploaded",
      automaticSchedule: "not-configured",
    };
    await writeFile(join(folder, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    return {
      folder,
      status: manifest.status,
      bytes: digest.bytes,
      offsiteCopy: manifest.offsiteCopy,
    };
  } finally {
    dump.command.kill();
    encryption.command.kill();
  }
}

export async function verifyBackup({ backup, identity }) {
  await privateIdentity(identity);
  const folder = await realpath(backup);
  if (within(await realpath(identity), folder))
    throw new Error("Recovery key must not be kept with the backup.");
  const manifest = JSON.parse(await readFile(join(folder, "manifest.json"), "utf8"));
  if (
    manifest.version !== 1 ||
    manifest.archive !== "database.dump.age" ||
    manifest.status !== "encrypted-export-complete"
  )
    throw new Error("Missing or invalid completed-backup manifest.");
  const file = join(folder, manifest.archive);
  const info = await lstat(file);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error("Invalid backup archive.");
  const digest = await sha256(file);
  if (digest.sha256 !== manifest.sha256 || digest.bytes !== manifest.bytes)
    throw new Error("Backup checksum mismatch. Do not restore.");
  // First authenticate the WHOLE encrypted stream. pg_restore --list alone may stop early.
  const auth = child(tools().age, ["--decrypt", "--identity", identity, file]);
  auth.command.stdin.end();
  let bytes = 0;
  try {
    await Promise.all([
      auth.done,
      pipeline(
        auth.command.stdout,
        new Writable({
          write(chunk, _, next) {
            bytes += chunk.length;
            next();
          },
        }),
      ),
    ]);
  } finally {
    auth.command.kill();
  }
  if (bytes < 5) throw new Error("Decrypted backup is empty.");
  // TOC validation is not a restore drill. It deliberately never opens a database.
  const decrypt = child(tools().age, ["--decrypt", "--identity", identity, file]);
  const inspect = child(tools().restore, ["--list"]);
  decrypt.command.stdin.end();
  let toc = "";
  inspect.command.stdout.on("data", (chunk) => {
    toc += chunk;
  });
  // pg_restore may close its input after reading the TOC. Full authentication was done above.
  try {
    await Promise.all([
      inspect.done,
      pipeline(decrypt.command.stdout, inspect.command.stdin).catch((error) => {
        if (error.code !== "EPIPE" && error.code !== "ERR_STREAM_PREMATURE_CLOSE") throw error;
      }),
    ]);
    for (const name of manifest.metadata.publicTables || []) {
      if (!toc.includes(` TABLE DATA public ${name} `))
        throw new Error("A public table is missing from the archive TOC.");
    }
    if (manifest.metadata.schemaNames?.includes("auth") && !toc.includes(" TABLE DATA auth users "))
      throw new Error("Auth users are missing from the archive TOC.");
    const result = {
      verifiedAt: new Date().toISOString(),
      encryptionAuthenticated: true,
      checksumMatched: true,
      archiveReadable: true,
      fullRestoreDrill: false,
    };
    await writeFile(join(folder, "verification.json"), JSON.stringify(result, null, 2) + "\n", {
      mode: 0o600,
    });
    return result;
  } finally {
    decrypt.command.kill();
    inspect.command.kill();
  }
}

// Read-only freshness check. A recent snapshot is not continuous recovery or an off-site backup.
export async function backupStatus({ output, project, maxHours = 26, now = Date.now() }) {
  if (!Number.isFinite(maxHours) || maxHours <= 0 || maxHours > 8760)
    throw new Error("Use a positive backup age limit, at most 8760 hours.");
  const folder = await realpath(output);
  const completed = [];
  let incomplete = 0;
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith("cerebrexia-")) continue;
    try {
      const path = join(folder, entry.name);
      const m = JSON.parse(await readFile(join(path, "manifest.json"), "utf8"));
      if (m.project !== project) continue;
      const time = Date.parse(m.startedAt);
      if (
        m.version !== 1 ||
        m.status !== "encrypted-export-complete" ||
        m.archive !== "database.dump.age" ||
        !Number.isFinite(time)
      )
        throw new Error("incomplete");
      completed.push({ path, manifest: m, time });
    } catch {
      incomplete++;
    }
  }
  completed.sort((a, b) => b.time - a.time);
  const newest = completed[0];
  if (!newest)
    return { status: "missing", ok: false, incomplete, automaticSchedule: "not-configured" };
  const ageHours = (now - newest.time) / 3600000;
  let integrity = false;
  try {
    const path = join(newest.path, "database.dump.age");
    const info = await lstat(path);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error("invalid file");
    const digest = await sha256(path);
    integrity = digest.bytes === newest.manifest.bytes && digest.sha256 === newest.manifest.sha256;
  } catch {
    /* Missing/unreadable archives must report failure. */
  }
  const status = !integrity
    ? "corrupt-or-missing"
    : ageHours < 0
      ? "invalid-timestamp"
      : ageHours > maxHours
        ? "overdue"
        : "recent-local-snapshot";
  return {
    status,
    ok: status === "recent-local-snapshot",
    folder: newest.path,
    ageHours: Math.round(ageHours * 100) / 100,
    snapshotStartedAt: newest.manifest.startedAt,
    maxHours,
    checksumMatched: integrity,
    incomplete,
    encryptionAuthenticatedThisCheck: false,
    fullHostedRestoreDrill: false,
    automaticSchedule: "not-configured",
    offsiteCopy: "not-verified",
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: Object.fromEntries(
        ["identity", "output", "recipient-file", "project", "env-file", "backup", "max-hours"]
          .map((key) => [key, { type: "string" }])
          .concat([["local-test", { type: "boolean", default: false }]]),
      ),
    });
    const mode = positionals[0];
    let result;
    if (mode === "init-key") result = await initializeIdentity(values.identity);
    else if (mode === "backup")
      result = await createBackup({
        output: values.output,
        recipientFile: values["recipient-file"],
        project: values.project,
        envFile: values["env-file"],
        localTest: values["local-test"],
      });
    else if (mode === "verify")
      result = await verifyBackup({ backup: values.backup, identity: values.identity });
    else if (mode === "status") {
      result = await backupStatus({
        output: values.output,
        project: values.project,
        maxHours: values["max-hours"] ? Number(values["max-hours"]) : 26,
      });
      if (!result.ok) process.exitCode = 2;
    } else
      throw new Error(
        "Use init-key --identity PATH; backup --output DIR --recipient-file PATH --project REF --env-file PATH; verify --backup DIR --identity PATH; or status --output DIR --project REF [--max-hours 26]. This tool has no production restore command.",
      );
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    // Never serialize subprocess errors or environment values.
    console.error(
      "Database backup did not complete:",
      error.code ? `filesystem/tool error ${error.code}` : error.message,
    );
    process.exitCode = 1;
  }
}
