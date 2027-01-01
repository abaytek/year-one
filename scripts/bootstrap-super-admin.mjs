#!/usr/bin/env node
/**
 * Year One — Secure First Super Admin Bootstrap Script
 *
 * Usage:
 *   node scripts/bootstrap-super-admin.mjs --email=owner@example.com
 *
 * Safety guarantees:
 *   1. Server/CLI-only — uses SUPABASE_SERVICE_ROLE_KEY from .env / environment.
 *   2. Never prints any secret keys.
 *   3. Verifies the target account EXISTS and has a VERIFIED email address.
 *   4. Refuses to run if a SUPER_ADMIN already exists (unless --force is passed
 *      in a controlled emergency recovery procedure).
 *   5. Idempotent if the target account is already SUPER_ADMIN.
 *   6. Records an immutable entry in `admin_audit_logs`.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadDotEnv();

const args = process.argv.slice(2);
const emailArg = args.find((a) => a.startsWith("--email="));
const force = args.includes("--force");
const targetEmail = emailArg ? emailArg.slice("--email=".length).trim().toLowerCase() : "";

if (!targetEmail || !targetEmail.includes("@")) {
  console.error("Usage: node scripts/bootstrap-super-admin.mjs --email=you@example.com [--force]");
  process.exit(1);
}

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment / .env.");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  // 1. Check whether any SUPER_ADMIN already exists
  const { data: existingSupers, error: supErr } = await admin
    .from("profiles")
    .select("uid, email")
    .eq("role", "SUPER_ADMIN");

  if (supErr) {
    console.error("Failed checking existing admins. Ensure 0003_admin_dashboard.sql has been applied.");
    process.exit(1);
  }

  // 2. Find target auth user
  const { data: usersPage, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) {
    console.error("Failed listing auth users:", listErr.message);
    process.exit(1);
  }

  const user = (usersPage.users || []).find(
    (u) => (u.email || "").toLowerCase() === targetEmail
  );
  if (!user) {
    console.error(`No Supabase Auth account found for ${targetEmail}. Register first, verify email, then re-run.`);
    process.exit(1);
  }

  if (!user.email_confirmed_at) {
    console.error(`Account ${targetEmail} is not email-verified yet. Verify email before promoting to SUPER_ADMIN.`);
    process.exit(1);
  }

  // 3. Idempotency check
  if ((existingSupers || []).some((s) => s.uid === user.id)) {
    console.log(`Account ${targetEmail} is already a SUPER_ADMIN (no changes needed).`);
    return;
  }

  // 4. Refuse if another SUPER_ADMIN already exists unless --force is explicitly passed
  if ((existingSupers || []).length > 0 && !force) {
    console.error(
      `Refusing bootstrap: ${existingSupers.length} SUPER_ADMIN account(s) already exist. Manage roles from /admin/users, or pass --force for emergency recovery.`
    );
    process.exit(1);
  }

  // 5. Ensure profile row exists and promote role
  const { error: upsertErr } = await admin
    .from("profiles")
    .upsert(
      {
        uid: user.id,
        email: targetEmail,
        display_name:
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          targetEmail.split("@")[0],
        email_verified: true,
        role: "SUPER_ADMIN",
        account_status: "active",
      },
      { onConflict: "uid" }
    );

  if (upsertErr) {
    console.error("Failed promoting profile:", upsertErr.message);
    process.exit(1);
  }

  // 6. Write immutable audit log
  await admin.from("admin_audit_logs").insert({
    id: `aud_${crypto.randomBytes(8).toString("hex")}`,
    actor_id: user.id,
    actor_email: targetEmail,
    actor_role: "SUPER_ADMIN",
    action: "bootstrap_super_admin",
    target_entity: "profile",
    target_id: user.id,
    metadata: { forced: force, source: "cli_bootstrap_script" },
  });

  console.log(`SUCCESS: ${targetEmail} is now SUPER_ADMIN. Sign in and visit /admin.`);
}

main().catch((err) => {
  console.error("Bootstrap failed:", err?.message || err);
  process.exit(1);
});
