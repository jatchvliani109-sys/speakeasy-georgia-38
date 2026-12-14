// supabase/functions/daily-tasks/index.ts
//
// One scheduled job, run once a day. Three responsibilities:
//
//   0. The day-after email, about a day after sign-up, to everyone.
//   1. Trial reminders on days 2, 5 and 7.
//   2. Renewal charges for subscriptions whose paid period has ended.
//   3. Premium ends for cancelled subscriptions whose paid period is over.
//
// Deliberately one function rather than two: a single cron entry is one thing
// to configure, one thing to monitor, and one place to look when something did
// not happen. Each task is independent, so a failure in one cannot stop the
// other.
//
// PROTECTED: this moves money. It must never be reachable from a browser.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  FLITT_API, PRICE_TETRI, CURRENCY, merchantId, sign, corsHeaders, json,
} from "../_shared/flitt.ts";
import { sendAppEmail, getUserEmail, formatGeorgianDate } from "../_shared/subscriptionEmails.ts";

const MAX_ATTEMPTS = 3;
const RETRY_DAYS = 2;
const TRIAL_DAYS = 7;

const VOCAB_URL = "https://speakbusy.com/path/business/vocabulary";
const START_URL = "https://speakbusy.com/path/business";
/** The two day-after emails. Whoever got one of them skips trial-day-2. */
const ONBOARDING_TEMPLATES = ["day-after", "first-session"];

/** True when this address already got one of these emails (sent or suppressed). */
// deno-lint-ignore no-explicit-any
async function alreadySent(admin: any, email: string, templates: string[]): Promise<boolean> {
  const { data } = await admin
    .from("email_send_log")
    .select("id")
    .eq("recipient_email", email)
    .in("template_name", templates)
    .in("status", ["sent", "suppressed"])
    .limit(1);
  return (data ?? []).length > 0;
}

/** How many words this learner has started (rows in their vocabulary progress). */
// deno-lint-ignore no-explicit-any
async function wordsStarted(admin: any, userId: string): Promise<number> {
  const { count } = await admin
    .from("business_vocab_progress")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  return count ?? 0;
}

// The learner's "% covered" in these emails has to be the SAME number the app
// shows them, or the email quietly contradicts the dashboard. The app divides
// by core words + the words of the fields that learner chose (vocabTotalFor in
// lib/vocabEngine.ts), not by the whole 980-word bank.
//
// These counts mirror lib/vocabBank.ts. An edge function cannot import the
// front-end bank, so if words are added there, update these.
const CORE_WORD_COUNT = 806;
const FIELD_WORD_COUNTS: Record<string, number> = {
  management: 24,
  marketing: 31,
  finance: 27,
  hr: 22,
  sales: 21,
  project_management: 20,
  remote_work: 29,
};

