import { requireSupabase } from "@/lib/supabase/client";
import { fromJournalRow, toJournalRow } from "@/lib/supabase/mappers";
import type { JournalEntry } from "@/lib/types";

export async function listJournalEntries(uid: string): Promise<JournalEntry[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("journal_entries")
    .select("*")
    .eq("user_id", uid)
    .order("date", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromJournalRow);
}

export async function saveJournalEntry(
  uid: string,
  input: Omit<JournalEntry, "createdAt" | "updatedAt"> & { createdAt?: string }
): Promise<JournalEntry> {
  const now = new Date().toISOString();
  const record: JournalEntry = {
    ...input,
    title: input.title?.trim() ?? "",
    goalId: input.goalId || "",
    freeWriting: input.freeWriting.trim(),
    achievements: input.achievements.trim(),
    lessonsLearned: input.lessonsLearned.trim(),
    tomorrowPriorities: input.tomorrowPriorities.trim(),
    tags: input.tags ?? [],
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("journal_entries")
    .upsert(toJournalRow(uid, record), { onConflict: "user_id,id" });
  if (error) throw error;
  return record;
}

export async function deleteJournalEntry(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("journal_entries")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}
