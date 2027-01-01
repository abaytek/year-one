import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { generateId } from "@/lib/utils";
import type { AppRole } from "./rbac";

export interface AuditLogInput {
  actorId: string;
  actorEmail: string;
  actorRole: AppRole;
  action: string;
  targetEntity: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Writes an immutable audit log record via service_role.
 * Never logs secrets, passwords, tokens, or private user content.
 */
export async function logAdminAction(input: AuditLogInput): Promise<void> {
  try {
    const admin = getSupabaseAdmin();
    if (!admin) return;
    await admin.from("admin_audit_logs").insert({
      id: generateId("aud"),
      actor_id: input.actorId,
      actor_email: input.actorEmail,
      actor_role: input.actorRole,
      action: input.action,
      target_entity: input.targetEntity,
      target_id: input.targetId ?? "",
      metadata: input.metadata ?? {},
    });
  } catch (err) {
    console.error("[admin-audit] failed to record audit event", {
      action: input.action,
      error: err instanceof Error ? err.message : "unknown",
    });
  }
}
