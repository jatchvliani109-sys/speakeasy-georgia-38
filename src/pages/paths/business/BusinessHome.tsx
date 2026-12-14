import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Award,
  BarChart2,
  Briefcase,
  Clock,
  FileText,
  Library,
  Star,
  Target,
  Check,
  ArrowRight,
  Instagram,
  X, User, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useDisplayName } from "@/hooks/useDisplayName";
import { supabase } from "@/integrations/supabase/client";
import BusinessShell, { BizCard, BizButton } from "./BusinessShell";
import TikiCat from "@/components/TikiCat";
import TikiWake from "@/components/TikiWake";
import TikiYawn from "@/components/TikiYawn";
import { track } from "@/lib/track";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { formatDateKa } from "@/lib/formatDate";
import { useCountUp } from "@/lib/motion";
import { RevealHeading } from "@/components/landing/Reveal";
import WordGameChip from "@/components/games/WordGameChip";

import {
  BusinessIntensity,
  BusinessState,
  buildPlan,
  LEVEL_LABELS,
  pullBusinessFromSupabase,
  saveBusiness,
  isTrialActive,
  trialEndingSoon,
  trialDaysLeft,
  aiSessionsRemaining,
  hasUnlimitedVocab,
  shouldShowTrialEnd,
} from "./lib/state";
import {
  computeStreakWithFreezes,
  loadProgress,
  loadRecentSessions,
  pickDailyScenario,
  planSession,
  summarizeVocabProgress,
  milestoneLetters,
  MILESTONE_WORD,
  nextMilestone as nextVocabMilestone,
  type VocabProgressSummary,
} from "./lib/vocabEngine";
import type { VocabWord } from "./lib/vocabBank";

const INTENSITY_MINUTES: Record<BusinessIntensity, string> = {
  light: "10 წუთი",
  standard: "20 წუთი",
  intensive: "30–40 წუთი",
  deadline: "30 წუთი",
};

const MODULE_FOCUS: Record<string, { title: string; subtitle: string; doneTitle: string; doneSubtitle: string }> = {
  vocabulary: {
    title: "ბიზნეს სიტყვები",
    subtitle: "ახალი სიტყვები მაგალითებითა და ქართული ახსნებით.",
    doneTitle: "ყოჩაღ! „Streak“ დაცულია.",
    doneSubtitle: " ხვალ ახალი სიტყვები გელოდება.",
  },
};

type ModuleProgress = { slug: string; count: number; doneToday: boolean };

const todayIso = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

