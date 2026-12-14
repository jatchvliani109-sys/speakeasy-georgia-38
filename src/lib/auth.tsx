import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";
import { resetTrackedUser, trackAwait } from "@/lib/track";

// "signup_completed" used to be sent from the sign-up form, right before the
// page moved on, so it was almost always lost, and Google sign-ups never sent
// it at all. Now it is sent once from here, for any account created in the
// last 15 minutes, and remembered on this device only after it was saved. If
// the page changes mid-send, the next page load sends it again.
const SIGNUP_FLAG = "sb_signup_tracked";
let signupSending = false;
function trackFreshSignup(user: User | null | undefined) {
  if (!user || signupSending) return;
  const created = Date.parse(user.created_at ?? "");
  if (!created || Date.now() - created > 15 * 60 * 1000) return;
  try {
    if (localStorage.getItem(SIGNUP_FLAG) === user.id) return;
  } catch {
    /* storage blocked: still send */
  }
  signupSending = true;
  const method = String(user.app_metadata?.provider ?? "email");
  void trackAwait("signup_completed", { method }).then((ok) => {
    signupSending = false;
    if (!ok) return;
    try {
      localStorage.setItem(SIGNUP_FLAG, user.id);
    } catch {
      /* fine */
    }
  });
}

type Ctx = { session: Session | null; user: User | null; loading: boolean };
const AuthCtx = createContext<Ctx>({ session: null, user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<{ session: Session | null; loading: boolean }>({
    session: null,
    loading: true,
  });

  useEffect(() => {
    let active = true;
    const commitSession = (nextSession: Session | null) => {
      if (!active) return;
      setAuth((prev) => {
        const sameSession =
          prev.session?.access_token === nextSession?.access_token &&
          prev.session?.user?.id === nextSession?.user?.id;
        if (sameSession && !prev.loading) return prev;
        return { session: nextSession, loading: false };
      });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      // Events must belong to whoever is signed in now, not to the visitor
      // the page started as.
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") resetTrackedUser();
      commitSession(s);
      trackFreshSignup(s?.user);
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      commitSession(session);
      trackFreshSignup(session?.user);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({ session: auth.session, user: auth.session?.user ?? null, loading: auth.loading }),
    [auth.session, auth.loading],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
