import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAuthSession } from "../auth/AuthSessionContext";
import { supabase } from "../supabaseclient";

type Status = "loading" | "needed" | "granted";

// Module-level so the writing assistant and the Ask panel always agree.
let status: Status = "loading";
let loadedFor: string | null = null;
const listeners = new Set<() => void>();
const set = (s: Status) => {
  status = s;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useAiConsent = (): { status: Status; grant(): Promise<void> } => {
  const { session } = useAuthSession();
  const userId = session?.user.id ?? null;
  const current = useSyncExternalStore(subscribe, () => status);

  useEffect(() => {
    if (!userId || loadedFor === userId) return;
    loadedFor = userId;
    set("loading");
    supabase
      .from("ai_settings")
      .select("consented_at")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => set(data?.consented_at ? "granted" : "needed"));
  }, [userId]);

  const grant = useCallback(async () => {
    if (!userId) return;
    const { error } = await supabase
      .from("ai_settings")
      .upsert({ user_id: userId, consented_at: new Date().toISOString() });
    if (!error) set("granted");
  }, [userId]);

  return { status: current, grant };
};