/** Mirrors fieldKeysFor + vocabTotalFor in the front end. */
function vocabTotalFor(fields: unknown, goals: unknown): number {
  const f = Array.isArray(fields) ? (fields as string[]) : [];
  const g = Array.isArray(goals) ? (goals as string[]) : [];
  const keys = new Set<string>(f);
  if (g.includes("remote_work")) keys.add("remote_work");
  if (g.includes("emails_writing")) keys.add("remote_work");
  let total = CORE_WORD_COUNT;
  for (const k of keys) total += FIELD_WORD_COUNTS[k] ?? 0;
  return total;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return json({ error: "unauthorised" }, 401);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const summary = { reminders: [] as unknown[], charges: [] as unknown[] };

  // ── 0. DAY-AFTER EMAIL ────────────────────────────────────────────────────
  // Almost everyone who tries SpeakBusy does it on one day only. One email,
  // about a day after sign-up, to every new account: "your words are waiting"
  // for people who started, "the first session takes 5 minutes" for people who
  // did not. The window is 16 to 72 hours after sign-up, so an account made
  // just before the job runs waits until the next day, and a missed run is
  // caught up. The email log makes sure nobody gets it twice.
  try {
    const now = Date.now();
    const { data: fresh } = await admin
      .from("profiles")
      .select("id, created_at")
      .gte("created_at", new Date(now - 72 * 3600_000).toISOString())
      .lte("created_at", new Date(now - 16 * 3600_000).toISOString())
      .limit(500);

    for (const p of fresh ?? []) {
      const email = await getUserEmail(admin, p.id);
      if (!email) continue;
      if (await alreadySent(admin, email, ONBOARDING_TEMPLATES)) continue;

      const words = await wordsStarted(admin, p.id);
      const template = words > 0 ? "day-after" : "first-session";
      await sendAppEmail({
        templateName: template,
        recipientEmail: email,
        idempotencyKey: `${template}_${p.id}`,
        templateData: words > 0
          ? { words_started: String(words), app_url: VOCAB_URL }
          : { app_url: START_URL },
      });
      summary.reminders.push({ user: p.id, template });
    }
  } catch (e) {
    console.error("day-after emails failed", e);
    summary.reminders.push({ error: String((e as Error)?.message ?? e) });
  }

  // ── 1. TRIAL REMINDERS ────────────────────────────────────────────────────
  try {
    const { data: states } = await admin
      .from("business_state")
      .select("user_id, state")
      .not("state->>trialStartedAt", "is", null)
      .limit(500);

    const now = Date.now();

    for (const row of states ?? []) {
      const st = (row.state ?? {}) as Record<string, unknown>;
      if (st.mockPro === true) continue;              // paying: not on trial
      const started = st.trialStartedAt ? new Date(String(st.trialStartedAt)) : null;
      if (!started || isNaN(started.getTime())) continue;

      const dayNum = Math.floor((now - started.getTime()) / 86400000);

      // Send each reminder at most once, tracked in the state blob so a re-run
      // of the job cannot double-send.
      const sent = Array.isArray(st.trialEmailsSent) ? (st.trialEmailsSent as string[]) : [];

      // Which reminder is owed. Deliberately ">=" and not "===": with an exact
      // day match, one missed run (a deploy, an outage, a cron that did not
      // fire) dropped that reminder for good. The sent-list is what prevents
      // duplicates, so catching up a day late is safe. Latest first, so a trial
      // that ended while the job was down gets the ending email, not day 2.
      const template =
        dayNum >= TRIAL_DAYS && !sent.includes("trial-ended") ? "trial-ended" :
        dayNum >= 5 && !sent.includes("trial-day-5") ? "trial-day-5" :
        dayNum >= 2 && !sent.includes("trial-day-2") ? "trial-day-2" : null;
      if (!template) continue;

      const email = await getUserEmail(admin, row.user_id);
      if (!email) continue;

      const markSent = () =>
        admin.from("business_state")
          .update({ state: { ...st, trialEmailsSent: [...sent, template] } })
          .eq("user_id", row.user_id);

      // The day-after email (section 0) already covers day 2. Two emails on
      // two days in a row is one too many, so day 2 is skipped for anyone
      // who got it.
      if (template === "trial-day-2" && await alreadySent(admin, email, ONBOARDING_TEMPLATES)) {
        await markSent();
        continue;
      }

      // Their real numbers. A reminder that says "you learned 0 words" is
      // worse than no reminder, so nobody gets one with nothing started.
      const { data: prog } = await admin
        .from("business_vocab_progress")
        .select("confidence")
        .eq("user_id", row.user_id);
      const rows = prog ?? [];
      if (!rows.length && template === "trial-day-5") {
        // Still not started on day 5: one more "first session" email instead,
        // but only during the trial. Accounts whose trial ended long ago are
        // just marked, so this change does not mail old sign-ups.
        if (dayNum < TRIAL_DAYS) {
          await sendAppEmail({
            templateName: "first-session",
            recipientEmail: email,
            idempotencyKey: `first-session-day5_${row.user_id}`,
            templateData: { app_url: START_URL },
          });
          summary.reminders.push({ user: row.user_id, template: "first-session", day: dayNum });
        }
        await markSent();
        continue;
      }
      if (!rows.length && template !== "trial-ended") continue;

      // Same weights, same denominator and the same cap as
      // summarizeVocabProgress in the app. "ადვილი" is a scheduling label now
      // and no longer counts as a known word, so it is not shortcut here
      // either — otherwise the email would report progress the app does not.
      let weighted = 0;
      const W: Record<number, number> = { 0: 0.15, 1: 0.30, 2: 0.50, 3: 0.75, 4: 1, 5: 1 };
      for (const r of rows) {
        weighted += W[Math.max(0, Math.min(5, Math.round(r.confidence ?? 0)))] ?? 0;
      }
      const total = vocabTotalFor(st.field, st.mainPriority);
      const percent = Math.min(100, Math.round((weighted / total) * 1000) / 10);

      await sendAppEmail({
        templateName: template,
        recipientEmail: email,
        idempotencyKey: `${template}_${row.user_id}`,
        templateData: {
          words_started: String(rows.length),
          percent: String(percent),
          days_left: String(Math.max(0, TRIAL_DAYS - dayNum)),
          app_url: template === "trial-day-2"
            ? "https://speakbusy.com/path/business/vocabulary"
            : "https://speakbusy.com/path/business/premium",
        },
      });

      await admin.from("business_state")
        .update({ state: { ...st, trialEmailsSent: [...sent, template] } })
        .eq("user_id", row.user_id);

      summary.reminders.push({ user: row.user_id, template, day: dayNum });
    }
  } catch (e) {
    console.error("trial reminders failed", e);
    summary.reminders.push({ error: String((e as Error)?.message ?? e) });
  }

  // ── 2. RENEWAL CHARGES ────────────────────────────────────────────────────
  try {
    // Due = the paid period ends at any time TODAY (Tbilisi) or earlier.
    // The customer was promised a charge on a specific day of the month, and
    // the job runs once a day, so waiting for the exact hour would push every
    // renewal to the following day.
    const TBILISI_MS = 4 * 60 * 60 * 1000;
    const tb = new Date(Date.now() + TBILISI_MS);
    tb.setUTCHours(24, 0, 0, 0);                        // next Tbilisi midnight
    const endOfTodayTbilisi = new Date(tb.getTime() - TBILISI_MS);

    const { data: due } = await admin
      .from("subscriptions")
      .select("*")
      .in("status", ["active", "past_due"])
      .not("rectoken", "is", null)
      .lt("current_period_end", endOfTodayTbilisi.toISOString())
      .limit(100);

    for (const sub of due ?? []) {
      const attempts = Number(sub.charge_attempts ?? 0);

      if (attempts >= MAX_ATTEMPTS) {
        await admin.from("subscriptions")
          .update({ status: "expired", updated_at: new Date().toISOString() })
          .eq("user_id", sub.user_id);
        await revokePremium(admin, sub.user_id);

        // Premium used to just stop, with no email at any point in the six
        // days of retries. Tell them it ended and how to come back.
        const goneEmail = await getUserEmail(admin, sub.user_id);
        if (goneEmail) {
          await sendAppEmail({
            templateName: "payment-failed",
            recipientEmail: goneEmail,
            idempotencyKey: `payfail_final_${sub.user_id}_${sub.current_period_end ?? "na"}`,
            templateData: {
              amount: (PRICE_TETRI / 100).toFixed(2),
              attempts_total: String(MAX_ATTEMPTS),
              is_final: "1",
              profile_url: "https://speakbusy.com/profile",
              premium_url: "https://speakbusy.com/path/business/premium",
            },
          });
        }
        summary.charges.push({ user: sub.user_id, action: "expired_after_retries" });
        continue;
      }

      if (attempts > 0 && sub.last_charge_attempt) {
        const next = new Date(sub.last_charge_attempt);
        next.setDate(next.getDate() + RETRY_DAYS);
        if (next > new Date()) {
          summary.charges.push({ user: sub.user_id, action: "waiting_for_retry" });
          continue;
        }
      }

      // Keyed to the period and attempt rather than the clock. Two overlapping
      // runs of this job would otherwise mint two different order ids for the
      // same renewal and charge the customer twice; with this, the second one
      // is a duplicate order that Flitt rejects. A genuine retry has a higher
      // attempt number, so it still goes through.
      const periodKey = String(sub.current_period_end ?? "na").slice(0, 10).replace(/-/g, "");
      const orderId = `sb_rec_${String(sub.user_id).slice(0, 8)}_${periodKey}_a${attempts + 1}`;
      const request: Record<string, unknown> = {
        order_id: orderId,
        order_desc: "SpeakBusy Premium",
        currency: CURRENCY,
        amount: String(PRICE_TETRI),
        rectoken: sub.rectoken,
        merchant_id: merchantId(),
      };
      const { signature } = await sign(request);

      let approved = false;
      let message = "";
      try {
        const res = await fetch(`${FLITT_API}/recurring/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request: { ...request, signature } }),
        });
        const r = (await res.json())?.response ?? {};
        approved = r.order_status === "approved";
        message = r.error_message ?? r.order_status ?? "";
        await admin.from("payment_events").insert({
          user_id: sub.user_id,
          order_id: orderId,
          payment_id: r.payment_id ? String(r.payment_id) : null,
          amount: PRICE_TETRI,
          status: r.order_status ?? "error",
          raw: r as any,
        });
      } catch (e) {
        message = String((e as Error)?.message ?? e);
      }

      if (approved) {
        // Extend from the PREVIOUS period end, not today, so a late run does
        // not quietly shorten what the customer paid for.
        const base = sub.current_period_end ? new Date(sub.current_period_end) : new Date();
        const periodEnd = new Date(base);
        periodEnd.setMonth(periodEnd.getMonth() + 1);
        await admin.from("subscriptions").update({
          status: "active",
          current_period_end: periodEnd.toISOString(),
          charge_attempts: 0,
          last_charge_attempt: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq("user_id", sub.user_id);

        // The regulated notice of the NEXT charge rides on this confirmation.
        const email = await getUserEmail(admin, sub.user_id);
        if (email) {
          const dateKa = formatGeorgianDate(periodEnd);
          await sendAppEmail({
            templateName: "payment-confirmation",
            recipientEmail: email,
            idempotencyKey: `pay_${orderId}`,
            templateData: {
              amount: (PRICE_TETRI / 100).toFixed(2),
              period_end_date: dateKa,
              next_charge_date: dateKa,
              profile_url: "https://speakbusy.com/profile",
            },
          });
          await admin.from("subscriptions")
            .update({ next_notice_sent: new Date().toISOString() })
            .eq("user_id", sub.user_id);
        }
        summary.charges.push({ user: sub.user_id, action: "charged" });
      } else {
        await admin.from("subscriptions").update({
          status: "past_due",
          charge_attempts: attempts + 1,
          last_charge_attempt: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq("user_id", sub.user_id);

        // A declined card is the one moment the customer can actually fix
        // things, and it was the one moment we said nothing.
        const failEmail = await getUserEmail(admin, sub.user_id);
        if (failEmail) {
          const retryAt = new Date();
          retryAt.setDate(retryAt.getDate() + RETRY_DAYS);
          await sendAppEmail({
            templateName: "payment-failed",
            recipientEmail: failEmail,
            idempotencyKey: `payfail_${orderId}`,
            templateData: {
              amount: (PRICE_TETRI / 100).toFixed(2),
              retry_date: formatGeorgianDate(retryAt),
              attempt: String(attempts + 1),
              attempts_total: String(MAX_ATTEMPTS),
              is_final: "",
              profile_url: "https://speakbusy.com/profile",
              premium_url: "https://speakbusy.com/path/business/premium",
            },
          });
        }
        summary.charges.push({ user: sub.user_id, action: "failed", attempt: attempts + 1, message });
      }
    }
  } catch (e) {
    console.error("renewal charges failed", e);
    summary.charges.push({ error: String((e as Error)?.message ?? e) });
  }

  // ── 3. CANCELLED SUBSCRIPTIONS WHOSE PAID PERIOD IS OVER ──────────────────
  // A cancelled subscription keeps premium until the end of the period that
  // was paid for, and then premium has to end. The app tried to do this from
  // the browser on page load, but mockPro is server-owned (the browser's write
  // is dropped on purpose), so it never ended: a subscription cancelled in
  // October still showed "premium active" in December. It ends here instead.
  try {
    const { data: lapsed } = await admin
      .from("subscriptions")
      .select("user_id")
      .eq("status", "cancelled")
      .lt("current_period_end", new Date().toISOString())
      .limit(200);

    for (const sub of lapsed ?? []) {
      await admin.from("subscriptions")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("user_id", sub.user_id);
      await revokePremium(admin, sub.user_id);
      summary.charges.push({ user: sub.user_id, action: "cancelled_period_ended" });
    }
  } catch (e) {
    console.error("ending cancelled subscriptions failed", e);
    summary.charges.push({ error: String((e as Error)?.message ?? e) });
  }

  return json({ ok: true, ...summary });
});

/** Drops the user to the free tier. mockPro is what every premium check reads. */
async function revokePremium(admin: any, userId: string) {
  const { data: bs } = await admin
    .from("business_state").select("state").eq("user_id", userId).maybeSingle();
  const next = { ...((bs?.state as Record<string, unknown>) ?? {}), mockPro: false };
  await admin.from("business_state")
    .upsert({ user_id: userId, state: next }, { onConflict: "user_id" });
}