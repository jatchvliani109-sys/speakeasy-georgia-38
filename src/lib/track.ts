// src/lib/track.ts
//
// First-party event tracking. No third-party analytics service, so no extra
// processor to disclose, no consent banner, and the data stays in the database
// you already own.
//
// Two rules that must not be broken:
//
//  1. NEVER pass personal data in `props`. No emails, no names, no CV content,
//     no free text a user typed. Counts, enums and durations only. The table is
//     for measuring behaviour, not recording people.
//
//  2. Tracking must NEVER break the app. Every call is fire-and-forget and
//     swallows its own errors. An analytics outage must not stop someone
//     finishing a lesson.

import { supabase } from "@/integrations/supabase/client";

/** Events we actually measure. A closed list stops the table filling with typos. */
export type TrackEvent =
  // acquisition / onboarding funnel
  | "landing_viewed"
  // the try-before-signup session on the landing page. The whole point of the
  // landing page is now this demo, so its funnel needs its own events:
  // how many start it, how many finish, how many sign up afterwards.
  | "demo_started"
  | "demo_completed"
  | "demo_abandoned"
  | "demo_signup_clicked"
  | "signup_started"
  | "login_started"
  | "signup_completed"
  | "setup_started"
  // Which setup screen a person is looking at. Without this, a user who
  // signs up and quits during onboarding produces exactly one event
  // ("setup_started") and no row anywhere, so there is no way to tell which
  // question lost them. props: { step: "name" | "goals" | "intensity" | "field" }
  | "setup_step_viewed"
  | "setup_step_skipped"
  | "setup_completed"
  | "placement_test_started"
  | "placement_test_skipped"
  | "placement_test_completed"
  | "reached_dashboard"
  // core loop
  | "vocab_session_started"
  | "vocab_session_completed"
  | "vocab_milestone_reached"
  | "vocab_session_abandoned"
  | "streak_broken"
  // features
  | "interview_started"
  | "interview_completed"
  | "document_generated"
  | "self_intro_generated"
  | "resume_uploaded"
  // monetisation
  | "trial_gift_shown"
  | "trial_accepted"
  | "trial_declined"
  | "trial_ended_shown"
  | "trial_end_upgrade_clicked"
  | "trial_end_continue_free"
  | "premium_viewed"
  | "premium_activated"
  | "premium_cancelled"
  | "ai_quota_exhausted"
  // daily word games (the floating "დღევანდელი სიტყვების თამაში" chip). props are enums and
  // counts only: { game, day, solved, tries, hints } / { where } / { viewer }
  | "game_opened"
  | "game_finished"
  | "game_shared"
  | "game_signup_clicked"
  // account
  | "data_exported"
  | "account_deleted";

type Props = Record<string, string | number | boolean | null>;

let cachedUserId: string | null | undefined;

async function currentUserId(): Promise<string | null> {
  if (cachedUserId !== undefined) return cachedUserId;
  try {
    const { data } = await supabase.auth.getUser();
    cachedUserId = data?.user?.id ?? null;
  } catch {
    cachedUserId = null;
  }
  return cachedUserId;
}

/** Call after login/logout so events attach to the right person. */
export function resetTrackedUser() {
  cachedUserId = undefined;
}

/**
 * Record an event and wait until it is saved. Resolves true when the row was
 * written, false otherwise; never throws. For the rare event that must
 * survive a page change right after it (sign-up), so the caller can retry.
 */
export async function trackAwait(event: TrackEvent, props: Props = {}): Promise<boolean> {
  try {
    const user_id = await currentUserId();
    const { error } = await supabase.from("analytics_events" as any).insert({ event, user_id, props });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Record an event. Never awaited by callers, never throws.
 *
 *   track("vocab_session_completed", { questions: 23, correct: 19 });
 */
export function track(event: TrackEvent, props: Props = {}): void {
  void (async () => {
    try {
      const user_id = await currentUserId();
      await supabase.from("analytics_events" as any).insert({ event, user_id, props });
    } catch {
      // Deliberately silent. Analytics is never worth an error in front of a user.
    }
  })();
}