export default function BusinessHome() {
  const { user } = useAuth();

  // Funnel endpoint: the user got past onboarding into the app. Guarded so a
  // re-render or a not-yet-loaded user cannot double-count.
  const trackedArrival = useRef(false);
  useEffect(() => {
    if (user && !trackedArrival.current) {
      trackedArrival.current = true;
      track("reached_dashboard");
    }
  }, [user]);
  const navigate = useNavigate();
  const { displayName: profileName, loaded: nameLoaded, save: saveName } = useDisplayName();
  const [nameDialogOpen, setNameDialogOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [s, setS] = useState<BusinessState | null>(null);
  const [progress, setProgress] = useState<Record<string, ModuleProgress>>({});
  const [vocabSummary, setVocabSummary] = useState<VocabProgressSummary | null>(null);
  // Milestone celebration shown on RETURN to the dashboard, not on the results
  // screen — the user asked for it here, and it works better: arriving back at
  // the dashboard to a celebration reads as the app noticing, rather than as
  // one more panel at the end of a session.
  const [milestoneCelebration, setMilestoneCelebration] = useState<number | null>(null);

  // Tiki: walks in, sleeps above the focus card, then after a while wakes,
  // stretches and jumps down the page to sit at the bottom. Two components
  // because they are two sheets; the handover is a single timer.
  //
  // TikiCat runs 8s (5 walk cycles plus the settle), so the nap starts then.
  // Tiki runs three stages on one timeline:
  //   sleep  walks in, settles above the focus card, naps
  //   wake   stretches, jumps down the card, sits at its bottom edge
  //   box    stands up, shadow boxes, flexes, sits back down
  //
  // Each stage ends in the pose the next begins from, so the handovers are
  // invisible. Timings are the animation lengths plus a beat sitting still.
  /**
   * Tiki shows ONE animation per visit, in order, resetting each day:
   *
   *   1st visit today  walks in and goes to sleep
   *   2nd              wakes, stretches, jumps down, sits
   *   3rd              stands up, boxes, flexes, sits
   *   4th and after    yawns four times, thirty seconds apart, then just sits
   *
   * Each animation plays from its own first frame, so nothing has to line up
   * with the end of the previous one. The starting pose of each happens to be
   * the ending pose of the one before, so the story still reads in order across
   * visits without needing seamless joins.
   */
  type TikiStage = "sleep" | "wake" | "yawn";
  // Keyed per USER, not per browser: two accounts on the same machine were
  // sharing a counter, so signing in as someone else carried on mid-story.
  const TIKI_KEY = `speakbusy:tiki-visits:${user?.id ?? "anon"}`;
  const YAWN_BURST = 4;        // yawns close together when he first settles
  const YAWN_GAP_MS = 30000;   // between those
  const YAWN_IDLE_MS = 240000; // and an occasional one after that

  // Decode every sheet up front. Each stage uses a DIFFERENT png, and a
  // background image that has not been decoded yet paints as nothing, which
  // showed as an intermittent gap when a stage first appeared.
  // Replay anything a dropped connection left unsaved. The dashboard is the
  // screen people land on after a session, so it is the natural place to do it:
  // it runs once on mount and again whenever the browser comes back online.
  useEffect(() => {
    let stop: (() => void) | undefined;
    (async () => {
      const { watchConnection } = await import("./lib/offlineQueue");
      stop = watchConnection(({ sent }) => {
        if (sent > 0) toast.success("შენახული პროგრესი აიტვირთა");
      });
    })();
    return () => stop?.();
  }, []);

  const tikiSheets = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    tikiSheets.current = ["/tiki.png", "/tiki-wake.png", "/tiki-yawn.png"].map((src) => {
      const img = new Image();
      img.src = src;
      void img.decode?.().catch(() => {});
      return img;
    });
  }, []);

  const [tikiStage, setTikiStage] = useState<TikiStage | null>(null);
  const [yawnRound, setYawnRound] = useState(0);
  const tikiCounted = useRef<string | null>(null);

  useEffect(() => {
    // React mounts twice in development; without this the visit count doubles
    // and the first day skips straight to the boxing.
    if (tikiCounted.current === user?.id) return;
    tikiCounted.current = user?.id ?? "anon";

    // Local date. toISOString() is UTC, so in Georgia the day would have
    // rolled over at 4am rather than midnight.
    const d = new Date();
    const today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    let visits = 1;
    try {
      const raw = localStorage.getItem(TIKI_KEY);
      if (raw) {
        const p = JSON.parse(raw) as { d?: string; n?: number };
        visits = p.d === today ? (p.n ?? 0) + 1 : 1;
      }
      localStorage.setItem(TIKI_KEY, JSON.stringify({ d: today, n: visits }));
    } catch {
      // private mode or storage disabled: just show the first animation
    }

    setTikiStage(visits === 1 ? "sleep" : visits === 2 ? "wake" : "yawn");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Yawns are spaced out rather than looped: remounting the component restarts
  // it, and its final frame is the seated pose, so he simply sits in between.
  useEffect(() => {
    if (tikiStage !== "yawn") return;
    // Four yawns close together, then one every few minutes. Stopping dead
    // makes him look frozen; yawning every thirty seconds forever is worse.
    const gap = yawnRound < YAWN_BURST - 1 ? YAWN_GAP_MS : YAWN_IDLE_MS;
    const t = window.setTimeout(() => setYawnRound((r) => r + 1), gap);
    return () => window.clearTimeout(t);
  }, [tikiStage, yawnRound]);



  // A broken Streak previously passed in silence: 40 days became 1 with no
  // acknowledgement, at exactly the moment a user is most likely to give up.
  // Held here so the dashboard can say something once, then move on.
  const [brokenStreak, setBrokenStreak] = useState<number | null>(null);
  const [hasResume, setHasResume] = useState<boolean>(false);
  const [vocabWordCount, setVocabWordCount] = useState<number>(0);
  const [vocabNewToday, setVocabNewToday] = useState<number>(0);
  const [scenarioToday, setScenarioToday] = useState<{ titleKa: string } | null>(null);
  const [vocabReviewToday, setVocabReviewToday] = useState<number>(0);
  const [lastReassessmentAt, setLastReassessmentAt] = useState<string | null>(null);
  const [phraseCount, setPhraseCount] = useState<number>(0);
  // Raw completed_at timestamps (vocab + interview) powering the daily streak.
  const [streakDates, setStreakDates] = useState<string[]>([]);

  // NO AUTO-OPENING NAME DIALOG.
  //
  // This used to force the dialog open for anyone without a name, and
  // onOpenChange refused to close it while the name was still empty — an
  // un-dismissable modal on the first screen of the app. With the setup-time
  // name screen removed it would have become the new trap.
  //
  // The name is now asked once at the end of the first vocabulary session, and
  // can be changed any time from the profile page. Nothing opens this dialog
  // any more; the markup below is left in place rather than unpicked from a
  // live file, and can be deleted in a tidy-up.

  // The goodbye screen used to be reachable only through /path/business, so
  // anyone opening the dashboard directly (home-screen shortcut, bookmark,
  // in-app link) could roll off the trial without ever being told.
  useEffect(() => {
    if (s && shouldShowTrialEnd(s)) navigate("/path/business/trial-ended", { replace: true });
  }, [s, navigate]);

  const submitName = async () => {
    const clean = nameInput.trim();
    if (!clean) {
      toast.error("გთხოვ, შეიყვანე შენი სახელი");
      return;
    }
    setSavingName(true);
    const res = await saveName(clean);
    setSavingName(false);
    if (!res.ok) {
      toast.error("სახელის შენახვა ვერ მოხერხდა");
      return;
    }
    setNameDialogOpen(false);
    toast.success("გამარჯობა!");
  };


  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const cur = await pullBusinessFromSupabase(user.id);
      if (cancelled) return;
      setS(cur);

      const startIso = todayIso();

      const [interviewAll, interviewToday, vocabAll, vocabToday, vocabWords] = await Promise.all([
        supabase.from("business_interview_sessions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("completed", true),
        supabase.from("business_interview_sessions").select("id").eq("user_id", user.id).eq("completed", true).gte("completed_at", startIso).limit(1),
        supabase.from("business_vocab_sessions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("completed", true),
        supabase.from("business_vocab_sessions").select("id").eq("user_id", user.id).eq("completed", true).gte("completed_at", startIso).limit(1),
        supabase.from("business_vocab_progress").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);

      if (cancelled) return;
      setProgress({
        interview: { slug: "interview", count: interviewAll.count ?? 0, doneToday: (interviewToday.data?.length ?? 0) > 0 },
        vocabulary: { slug: "vocabulary", count: vocabAll.count ?? 0, doneToday: (vocabToday.data?.length ?? 0) > 0 },
      });
      setVocabWordCount(vocabWords.count ?? 0);

      // Last reassessment + phrase count (used in milestone celebration).
      try {
        const { data: ra } = await supabase
          .from("business_reassessments")
          .select("created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!cancelled) setLastReassessmentAt(ra?.created_at ?? null);
      } catch {}
      try {
        const { count: intPhr } = await supabase
          .from("business_interview_sessions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("completed", true);
        if (!cancelled) setPhraseCount(intPhr ?? 0);
      } catch {}
      // Daily streak: dates of ALL completed sessions (vocab + interview).
      try {
        const [vd, idd] = await Promise.all([
          supabase.from("business_vocab_sessions").select("completed_at").eq("user_id", user.id).eq("completed", true).order("completed_at", { ascending: false }).limit(120),
          supabase.from("business_interview_sessions").select("completed_at").eq("user_id", user.id).eq("completed", true).order("completed_at", { ascending: false }).limit(120),
        ]);
        if (!cancelled) {
          const dates = [...(vd.data || []), ...(idd.data || [])]
            .map((r: any) => r.completed_at)
            .filter(Boolean);
          setStreakDates(dates);
        }
      } catch {}
      try {
        const vp = await loadProgress(user.id);
        const { count: totalVocabSessions } = await supabase
          .from("business_vocab_sessions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("completed", true);
        if (!cancelled) {
          const sc = pickDailyScenario(vp, totalVocabSessions ?? 0);
          setScenarioToday(sc ? { titleKa: sc.titleKa } : null);
          const recentForPlan = await loadRecentSessions(user.id);
          const plan = planSession(vp, cur.field || [], cur.mainPriority || [], {
            plan: hasUnlimitedVocab(cur) ? "paid" : "free",
            recentScores: recentForPlan,
            // MEASURED level only — must match VocabularyModule's call exactly,
            // or the dashboard previews a different session than the one the
            // learner gets. See the note there: cur.level is seeded to
            // business_elementary for people who skipped the test, so
            // testCompleted is what actually says the level was measured.
            level: cur.testCompleted ? cur.level : null,
          });
          setVocabNewToday(plan.newWords.length);
          setVocabReviewToday(plan.reviewKeys.length);
          // Counted against what THIS learner can be served (core + their own
          // fields), not all 980 — otherwise 100% is unreachable.
          const summary = summarizeVocabProgress(vp, cur.field || [], cur.mainPriority || []);
          setVocabSummary(summary);

          // Has a new 10% milestone been reached since we last celebrated?
          // `lastVocabMilestone` is persisted, so this fires exactly once.
          const reached = Math.min(100, Math.floor(summary.percent / 10) * 10);
          const alreadyShown = cur.lastVocabMilestone ?? 0;
          if (reached >= 10 && reached > alreadyShown) {
            setMilestoneCelebration(reached);
            track("vocab_milestone_reached", { pct: reached });
            saveBusiness(user.id, { lastVocabMilestone: reached });
          }
        }
      } catch {}

      const { data: resumeRow } = await supabase
        .from("business_resumes")
        .select("id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();
      if (!cancelled) setHasResume(!!resumeRow?.id);


    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Only the name the user actually told us — never an account username
  // like "jatchvliani109". Blank beats wrong.
  const displayName = profileName || "";

  // Daily streak from completed-session dates (Duolingo-style: any one
  // session counts the day; a missed today doesn't kill the streak until
  // the day actually ends).
  const { streak, last7, freezesLeft, usedFreezeToday } = useMemo(() => {
    const banked = s?.streakFreezes ?? 2;
    const priorDays = s?.freezeDays ?? [];
    const res = computeStreakWithFreezes(streakDates, banked, priorDays);
    const days = new Set(streakDates.map((d) => new Date(d).toDateString()));
    const priorSet = new Set([...priorDays, ...res.freezeDaysUsed]);
    // Two-letter Georgian abbreviations don't survive 10px: "კვ" reads as "33"
    // (both კ and ვ are 3-shaped glyphs) and "სა" is ambiguous between
    // სამშაბათი and შაბათი. These are the standard three-letter forms.
    const KA_DAYS = ["კვი", "ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ"];
    const week: { label: string; done: boolean; frozen: boolean; isToday: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toDateString();
      week.push({
        label: KA_DAYS[d.getDay()],
        done: days.has(key),
        frozen: !days.has(key) && priorSet.has(key),
        isToday: i === 0,
      });
    }
    return {
      streak: res.streak,
      last7: week,
      freezesLeft: res.freezesLeft,
      usedFreezeToday: res.usedFreezeToday,
    };
  }, [streakDates, s]);

  // Persist freeze spend/earn back to state when it changes (fire-once per load).
  useEffect(() => {
    if (!user || !s || !streakDates.length) return;
    const banked = s.streakFreezes ?? 2;
    const priorDays = s.freezeDays ?? [];
    const res = computeStreakWithFreezes(streakDates, banked, priorDays);
    const newlyUsed = res.freezeDaysUsed.filter((d) => !priorDays.includes(d));
    if (newlyUsed.length || res.freezesLeft !== banked) {
      const mergedDays = [...priorDays, ...newlyUsed].slice(-30);
      saveBusiness(user.id, { streakFreezes: res.freezesLeft, freezeDays: mergedDays });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streakDates, user]);

  // Record the best Streak, and notice when one has been lost.
  //
  // Deliberately gentle. This fires at the point of highest churn risk, and
  // guilt is what makes someone close an app rather than reopen it. The message
  // leads with what they KEPT, because that part is true and it is the actual
  // argument against giving up.
  useEffect(() => {
    if (!user || !s) return;
    const best = s.bestStreak ?? 0;

    // New record: just store it, say nothing. The Streak card already
    // celebrates growth.
    if (streak > best) {
      saveBusiness(user.id, { bestStreak: streak });
      return;
    }

    // A Streak worth mourning was lost, and we have not said so yet.
    // The threshold of 3 avoids commenting on a one-day lapse.
    const alreadySeen = s.streakBreakSeen ?? 0;
    if (best >= 3 && streak <= 1 && alreadySeen < best) {
      setBrokenStreak(best);
      saveBusiness(user.id, { streakBreakSeen: best });
      track("streak_broken", { best });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streak, user, s]);

  // Streak drama scales with the count (Duolingo-style): bigger flame, richer
  // card, escalating copy, and a progress bar toward the next milestone.
  const streakTier = streak >= 30 ? 4 : streak >= 14 ? 3 : streak >= 7 ? 2 : streak >= 3 ? 1 : 0;
  const nextMilestone = streak >= 30 ? null : streak >= 14 ? 30 : streak >= 7 ? 14 : streak >= 3 ? 7 : 3;
  const streakMsg =
    streakTier === 4
      ? "ლეგენდარული Streak 👑"
      : streakTier === 3
        ? "ორ კვირაზე მეტი, სერიოზული ხარ 🏆"
        : streakTier === 2
          ? "კვირაზე მეტი, შთამბეჭდავია!"
          : streakTier === 1
            ? "ჩვევა ყალიბდება 💪"
            : streak > 0
              ? "კარგია, ასე გააგრძელე!"
              : "დაიწყე დღეს, ერთი სესია საკმარისია";
  const streakDark = streakTier >= 3;

  // VOCAB-FIRST: vocabulary IS the daily mission — always. Interview stays a
  // side feature in the modules grid, never the recommended focus (it also
  // burns AI tokens; vocabulary is free to serve).
  const focusModuleSlug = "vocabulary";

  if (!s) {
    return (
      <BusinessShell>
        <div className="ka text-ink-muted">იტვირთება...</div>
      </BusinessShell>
    );
  }

  // The dashboard body is gated on `plan`. A user who skipped the placement
  // test has no level, so buildPlan() returned null and the whole page rendered
  // empty behind a "finish setup" card — which then bounced them straight back
  // here, since setup was in fact complete. Build the plan on the fly with a
  // seeded level so the app works immediately; the test stays available.
  let plan = s.plan;
  if (!plan && s.setupCompleted) {
    const seeded: BusinessState = {
      ...s,
      level: s.level ?? ("business_elementary" as any),
    };
    plan = buildPlan(seeded);
    if (plan && user) {
      // Persist so this runs once, not on every dashboard load.
      saveBusiness(user.id, { plan, level: seeded.level, levelEstimated: !s.level } as any);
    }
  }

  // Nudge only about the TEST, and only when the level was never measured.
  // Setup cannot be incomplete here — the gate requires it.
  const levelUnmeasured = !s.testCompleted;

  const focusCopy = MODULE_FOCUS.vocabulary;
  const focusMinutes = plan ? INTENSITY_MINUTES[plan.intensity] : "15 წუთი";
  const focusDoneToday = progress[focusModuleSlug]?.doneToday ?? false;



  const interviewCount = progress.interview?.count ?? 0;
  const vocabSessionsCount = progress.vocabulary?.count ?? 0;
  const allFourMilestone = vocabSessionsCount >= 7;
  const showMilestone = !!plan && allFourMilestone && !s.firstMilestoneAcknowledged;
  const lastReassessmentLabel = lastReassessmentAt
    ? formatDateKa(lastReassessmentAt)
    : "ჯერ არ გაგივლია";

  return (
    <BusinessShell seo={{ title: "ჩემი სწავლება, SpeakBusy", description: "შენი პერსონალური ბიზნეს ინგლისურის სასწავლო გეგმა, დღევანდელი ფოკუსი და პროგრესი.", path: "/path/business/home" }}>
      <Dialog open={nameDialogOpen} onOpenChange={setNameDialogOpen}>
        <DialogContent className="bg-cream border-line">
          <DialogHeader>
            <DialogTitle className="ka text-wine">როგორ დაგიძახოთ?</DialogTitle>
            <DialogDescription className="ka text-ink-muted">
              შეიყვანე შენი სახელი, ამ სახელით მოგმართავთ აპლიკაციაში.
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submitName(); }}
            maxLength={60}
            placeholder="მაგ. ნინო"
            className="ka bg-card border-line"
          />
          <DialogFooter>
            <BizButton onClick={submitName} disabled={savingName || !nameInput.trim()}>
              {savingName ? "ინახება..." : "შენახვა"}
            </BizButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 1. Greeting */}
      <header className="mb-6 flex items-end justify-between gap-3">
        <div>
          {/* key: replays the reveal once the name arrives */}
          <RevealHeading
            key={displayName ?? ""}
            as="h1"
            immediate
            text={`გამარჯობა${displayName ? `, ${displayName}` : ""} 👋`}
            className="ka text-[1.7rem] sm:text-3xl font-extrabold tracking-tight text-ink leading-tight"
          />
          {plan && (
            <span
              className="pop-in ka inline-block mt-2 text-[11px] font-semibold text-ink-muted border border-ink/15 px-2.5 py-0.5 rounded-full"
              style={{ ["--i" as string]: 3 }}
            >
              {LEVEL_LABELS[s.level ?? plan.level]}
            </span>
          )}
        </div>
      </header>

      {levelUnmeasured && (
        <BizCard className="rise mb-4">
          <p className="ka text-sm text-ink">
            შენი დონე ვარაუდით არის განსაზღვრული. ზუსტი შეფასებისთვის გაიარე მოკლე ტესტი (no pressure!)
          </p>
          <div className="mt-3">
            <BizButton variant="outline" onClick={() => navigate("/path/business/test")}>
              დონის შეფასება
            </BizButton>
          </div>
        </BizCard>
      )}

      {plan && (
        <>
          {/* Daily streak, drama scales with the count. */}
          <section className="rise mb-5" style={{ ["--i" as string]: 1 }}>
            {/* Paper for a young Streak; from tier 3 the card turns charcoal
                and the cobalt days glow, so a long Streak looks earned. */}
            <div
              className={`rounded-[22px] p-5 transition-colors ${
                streakTier === 4
                  ? "bg-paper-btn text-on-dark border border-gold/60 shadow-[0_22px_44px_-20px_hsl(var(--cta)/0.75)]"
                  : streakTier === 3
                    ? "bg-paper-btn text-on-dark border border-on-dark/10 shadow-[0_18px_40px_-20px_hsl(var(--cta)/0.55)]"
                    : streakTier === 2
                      ? "paper-card ring-2 ring-gold/70"
                      : "paper-card"
              }`}
            >
              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`leading-none ${
                      streakTier >= 3 ? "text-4xl" : streakTier === 2 ? "text-3xl" : "text-2xl"
                    } ${streak === 0 ? "grayscale opacity-50" : "biz-flame"}`}
                  >
                    🔥
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`font-bold leading-tight ${streakTier >= 2 ? "text-2xl" : "text-lg"} ${
                        streakDark ? "text-on-dark" : "text-wine"
                      }`}
                    >
                      {streak}{" "}
                      <span className={`ka text-xs font-semibold ${streakDark ? "text-on-dark/70" : "text-ink-muted"}`}>
                        დღე ზედიზედ{freezesLeft > 0 ? ` · ❄${freezesLeft}` : ""}
                      </span>
                    </p>
                    <p className={`ka text-[10px] mt-0.5 font-semibold ${streakDark ? "text-gold" : "text-ink-muted"}`}>
                      {streakMsg}
                    </p>
                    {(s?.bestStreak ?? 0) > streak && (s?.bestStreak ?? 0) >= 3 && (
                      <p className={`ka text-[9px] mt-0.5 ${streakDark ? "text-on-dark/50" : "text-ink-subtle"}`}>
                        რეკორდი {s?.bestStreak} დღე
                      </p>
                    )}
                    {usedFreezeToday && (
                      <p className={`ka text-[9px] mt-0.5 font-semibold ${streakDark ? "text-info" : "text-wine"}`}>
                        ❄ Streak გადარჩა
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0 justify-between sm:justify-end">
                  {last7.map((d, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <span
                        style={{ ["--i" as string]: i }}
                        className={`w-6 h-6 rounded-full grid place-items-center text-[10px] font-bold transition-colors
                          ${d.done ? "pop-in bg-gold text-white shadow-[0_4px_10px_-4px_hsl(var(--cta)/0.8)]" : d.frozen ? "bg-info/30 border border-info/60" : streakDark ? "border border-on-dark/30 text-transparent" : "border border-ink/25 text-transparent"}
                          ${d.isToday && !d.done && !d.frozen ? "border-gold border-dashed border-2" : ""}`}
                        title={d.frozen ? "გაყინვა გამოყენებულია" : undefined}
                      >
                        {d.done ? "✓" : d.frozen ? "❄" : "·"}
                      </span>
                      <span
                        className={`ka text-[10px] ${
                          d.isToday
                            ? streakDark
                              ? "font-bold text-gold"
                              : "font-bold text-wine"
                            : streakDark
                              ? "text-on-dark/60"
                              : "text-ink-muted"
                        }`}
                      >
                        {d.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {nextMilestone !== null && (
                <div className="mt-3">
                  <div className={`h-1.5 rounded-full overflow-hidden ${streakDark ? "bg-on-dark/15" : "bg-cream"}`}>
                    <div
                      className="bar-grow h-full bg-gold rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.round((streak / nextMilestone) * 100))}%` }}
                    />
                  </div>
                  {/* The bar used to be unlabelled: a gold line under the streak
                      that filled up for no stated reason. Say what it is. */}
                  <p className={`ka text-[10px] mt-1.5 ${streakDark ? "text-on-dark/70" : "text-ink-muted"}`}>
                    კიდევ {Math.max(1, nextMilestone - streak)} დღე → {nextMilestone}-დღიანი „Streak“
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Milestone celebration */}
          {showMilestone && (
            <section className="mb-5 animate-fade-in">
              <div className="relative overflow-hidden rounded-lg bg-panel-soft text-on-dark p-6 border border-wine">
                <div className="relative">
                  <div className="flex items-center gap-2 mb-3">
                    <Award size={16} strokeWidth={2.25} className="text-gold" />
                    <span className="ka text-[10px] uppercase tracking-wider text-gold font-semibold">
                      მიღწევა განბლოკილია
                    </span>
                  </div>
                  <h2 className="ka text-xl font-bold leading-snug">
                    გილოცავ!
                  </h2>
                  <p className="ka text-sm text-on-dark/80 mt-2 leading-relaxed">
                    {/* Was hardcoded as "7", which sat next to a tile showing
                        the real count and contradicted it. */}
                    შენ შეასრულე {interviewCount + vocabSessionsCount} სავარჯიშო სესია.
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="border border-cream/15 rounded-md px-2 py-3">
                      <div className="text-xl font-bold">
                        {interviewCount + vocabSessionsCount}
                      </div>
                      <div className="ka text-[10px] text-on-dark/65 mt-0.5">სესია</div>
                    </div>
                    <div className="border border-cream/15 rounded-md px-2 py-3">
                      <div className="text-xl font-bold">{vocabWordCount}</div>
                      <div className="ka text-[10px] text-on-dark/65 mt-0.5">სიტყვა</div>
                    </div>
                    <div className="border border-cream/15 rounded-md px-2 py-3">
                      <div className="text-xl font-bold">{phraseCount}</div>
                      <div className="ka text-[10px] text-on-dark/65 mt-0.5">ფრაზა</div>
                    </div>
                  </div>
                  <p className="ka text-sm font-semibold text-on-dark/85 mt-4">
                    შეამოწმე, რამდენად მოგემატა ცოდნა: გაიარე ხელახალი შეფასება. არ გინდა? გამოტოვე, no pressure :)
                  </p>
                  <div className="mt-4 flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => {
                        if (user) saveBusiness(user.id, { firstMilestoneAcknowledged: true });
                        navigate("/path/business/reassessment");
                      }}
                      className="ka inline-flex items-center justify-center gap-2 bg-panel text-gold hover:bg-panel-soft transition-colors px-5 py-2.5 rounded-md font-bold text-sm"
                    >
                      შეფასების ხელახლა გავლა <ArrowRight size={14} strokeWidth={2.25} />
                    </button>
                    <button
                      onClick={() => {
                        if (user) {
                          const next = saveBusiness(user.id, { firstMilestoneAcknowledged: true });
                          setS(next);
                        }
                      }}
                      className="ka inline-flex items-center justify-center px-5 py-2.5 rounded-md text-sm font-semibold text-on-dark/80 hover:text-on-dark border border-cream/20 hover:border-cream/40 transition-colors"
                    >
                      მოგვიანებით
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {brokenStreak !== null && (
            <BizCard className="rise mb-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="ka text-sm font-bold text-ink">
                    {brokenStreak} დღიანი Streak შეწყდა
                  </p>
                  <p className="ka text-xs text-ink-muted mt-1.5 leading-relaxed">
                    ნასწავლი სიტყვები, პროგრესი და ლექსიკონი ადგილზეა. მარტო
                    Streak დაიწყო თავიდან.
                  </p>
                  {vocabSummary && (
                    <p className="ka text-xs text-wine mt-2 font-semibold">
                      {vocabSummary.known} სიტყვა უკვე იცი. {vocabSummary.percent}% დაფარულია.
                    </p>
                  )}
                  <p className="ka text-xs text-ink-muted mt-2 leading-relaxed">
                    ერთი სესია და ახალი Streak დაიწყება. რეკორდი {brokenStreak} დღეა.
                  </p>
                </div>
                <button
                  onClick={() => setBrokenStreak(null)}
                  aria-label="დახურვა"
                  className="shrink-0 -mt-1 -mr-1 p-1.5 text-ink-subtle hover:text-ink"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>
              <Link
                to="/path/business/vocabulary"
                onClick={() => setBrokenStreak(null)}
                className="press ka mt-4 w-full inline-flex items-center justify-center gap-2 h-12 rounded-xl bg-cta text-cta-fg hover:bg-cta-hover text-sm font-bold"
              >
                სესიის დაწყება
                <ArrowRight size={15} strokeWidth={2.25} />
              </Link>
            </BizCard>
          )}

          {/* Trial banner, shown INSTEAD of the upgrade prompt while the trial
              is live. Framed around what they currently have, not what they are
              about to lose; the countdown supplies the urgency on its own. */}
          {s && isTrialActive(s) && (
            <button
              onClick={() => navigate("/path/business/premium")}
              style={{ ["--i" as string]: 2 }}
              className={`rise press group w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 bg-paper-btn border border-on-dark/10 text-left shadow-[0_14px_30px_-18px_rgba(0,0,0,0.6)] hover:bg-paper-btn/90 transition-colors mb-5 ${
                trialEndingSoon(s) ? "ring-2 ring-gold/70" : ""
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-gold shrink-0"><Star size={16} className="fill-gold" /></span>
                <div className="min-w-0">
                  <p className="ka text-[13px] font-bold text-on-dark truncate">
                    {trialEndingSoon(s)
                      ? `უფასო პრემიუმს ${trialDaysLeft(s)} დღე დარჩა`
                       : `უფასო პრემიუმი · დარჩა ${trialDaysLeft(s)} დღე`}
                  </p>
                  <p className="ka text-[11px] text-on-dark/70 leading-snug">
                    {trialEndingSoon(s)
                      ? "შეინარჩუნე ულიმიტო წვდომა, ნახე პრემიუმი"
                      : `ულიმიტო სესიები · ${aiSessionsRemaining(s)} AI სესია დარჩა`}
                  </p>
                </div>
              </div>
              <ArrowRight size={15} className="text-gold shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          )}

          {/* Premium banner, persistent, small, gone once premium or on trial */}
          {s && !s.mockPro && !isTrialActive(s) && (
            <button
              onClick={() => navigate("/path/business/premium")}
              style={{ ["--i" as string]: 2 }}
              className="rise press group w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 bg-paper-btn border border-on-dark/10 text-left shadow-[0_14px_30px_-18px_rgba(0,0,0,0.6)] hover:bg-paper-btn/90 transition-colors mb-5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-gold shrink-0"><Star size={16} className="fill-gold" /></span>
                <div className="min-w-0">
                  <p className="ka text-[13px] font-bold text-on-dark truncate">პრემიუმი, ულიმიტო სესიები</p>
                  <p className="ka text-[11px] text-on-dark/70 leading-snug">7 AI სესია კვირაში · გასაუბრებები · დოკუმენტები</p>
                </div>
              </div>
              <ArrowRight size={15} className="text-gold shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          )}

          {/* 2. Today's Focus */}
          <section className="rise mb-6" style={{ ["--i" as string]: 3 }}>
            <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold mb-2 px-1 inline-flex items-center gap-1.5">
              <Target size={12} strokeWidth={2.25} /> დღევანდელი ფოკუსი
            </p>

            {/* Tiki walks in from the left and lies down above the right-hand
                end of the card, where he stays asleep until the page unmounts.
                Keyed on the mount so he replays each time the dashboard opens. */}
            {/* The nap lives in this strip above the card. Once he wakes, the
                strip becomes an empty spacer and the wake animation takes over
                INSIDE the card below, so he jumps down its face. */}
            {/* Keeps all three sheets decoded and rasterised. Without this the
                first paint of a sheet can stall for a frame, which showed as an
                intermittent gap at the stage handovers. */}
            <div aria-hidden className="absolute opacity-0 pointer-events-none" style={{ width: 1, height: 1, overflow: "hidden" }}>
              {["/tiki.png", "/tiki-wake.png", "/tiki-yawn.png"].map((src) => (
                <span key={src} style={{ display: "block", width: 1, height: 1, backgroundImage: `url(${src})` }} />
              ))}
            </div>

            {/* tikiStage is null until the visit count is read, so nothing
                renders for a tick rather than flashing the wrong animation. */}
            {tikiStage === "sleep" ? (
              <div className="relative" style={{ height: 36 }}>
                <TikiCat size={34} restAt={76} walkCycles={5} delay={0.9} />
              </div>
            ) : (
              <div style={{ height: 36 }} />
            )}
            {/* relative + Tiki inside = he jumps down the FRONT of this card and
                lands on its bottom edge. overflow-hidden is deliberately absent
                here, or he would be clipped mid-jump. */}
            {/* Deliberately THEME-INDEPENDENT. Fixed background and fixed text
                colours, so contrast holds in BOTH light and dark mode: theme
                tokens would flip the text light in dark mode and leave it
                unreadable on this pale card.
                Measured contrast: body 8.6:1, muted 5.2:1, both above AA. */}
            <div className="paper-card relative rounded-[26px] p-6 sm:p-7">
              {tikiStage === "wake" && (
                <div className="pointer-events-none absolute inset-0" style={{ left: "76%", right: 0 }}>
                  {/* No delay: any pause here is a gap where the sleeping cat has
                      been unmounted and the waking one has not yet appeared. */}
                  {/* startX/startY put frame 0 exactly where TikiCat left him
                      asleep: 34px left (the two sheets anchor differently) and
                      34px up (he sleeps in the strip above this card). */}
                  {/* size 44, not 34: each sheet was normalised so its tallest
                      frame fills the cell, and the tallest pose differs between
                      sheets, so the same number renders the cat at 77% here.
                      44 makes him the same physical size as the walking cat.
                      startY is -size so his feet sit on the card's top edge. */}
                  <TikiWake size={44} startX={-26} startY={-44} driftX={16} delay={3.5} />
                </div>
              )}

              {/* The routine, on the spot TikiWake left him: bottom edge of this
                  card, offset by the 16px the jump drifted him right. */}

              {/* Yawn, on the spot the routine leaves him. size 44 not 68: the
                  cat fills 0.985 of the cell in this sheet against 0.641 in the
                  boxing one, so equal numbers would shrink him by a third.
                  translateX(-13) computed from both sheets' base positions. */}
              {tikiStage === "yawn" && (
                <div
                  className="pointer-events-none absolute"
                  style={{ left: "76%", bottom: 0, transform: "translateX(-13px)", zIndex: 30 }}
                >
                  <TikiYawn key={yawnRound} size={44} fps={6} delay={yawnRound === 0 ? 4 : 0} />
                </div>
              )}
              <div className="relative">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="ka text-[10px] uppercase tracking-wider font-semibold text-ink-muted">
                    {focusDoneToday ? "დღევანდელი მისია შესრულებულია" : "შენი დღევანდელი მისია"}
                  </span>
                  {focusDoneToday ? (
                    <span className="ka text-[10px] inline-flex items-center gap-1 border border-wine/25 px-2 py-0.5 rounded-md font-semibold text-ink-muted">
                      <Check size={11} strokeWidth={2.5} /> დასრულდა
                    </span>
                  ) : (
                    <span className="ka text-[10px] inline-flex items-center gap-1 text-ink-muted">
                      <Clock size={11} strokeWidth={2.25} /> ~{focusMinutes}
                    </span>
                  )}
                </div>
                <h2 className="ka text-2xl font-extrabold tracking-tight leading-snug">
                  {focusDoneToday ? focusCopy.doneTitle : focusCopy.title}
                </h2>
                <p className="ka text-sm mt-2 leading-relaxed text-ink-muted">
                  {focusDoneToday ? focusCopy.doneSubtitle : focusCopy.subtitle}
                </p>
                {focusDoneToday && (s?.mockPro || isTrialActive(s)) && scenarioToday && (
                  <p className="ka text-[11px] font-semibold mt-2 text-ink-muted">
                    🎬 შემდეგი სესია, სცენარი: {scenarioToday.titleKa}
                  </p>
                )}
                {!focusDoneToday && (
                  <div className="mt-3 space-y-2">
                    {scenarioToday && (
                      <p className="ka text-[11px] font-semibold text-ink-muted">
                        🎬 სცენარი: {scenarioToday.titleKa}
                      </p>
                    )}
                    <p className="ka text-[11px] text-ink-muted">
                      ლექსიკონში {vocabWordCount} სიტყვა გაქვს
                    </p>
                    <p className="ka text-[11px] text-ink-muted">
                      {vocabNewToday > 0
                        ? `${vocabNewToday} ახალი სიტყვა · ${vocabReviewToday} გასამეორებელი`
                        : vocabReviewToday > 0
                        ? `${vocabReviewToday} გასამეორებელი სიტყვა`
                        : "გამეორების სესია, ყველაზე რთული სიტყვები"}
                    </p>
                  </div>
                )}
                <div className="mt-5 flex flex-col sm:flex-row gap-2">
                  {/* Premium: the day is never "over", offer the next session. */}
                  {focusDoneToday && (s?.mockPro || isTrialActive(s)) && (
                    <button
                      onClick={() => navigate("/path/business/module/vocabulary")}
                      className="press group ka inline-flex items-center justify-center gap-2 h-12 bg-cta text-cta-fg hover:bg-cta-hover shadow-[0_12px_26px_-12px_hsl(var(--cta)/0.75)] transition-colors px-6 rounded-xl font-bold text-[15px] w-full sm:w-auto"
                    >
                      კიდევ ერთი სესია ⭐
                      <ArrowRight size={14} strokeWidth={2.25} />
                    </button>
                  )}
                  <button
                    onClick={() =>
                      navigate(focusDoneToday ? "/path/business/lexicon?tab=words" : "/path/business/module/vocabulary")
                    }
                    className={`press group ka inline-flex items-center justify-center gap-2 h-12 transition-colors px-6 rounded-xl font-bold text-[15px] w-full sm:w-auto ${
                      focusDoneToday
                        ? "bg-paper-btn text-paper-btn-fg hover:bg-paper-btn/90"
                        : "bg-cta text-cta-fg hover:bg-cta-hover shadow-[0_12px_26px_-12px_hsl(var(--cta)/0.75)]"
                    }`}
                  >
                    {focusDoneToday ? "ნასწავლი სიტყვების ნახვა" : "დაწყება"}
                    <ArrowRight size={14} strokeWidth={2.25} />
                  </button>
                </div>
              </div>
            </div>
          </section>


          {!hasResume && (
            <BizCard className="rise mb-6 border-dashed">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                    პერსონალიზაცია
                  </p>
                  <p className="ka text-sm font-semibold text-wine mt-1">
                    ატვირთე რეზიუმე
                  </p>
                  <p className="ka text-xs text-ink-muted mt-1">
                    გაკვეთილები მოერგება შენს პროფესიონალურ გამოცდილებას.
                  </p>
                </div>
                <Link
                  to="/path/business/resume"
                  className="ka text-xs text-wine underline underline-offset-2 shrink-0 mt-1 inline-flex items-center gap-1"
                >
                  ატვირთვა <ArrowRight size={12} strokeWidth={2.25} />
                </Link>
              </div>
            </BizCard>
          )}

          {/* 5. More, compact rows for everything that used to be big cards */}
          <section className="rise mb-6" style={{ ["--i" as string]: 5 }}>
            <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold mb-2 px-1">
              მეტი
            </p>
            <div className="paper-card rounded-[22px] overflow-hidden divide-y divide-line/70">
              {/* Review-only practice. The mode existed in the code for months
                  with nothing able to start it. Unlimited for everyone: it
                  hands out no new words, so there is nothing to meter. */}
              <MoreRow
                icon={<RefreshCw size={15} strokeWidth={2} />}
                title="გამეორება"
                sub="მხოლოდ ნასწავლი სიტყვები, ახალი არ დაემატება"
                onClick={() => navigate("/path/business/vocabulary?mode=review")}
              />
              <MoreRow
                icon={<Briefcase size={15} strokeWidth={2} />}
                title="გასაუბრება"
                sub="ივარჯიშე შენს რეზიუმეზე მორგებულ კითხვებზე"
                onClick={() => navigate("/path/business/module/interview")}
              />
              <MoreRow
                icon={<FileText size={15} strokeWidth={2} />}
                title="დოკუმენტების ასისტენტი"
                sub="იმეილი, რეზიუმე და სამოტივაციო წერილი შენი მონაცემებით"
                onClick={() => navigate("/path/business/documents")}
              />
              <MoreRow
                icon={<User size={15} strokeWidth={2} />}
                title="თვითპრეზენტაცია"
                sub="წარადგინე თავი გასაუბრებაზე, networking-ზე და LinkedIn-ზე"
                onClick={() => navigate("/path/business/self-introduction")}
              />
              <MoreRow
                icon={<Award size={15} strokeWidth={2} />}
                title="დონის შეფასება"
                sub={`ბოლო: ${lastReassessmentLabel}`}
                onClick={() => navigate("/path/business/reassessment")}
              />
              <MoreRow
                icon={<Target size={15} strokeWidth={2} />}
                title="სრული გეგმა"
                sub="შენი მიზნები, ინტენსივობა და სფეროები"
                onClick={() => navigate("/path/business/plan")}
              />
              {/* A paying subscriber was still being sold premium in their own
                  menu ("ულიმიტო სესიები და რეალური გასაუბრებები"). For them the
                  same row should lead to their subscription, not to the pitch. */}
              <MoreRow
                icon={<Star size={15} strokeWidth={2} />}
                title="⭐ პრემიუმი"
                sub={s?.mockPro === true ? "შენი გამოწერა და სტატუსი" : "ულიმიტო სესიები და რეალური გასაუბრებები"}
                onClick={() => navigate("/path/business/premium")}
              />
            </div>
          </section>

          {/* 6. Progress */}
          <section className="rise" style={{ ["--i" as string]: 6 }}>
            <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold mb-2 px-1 inline-flex items-center gap-1.5">
              <BarChart2 size={12} strokeWidth={2.25} /> პროგრესი
            </p>
            <BizCard>
              {/* Overall vocabulary progress, the number that makes months of
                  work visible. Weighted rather than mastered-only: mastery needs
                  correct answers across three separate days, so a user with
                  weeks of effort can still have very few "known" words. Showing
                  only those would report ~1% after 18 sessions. */}
              {vocabSummary && (
                <div className="mb-4 pb-4 border-b border-line">
                  <div className="flex items-end justify-between mb-2">
                    <div>
                      <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                        ბიზნეს ლექსიკა
                      </p>
                      <p className="ka text-[11px] text-ink-subtle mt-0.5">
                        {/* "ვსწავლობ" counts every word met but not yet known.
                            Splitting out the weak ones left them in no bucket
                            at all: after a first session the line read
                            "0 ვიცი · 0 ვსწავლობ" with six words in progress. */}
                        {vocabSummary.known} ვიცი · {vocabSummary.learning} ვსწავლობ ·{" "}
                        {vocabSummary.fresh} ახალი
                      </p>
                    </div>
                    <p className="text-3xl font-extrabold text-ink tabular-nums leading-none">
                      <CountNum value={vocabSummary.percent} />%
                    </p>
                  </div>

                  <div className="h-2.5 rounded-full bg-cream overflow-hidden">
                    {/* Two segments: solid for mastered, lighter for in-progress,
                        so the bar shows momentum rather than only finished work. */}
                    <div className="bar-grow h-full flex">
                      <div
                        className="h-full bg-wine transition-all duration-700"
                        style={{ width: `${(vocabSummary.known / vocabSummary.total) * 100}%` }}
                      />
                      <div
                        className="h-full bg-gold transition-all duration-700"
                        style={{
                          width: `${((vocabSummary.learning * 0.5 + vocabSummary.fresh * 0.15) / vocabSummary.total) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Stat label="🔥 Streak" value={streak} />
                <Stat label="ბიზნეს სიტყვები" value={vocabWordCount} />
                <Stat label="გასაუბრებები" value={interviewCount} />
                <Stat label="სესიები სულ" value={interviewCount + (progress.vocabulary?.count ?? 0)} />
              </div>
              <Link
                to="/path/business/lexicon"
                className="press group ka mt-4 w-full inline-flex items-center justify-between gap-2 px-4 h-12 rounded-xl bg-paper-btn text-paper-btn-fg hover:bg-paper-btn/90 transition-colors text-sm font-bold"
              >
                <span className="flex items-center gap-2">
                  <Library size={15} strokeWidth={2} />
                  <span>ჩემი ლექსიკონი</span>
                </span>
                <ArrowRight size={14} strokeWidth={2.25} />
              </Link>
            </BizCard>
          </section>

          <SocialRow />

          {milestoneCelebration !== null && (
            <MilestoneCelebration
              pct={milestoneCelebration}
              onClose={() => setMilestoneCelebration(null)}
            />
          )}
        </>
      )}
      {/* the daily word games: the same small chip as on the landing page */}
      <WordGameChip />
    </BusinessShell>
  );
}

function MoreRow({
  icon,
  title,
  sub,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-cream active:bg-cream transition-colors"
    >
      <span className="w-9 h-9 rounded-xl bg-paper-btn text-paper grid place-items-center shrink-0 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105">
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="ka block text-sm font-semibold text-wine">{title}</span>
        {/* Was `truncate`: on a 390px phone every one of these Georgian
            subtitles was cut mid-word with an ellipsis. Wrapping is free —
            the row just gets a second line. */}
        <span className="ka block text-[11px] text-ink-muted mt-0.5 leading-snug">{sub}</span>
      </span>
      <ArrowRight size={14} strokeWidth={2.25} className="text-ink-muted shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-gold" />
    </button>
  );
}

// Rotating social prompts. A single fixed line stops being seen after about a
// week — the eye learns to skip it. Rotating gives the same slot several
// reasons to be noticed, without ever nagging.
const SOCIAL_PROMPTS = [
  "მოგვწერე, რას ფიქრობ",
  "გამოგვიწერე სოციალურ ქსელებში",
  "ნახე სიახლეები სოციალურ ქსელებში",
  "იდეა გაქვს? გაგვიზიარე",
  "რა უნდა გავაუმჯობესოთ?",
  "შემოგვიერთდი სოციალურ ქსელებში",
];

/**
 * Milestone celebration. Full-screen, dismissible, shown once per 10% reached.
 *
 * The word "ბიზნესმენი" is exactly ten letters, so each 10% reveals one more —
 * the user spells out what they are becoming. That gives an abstract percentage
 * something concrete to reach for, and the unrevealed letters show how far is
 * left without needing a second number.
 */
function MilestoneCelebration({ pct, onClose }: { pct: number; onClose: () => void }) {
  const earned = milestoneLetters(pct);
  const rest = MILESTONE_WORD.slice(earned.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-5 bg-panel/70 backdrop-blur-sm animate-[bizFade_.3s_ease-out_both]"
      onClick={onClose}
    >
      <MilestoneConfetti />
      <div
        className="pop-in relative w-full max-w-sm rounded-3xl bg-paper-btn border border-on-dark/10 text-on-dark p-7 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-5xl">🎉</div>

        <p className="ka text-2xl font-bold mt-4">{pct}% დაძლეულია</p>

        {/* Earned letters in gold, the rest faded, progress you can see. */}
        <p className="mt-5 text-3xl font-extrabold tracking-wide">
          <span className="text-gold">{earned}</span>
          <span className="text-on-dark/25">{rest}</span>
        </p>

        <p className="ka text-sm text-on-dark/80 mt-4 leading-relaxed">
          „ბიზნესმენი“-დან <b className="text-gold">„{earned}“</b> უკვე ხარ.
        </p>

        {pct === 100 && (
          <p className="ka text-sm text-gold font-bold mt-3">
            სრული ლექსიკა დაძლეულია, გილოცავ!
          </p>
        )}

        <button
          onClick={onClose}
          className="press ka mt-6 w-full h-12 rounded-2xl bg-cta text-cta-fg hover:bg-cta-hover text-sm font-bold"
        >
          გავაგრძელოთ
        </button>
      </div>
    </div>
  );
}

function MilestoneConfetti() {
  const pieces = useMemo(() => {
    const colors = ["#2B4EFF", "#C4BBA8", "#F8F5F0", "#7D93FF"];
    return Array.from({ length: 40 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 400,
      duration: 1600 + Math.random() * 1200,
      color: colors[i % colors.length],
      size: 6 + Math.round(Math.random() * 7),
      rot: Math.round(Math.random() * 360),
    }));
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" data-milestone-confetti aria-hidden>
      {/* Keyframes defined locally: bizConfettiFall is used by the vocab module
          but lives in a global stylesheet, and this component must not silently
          fail to animate if that changes. Duplicating six lines is cheaper than
          a celebration that does nothing. */}
      <style>{`
        @keyframes bizConfettiFall {
          0%   { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(105vh) rotate(720deg); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-milestone-confetti] span { animation: none !important; opacity: 0 !important; }
        }
      `}</style>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0 rounded-sm"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.4,
            background: p.color,
            transform: `rotate(${p.rot}deg)`,
            animation: `bizConfettiFall ${p.duration}ms ease-in ${p.delay}ms forwards`,
          }}
        />
      ))}
    </div>
  );
}

function SocialRow() {
  // useMemo keyed to nothing: chosen once per mount, so a re-render mid-session
  // cannot swap the text under the user mid-glance.
  const prompt = useMemo(
    () => SOCIAL_PROMPTS[Math.floor(Math.random() * SOCIAL_PROMPTS.length)],
    [],
  );
  return (
    <div className="mt-6 pt-5 border-t border-line flex flex-col items-center gap-3">
      <p className="ka text-[12px] text-ink-muted text-center">{prompt}</p>
      <div className="flex items-center gap-2">
        <a
          href="https://www.instagram.com/speakbusy/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="SpeakBusy Instagram-ზე"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-card text-wine text-xs font-semibold hover:border-wine/40 transition-colors"
        >
          <Instagram size={14} strokeWidth={2.25} />
          Instagram
        </a>
        <a
          href="https://www.tiktok.com/@speakbusy"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="SpeakBusy TikTok-ზე"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-card text-wine text-xs font-semibold hover:border-wine/40 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 1 1 .77-5.06V9.7a5.66 5.66 0 0 0-.77-.05 5.68 5.68 0 1 0 5.68 5.68V8.99a7.35 7.35 0 0 0 4.29 1.37V7.27a4.29 4.29 0 0 1-3.23-1.45z" />
          </svg>
          TikTok
        </a>
      </div>
    </div>
  );
}

/** A number that counts up from zero when it first appears. */
function CountNum({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useCountUp(ref, value, true, 1100);
  return (
    <span ref={ref} className="tabular-nums">
      {value}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-cream border border-line rounded-xl px-3.5 py-3">
      <div className="text-2xl font-extrabold text-ink">
        <CountNum value={value} />
      </div>
      <div className="ka text-[11px] text-ink-muted mt-0.5">{label}</div>
    </div>
  );
}