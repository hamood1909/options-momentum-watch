import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type AuthState = {
  loading: boolean;
  session: Session | null;
  /** True only for the site owner. Enforced again by the database on every read and write. */
  isOwner: boolean;
};

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [owner, setOwner] = useState<{ userId: string; value: boolean } | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      setSession(current.session);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void supabase.rpc("has_role", { _user_id: userId, _role: "admin" }).then(({ data }) => {
      if (!cancelled) setOwner({ userId, value: data === true });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const ownerKnown = userId !== null && owner?.userId === userId;
  return {
    loading: !ready || (userId !== null && !ownerKnown),
    session,
    isOwner: ownerKnown && owner.value,
  };
}
