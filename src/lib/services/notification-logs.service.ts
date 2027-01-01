import { requireSupabase } from "@/lib/supabase/client";
import {
  fromNotificationLogRow,
  toNotificationLogRow,
} from "@/lib/supabase/mappers";
import type { NotificationDeliveryLog } from "@/lib/types";
import { generateId } from "@/lib/utils";

export async function listNotificationDeliveryLogs(
  uid: string
): Promise<NotificationDeliveryLog[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("notification_logs")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? []).map(fromNotificationLogRow);
}

export async function recordNotificationDeliveryLog(
  uid: string,
  input: Omit<NotificationDeliveryLog, "id" | "createdAt">
): Promise<NotificationDeliveryLog> {
  const id = generateId("nlog");
  const record: NotificationDeliveryLog = {
    id,
    ...input,
    createdAt: new Date().toISOString(),
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("notification_logs")
    .insert(toNotificationLogRow(uid, record));
  if (error) throw error;
  return record;
}
