import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import {
  pullBusinessFromSupabase,
  shouldOfferTrial,
  shouldShowTrialEnd,
} from "./lib/state";

export default function BusinessGate() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const s = await pullBusinessFromSupabase(user.id);
      if (cancelled) return;

      // SUBSCRIPTION EXPIRY is handled by the server, not here. Premium lives
      // in business_state.mockPro, which only the server may change (a browser
      // write to it is dropped on purpose, or anyone could grant themselves
      // premium). This page used to "switch premium off" itself when a paid
      // period ended; that write was always dropped, so cancelled users kept
      // premium forever. The daily-tasks job now ends it (section 3 there).

      // ONBOARDING GATE — deliberately short.
      //
      // This used to force six screens before a user could reach the app:
      // test -> setup(name + 3 steps) -> plan -> resume -> self-intro -> home.
      // That asks for a lot of investment before showing any value, from
      // someone who arrived to learn vocabulary and has not yet seen a word.
      //
      // Now only setup is required (name + field, with the rest defaultable),
      // and the placement test is skippable. Plan, resume and self-introduction
      // are all reachable from the dashboard, so deferring them orphans nothing.
      if (!s.setupCompleted) navigate("/path/business/setup", { replace: true });
      // The gift is offered once, immediately after setup, before the dashboard.
      else if (shouldOfferTrial(s)) navigate("/path/business/gift", { replace: true });
      // Trial ran out and they have not been told yet.
      else if (shouldShowTrialEnd(s)) navigate("/path/business/trial-ended", { replace: true });
      else navigate("/path/business/home", { replace: true });
    })();
    return () => { cancelled = true; };
  }, [user, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center text-ink-muted">
      <span className="ka text-sm">იტვირთება...</span>
    </div>
  );
}
