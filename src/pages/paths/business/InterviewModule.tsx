import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { useDisplayName } from "@/hooks/useDisplayName";
import { supabase } from "@/integrations/supabase/client";
import BusinessShell, { BizCard, BizButton } from "./BusinessShell";
import { BusinessState, FIELD_LABELS, PRIORITY_LABELS, aiSessionsRemaining, aiWeeklyLimit, aiLocked, shouldOfferTrial, pullBusinessFromSupabase, tryConsumeAiSession, trialUnlockProgress, TRIAL_AI_UNLOCK_WORDS, isTrialActive} from "./lib/state";
import AiLockedCard from "./AiLockedCard";
import { interviewStep, extractPreviouslyLearned, type CurriculumStep, type PreviouslyLearned } from "./lib/curriculum";
import { randomRoleCard, type RoleCard } from "./lib/roleCards";

type Briefing = {
  companyName: string;
  companyType: string;
  industryKa: string;
  roleTitle: string;
  roleTitleKa: string;
  interviewerName: string;
  interviewerTitle: string;
  aboutCompanyKa: string;
  whatToExpectKa: string;
  focusAreasEn?: string[];
};

type WarmUpOption = { label: string; text: string; isBetter: boolean; whyKa: string; why?: string };
type WarmUpItem = { promptKa: string; contextEn: string; options: WarmUpOption[] };

type SessionData = {
  scenarioKey: string;
  briefing: Briefing;
  stages: string[];
  stageLabelsKa: Record<string, string>;
  warmUp: WarmUpItem[];
  openingLineEn: string;
  estimatedMinutes: number;
  tomorrowTeaseKa: string;
};

type Turn = { role: "interviewer" | "candidate"; text: string };

type PhraseHighlight = { phraseEn: string; praiseKa: string; ka: string };
type MiniQuiz = {
  promptKa: string;
  options: { label: string; text: string; isBetter: boolean; whyKa: string; why?: string }[];
};

type ReplyData = {
  interviewerText: string;
  scoreDelta: number;
  phraseHighlight: PhraseHighlight | null;
  miniQuiz: MiniQuiz | null;
};

type Verdict = { verdict: "strong" | "average" | "weak"; messageEn: string; headlineKa: string };

type DebriefData = {
  summaryKa: string;
  wentWell: { momentKa: string; phraseEn: string; whyKa: string; why?: string }[];
  hurtChances: { momentKa: string; phraseEn: string; whyKa: string; why?: string }[];
  keyPhrases: { en: string; ka: string; whenKa: string }[];
  practiceNextKa: string;
  modelAnswers?: { questionEn: string; theirAnswerKa: string; modelAnswerEn: string; whyStrongerKa: string; whyStronger?: string }[];
  vocabulary: { en: string; ka: string; exampleEn: string; exampleKa: string }[];
};

// ---- Premium gating ----
// REAL mode (actual posting + resume) is the premium feature. While payments
// aren't live it stays open with a premium badge; once subscriptions launch,
// flip PAYMENTS_LIVE and it locks for free users automatically.
const PAYMENTS_LIVE = true; // gating active (mock premium unlocks it)

type Step = "loading" | "resumeOffer" | "picker" | "posting" | "matchedPosting" | "briefing" | "warmup" | "interview" | "verdict" | "debrief" | "done";

// A row is only worth offering as "continue" if it is unfinished, not
// explicitly abandoned, has at least one real turn, and is fresh. Resuming a
// two-week-old interview is worse than starting clean.
const RESUME_MAX_AGE_MS = 24 * 60 * 60 * 1000;

type ResumableRow = {
  id: string;
  created_at: string;
  transcript: Turn[];
  session_data: SessionData & {
    mode?: Mode;
    stageIdx?: number;
    turnInStage?: number;
    score?: number;
    highlights?: PhraseHighlight[];
  };
};
type Mode = "real" | "matched" | "random";

// How many interviewer turns per stage by intensity
function stagePlan(intensity: string): Record<string, number> {
  if (intensity === "light") {
    return { small_talk: 1, background: 2, situational: 2, closing: 2 };
  }
  if (intensity === "intensive" || intensity === "deadline") {
    return { small_talk: 1, background: 3, situational: 3, curveball: 2, closing: 2 };
  }
  return { small_talk: 1, background: 2, situational: 2, curveball: 1, closing: 2 };
}

export default function InterviewModule() {
  const { user } = useAuth();
  const { displayName } = useDisplayName();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("loading");
  const [biz, setBiz] = useState<BusinessState | null>(null);
  // Unified weekly AI budget (shared with documents + self-intro).
  const isPaidUser = biz?.mockPro === true;
  const aiRemaining = aiSessionsRemaining(biz);
  const aiLimit = aiWeeklyLimit(biz);
  const aiEmpty = aiRemaining <= 0;
  const aiLockedHint = isPaidUser
    ? "ამ კვირის AI სესიები ამოწურულია, ორშაბათს განახლდება"
    : "ამ კვირის AI სესიები ამოწურულია";
  // No AI access at all (free tier, no active trial) — show the locked card
  // rather than a spent-quota message, which would imply they once had some.
  const noAiAccess = aiLocked(biz);
  // Trial users unlock AI by learning 20 words. Loaded here because the gate is
  // computed from vocabulary progress, not from the state blob.
  const [unlockWords, setUnlockWords] = useState<number | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data } = await supabase
          .from("business_vocab_progress")
          .select("confidence, manual_label")
          .eq("user_id", user.id);
        if (!cancelled) setUnlockWords(trialUnlockProgress(data ?? []));
      } catch {
        if (!cancelled) setUnlockWords(0);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  // Gate applies only during an active trial; paying users are never gated.
  const trialGateClosed =
    !noAiAccess && isTrialActive(biz) && unlockWords !== null &&
    unlockWords < TRIAL_AI_UNLOCK_WORDS;

  const [session, setSession] = useState<SessionData | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ total: number }>({ total: 0 });
  const [curriculum, setCurriculum] = useState<CurriculumStep | null>(null);
  const [previouslyLearned, setPreviouslyLearned] = useState<PreviouslyLearned | null>(null);

  // mode selection
  const [mode, setMode] = useState<Mode | null>(null);
  const [hasResume, setHasResume] = useState(false);
  const [resume, setResume] = useState<any | null>(null);
  const [resumable, setResumable] = useState<ResumableRow | null>(null);
  // Leaving mid-interview used to mean navigating away and hoping: there was no
  // exit control at all. The transcript is checkpointed after every answer and
  // the weekly session is charged once per interview row, so walking out and
  // coming back costs nothing — the user just had no way to know that.
  const [confirmExit, setConfirmExit] = useState(false);
  const [jobPosting, setJobPosting] = useState("");
  const [matchedPostingText, setMatchedPostingText] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  // warmup
  const [warmupIdx, setWarmupIdx] = useState(0);
  const [warmupChoice, setWarmupChoice] = useState<number | null>(null);

  // interview state
  const [history, setHistory] = useState<Turn[]>([]);
  const [stageIdx, setStageIdx] = useState(0);
  const [turnInStage, setTurnInStage] = useState(0); // interviewer turns already given in this stage
  const [candidateText, setCandidateText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [score, setScore] = useState(0);
  const [highlights, setHighlights] = useState<PhraseHighlight[]>([]);
  const [activeHighlight, setActiveHighlight] = useState<PhraseHighlight | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<MiniQuiz | null>(null);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  // verdict + debrief
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [debrief, setDebrief] = useState<DebriefData | null>(null);
  const [savedCount, setSavedCount] = useState(0);

  const chatRef = useRef<HTMLDivElement>(null);

  const intensity = biz?.plan?.intensity || biz?.intensity || "standard";
  const plan = useMemo(() => stagePlan(intensity), [intensity]);
  const stages = session?.stages || [];
  const currentStage = stages[stageIdx];
  const remainingInStage = currentStage ? (plan[currentStage] || 1) - turnInStage : 0;

  // Load context (business state, history, curriculum, resume) then show the mode picker.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const cur = await pullBusinessFromSupabase(user.id);
        if (cancelled) return;
        setBiz(cur);

        const { data: recent } = await supabase
          .from("business_interview_sessions")
          .select("id, created_at, role_title, completed, abandoned, transcript, session_data")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20);

        // Stats + curriculum count ONLY genuinely finished interviews. Resumed
        // or half-finished rows never reach this filter (completed stays false
        // until completeSession runs).
        const completed = (recent || []).filter((r: any) => r.completed);
        setStats({ total: completed.length });


        const curStep = interviewStep(completed.length);
        setCurriculum(curStep);
        const lastCompleted = completed[0] || null;
        setPreviouslyLearned(extractPreviouslyLearned(lastCompleted, curStep.titleKa));

        const resumableRow = (recent || []).find((r: any) => {
          if (r.completed || r.abandoned) return false;
          if (!Array.isArray(r.transcript) || r.transcript.length < 1) return false;
          if (!r.session_data?.briefing) return false;
          return Date.now() - new Date(r.created_at).getTime() < RESUME_MAX_AGE_MS;
        }) as unknown as ResumableRow | undefined;
        if (!cancelled) setResumable(resumableRow || null);

        // Load latest resume (for real/matched modes)
        const { data: resumeRow } = await supabase
          .from("business_resumes")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!cancelled) {
          setResume(resumeRow || null);
          setHasResume(!!resumeRow);
        }

        if (!cancelled) setStep(resumableRow ? "resumeOffer" : "picker");
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || "ჩატვირთვა ვერ მოხერხდა.");
          setStep("picker");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Fire the session once the user has picked a mode (and supplied a posting for "real").
  async function startSession(chosen: Mode, postingText?: string) {
    if (!user || starting) return;
    setStarting(true);
    setError(null);
    const budget = await tryConsumeAiSession(user.id);

    if (!budget.ok) {
      setError(isPaidUser
        ? "ამ კვირის 7 AI სესია ამოწურულია, ორშაბათს განახლდება."
        : "ამ კვირის AI სესია გამოყენებულია. ⭐ პრემიუმი გაძლევს 7-ს კვირაში.");
      setStarting(false);
      return;
    }
    setBiz(await pullBusinessFromSupabase(user.id));
    setStep("loading");
    try {
      const cur = biz || (await pullBusinessFromSupabase(user.id));
      const p = cur.plan;

      // RANDOM mode: use a pre-made role card — zero AI setup cost.
      if (chosen === "random") {
        const { data: recent } = await supabase
          .from("business_interview_sessions")
          .select("scenario_key")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10);
        const usedKeys = (recent || []).map((r: any) => r.scenario_key).filter(Boolean);
        const card: RoleCard = randomRoleCard(usedKeys);
        const s: SessionData = {
          scenarioKey: card.scenarioKey,
          briefing: card.briefing as any,
          stages: ["small_talk", "background", "situational", "curveball", "closing"],
          stageLabelsKa: {
            small_talk: "გახურება",
            background: "გამოცდილება",
            situational: "სიტუაცია",
            curveball: "უცაბედი კითხვა",
            closing: "დახურვა",
          },
          warmUp: card.warmUp as any,
          openingLineEn: card.openingLineEn,
          estimatedMinutes: card.estimatedMinutes,
          tomorrowTeaseKa: "შემდეგი სესია კიდევ უფრო საინტერესო იქნება.",
        } as SessionData;
        setSession(s);
        const { data: inserted, error: insErr } = await supabase
          .from("business_interview_sessions")
          .insert({
            user_id: user.id,
            role_title: card.briefing.roleTitle,
            company_type: card.briefing.companyType,
            scenario_key: card.scenarioKey,
            session_data: { ...s, mode: "random" } as any,
            completed: false,
          })
          .select("id")
          .single();
        // Without an id the final save is skipped silently and the whole
        // interview is lost — say so now rather than at the end.
        if (insErr || !inserted) {
          toast.error("სესია ვერ შეიქმნა, შეამოწმე ინტერნეტი და სცადე ხელახლა");
        } else {
          setSessionId(inserted.id);
        }
        setStep("briefing");
        return;
      }

      // REAL / MATCHED: call the edge function with resume (+ posting for real).
      const curStep = curriculum || interviewStep(stats.total);
      const { data: recent } = await supabase
        .from("business_interview_sessions")
        .select("role_title")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(12);
      const recentRoles = (recent || []).map((r: any) => r.role_title).filter(Boolean);

      const { data, error } = await supabase.functions.invoke("business-interview", {
        body: {
          action: "session",
          mode: chosen,
          resume: resume || null,
          jobPosting: chosen === "real" ? (postingText || jobPosting) : null,
          level: p?.level || cur.level || "business_intermediate",
          intensity: p?.intensity || cur.intensity || "standard",
          fields: (p?.fields || cur.field || []).map(
            (f) => FIELD_LABELS[f as keyof typeof FIELD_LABELS] || String(f),
          ),
          goals: (p?.mainGoals || cur.mainPriority || []).map(
            (g) => PRIORITY_LABELS[g as keyof typeof PRIORITY_LABELS] || String(g),
          ),
          recentRoles,
          curriculumTopicKey: curStep.key,
          curriculumTopicTitleKa: curStep.titleKa,
          curriculumGuidance: curStep.guidanceEn,
          curriculumStep: curStep.step,
          curriculumTotal: curStep.total,
          curriculumCycle: curStep.cycle,
          previouslyLearned,
        },
      });
      if (error) throw error;
      const s = data as SessionData & { jobPostingEn?: string };
      if (!s?.briefing) throw new Error("Invalid session");
      setSession(s);

      const { data: inserted, error: insErr } = await supabase
        .from("business_interview_sessions")
        .insert({
          user_id: user.id,
          role_title: s.briefing.roleTitle,
          company_type: s.briefing.companyType,
          scenario_key: s.scenarioKey,
          session_data: { ...s, mode } as any,
          completed: false,
        })
        .select("id")
        .single();
      if (insErr || !inserted) {
        toast.error("სესია ვერ შეიქმნა, შეამოწმე ინტერნეტი და სცადე ხელახლა");
      } else {
        setSessionId(inserted.id);
      }

      // Matched mode: show the invented posting first, then briefing.
      if (chosen === "matched" && s.jobPostingEn) {
        setMatchedPostingText(s.jobPostingEn);
        setStep("matchedPosting");
      } else {
        setStep("briefing");
      }
    } catch (e: any) {
      setError(e?.message || "სესიის ჩატვირთვა ვერ მოხერხდა.");
      setStep("picker");
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [history, thinking]);

  function startInterview() {
    if (!session) return;
    setHistory([{ role: "interviewer", text: session.openingLineEn }]);
    setStageIdx(0);
    setTurnInStage(1);
    setStep("interview");
  }

  // ---- Resume ----
  // Rehydrates an interrupted interview straight into the interview step. No
  // AI call happens here, and no quota is claimed: the row already carries
  // quota_charged = true from its first reply, and the server's conditional
  // UPDATE (... AND quota_charged = false) will simply match zero rows on the
  // next reply, so a resumed interview never costs a second weekly session.
  function resumeSession(row: ResumableRow) {
    const sd = row.session_data;
    setSession(sd as SessionData);
    setSessionId(row.id);
    setMode((sd.mode as Mode) || "random");
    setHistory(Array.isArray(row.transcript) ? row.transcript : []);
    setStageIdx(typeof sd.stageIdx === "number" ? sd.stageIdx : 0);
    setTurnInStage(typeof sd.turnInStage === "number" ? sd.turnInStage : 1);
    setScore(typeof sd.score === "number" ? sd.score : 0);
    setHighlights(Array.isArray(sd.highlights) ? sd.highlights : []);
    setResumable(null);
    setStep("interview");
  }

  // Starting fresh marks the old row abandoned so it is never offered again.
  // We do NOT set completed = true — stats and curriculum count completed rows,
  // and an abandoned interview must not inflate them.
  async function discardResumable() {
    const row = resumable;
    setResumable(null);
    setStep("picker");
    if (row && user) {
      await supabase
        .from("business_interview_sessions")
        .update({ abandoned: true })
        .eq("id", row.id)
        .eq("user_id", user.id);
    }
  }

  // One cheap UPDATE per turn so an interrupted interview can be picked up
  // exactly where it stopped, including the turns before the interruption.
  async function persistTurn(
    turns: Turn[],
    nextStageIdx: number,
    nextTurnInStage: number,
    nextScore: number,
    nextHighlights: PhraseHighlight[],
  ) {
    if (!sessionId || !session) return;
    try {
      await supabase
        .from("business_interview_sessions")
        .update({
          transcript: turns as any,
          session_data: {
            ...session,
            mode,
            stageIdx: nextStageIdx,
            turnInStage: nextTurnInStage,
            score: nextScore,
            highlights: nextHighlights,
          } as any,
        })
        .eq("id", sessionId);
    } catch {
      // Non-fatal: losing one checkpoint only costs resume precision.
    }
  }

  async function submitAnswer() {
    if (!session || !candidateText.trim() || thinking) return;
    if (!sessionId) {
      setError("სესია ვერ შეინახა, დაბრუნდი და დაიწყე ხელახლა.");
      return;
    }
    const answer = candidateText.trim();
    const next: Turn[] = [...history, { role: "candidate", text: answer }];
    setHistory(next);
    setCandidateText("");
    setThinking(true);
    setError(null);

    try {
      // Decide: should we advance stage after this answer?
      const willEndStage = remainingInStage <= 1;
      const stageForCall = currentStage || stages[stages.length - 1];

      const { data, error } = await supabase.functions.invoke("business-interview", {
        body: {
          action: "reply",
          // Required: the server charges the weekly session on the first reply,
          // gated by this row's persisted quota_charged flag.
          sessionId,
          level: biz?.plan?.level || biz?.level || "business_intermediate",

          briefing: session.briefing,
          stage: stageForCall,
          history: next,
          candidateAnswer: answer,
          remainingQuestions: Math.max(1, remainingInStage),
        },
      });
      if (error) throw error;
      const r = data as ReplyData;

      // The weekly session is charged SERVER-SIDE on the first reply of an
      // interview, so the header ("N/7 AI სესია") was a reply behind: it still
      // read 6/7 while the database had already moved to 5 left. Re-read once,
      // on the turn that does the charging.
      if (turnInStage === 1 && stageIdx === 0 && user) {
        pullBusinessFromSupabase(user.id).then(setBiz).catch(() => { /* display only */ });
      }

      const nextScore = score + (r.scoreDelta || 0);
      setScore(nextScore);
      const nextHighlights = r.phraseHighlight ? [...highlights, r.phraseHighlight] : highlights;
      if (r.phraseHighlight) {
        setHighlights(nextHighlights);
        setActiveHighlight(r.phraseHighlight);
        setTimeout(() => setActiveHighlight(null), 3200);
      }
      const after: Turn[] = [...next, { role: "interviewer", text: r.interviewerText }];
      setHistory(after);

      if (r.miniQuiz && !activeQuiz) {
        setActiveQuiz(r.miniQuiz);
        setQuizChoice(null);
      }

      const isLastTurn = willEndStage && stageIdx + 1 >= stages.length;
      const nextStageIdx = willEndStage && !isLastTurn ? stageIdx + 1 : stageIdx;
      const nextTurnInStage = willEndStage ? 1 : turnInStage + 1;

      // Checkpoint before the (slow) verdict call, so an interruption there
      // still leaves a fully resumable transcript.
      await persistTurn(after, nextStageIdx, nextTurnInStage, nextScore, nextHighlights);

      if (willEndStage) {
        if (isLastTurn) {
          // interview done — go to verdict
          await getVerdict(after);
        } else {
          setStageIdx(nextStageIdx);
          setTurnInStage(1);
        }
      } else {
        setTurnInStage(nextTurnInStage);
      }
    } catch (e: any) {
      setError(e?.message || "ვერ მოვიდა პასუხი. სცადე ისევ.");
    } finally {
      setThinking(false);
    }
  }

  async function getVerdict(finalHistory: Turn[]) {
    if (!session) return;
    setThinking(true);
    try {
      const { data, error } = await supabase.functions.invoke("business-interview", {
        body: {
          action: "verdict",
          level: biz?.plan?.level || biz?.level || "business_intermediate",
          briefing: session.briefing,
          history: finalHistory,
        },
      });
      if (error) throw error;
      const v = data as Verdict;
      setVerdict(v);
      setHistory([...finalHistory, { role: "interviewer", text: v.messageEn }]);
      setStep("verdict");
    } catch (e: any) {
      setError(e?.message || "ვერდიქტი ვერ მოვიდა.");
    } finally {
      setThinking(false);
    }
  }

  async function loadDebrief() {
    if (!session || !verdict) return;
    setThinking(true);
    try {
      const { data, error } = await supabase.functions.invoke("business-interview", {
        body: {
          action: "debrief",
          mode: mode || "matched",
          level: biz?.plan?.level || biz?.level || "business_intermediate",
          briefing: session.briefing,
          history,
          verdict: verdict.verdict,
        },
      });
      if (error) throw error;
      setDebrief(data as DebriefData);
      setStep("debrief");
    } catch (e: any) {
      setError(e?.message || "Debrief ვერ მოვიდა.");
    } finally {
      setThinking(false);
    }
  }

  async function savePhrasesToVocab(d: DebriefData) {
    if (!user) return 0;
    const rows = (d.vocabulary || []).map((v) => ({
      user_id: user.id,
      english_word: v.en,
      georgian_meaning: v.ka,
      example_sentence: v.exampleEn,
      difficulty: "business",
      status: "new" as const,
    }));
    if (!rows.length) return 0;
    const { error } = await supabase.from("vocabulary").insert(rows);
    if (error) return 0;
    return rows.length;
  }

  async function completeSession() {
    if (!debrief) return;
    const saved = await savePhrasesToVocab(debrief);
    setSavedCount(saved);
    if (sessionId) {
      // Persist enriched vocabulary on the session so dictionary can show it
      const enrichedSession = {
        ...session,
        vocabulary: debrief.vocabulary,
        verdict: verdict?.verdict,
        headlineKa: verdict?.headlineKa,
      };
      // This is the expensive write: an interview consumes one of the weekly AI
      // sessions, so losing it silently costs the user something they paid for.
      // Retry once before giving up, then tell them.
      const saveInterview = async () =>
        supabase
          .from("business_interview_sessions")
          .update({
            completed: true,
            completed_at: new Date().toISOString(),
            transcript: history as any,
            result: verdict?.verdict || null,
            debrief: debrief as any,
            session_data: enrichedSession as any,
          })
          .eq("id", sessionId);

      let { error: upErr } = await saveInterview();
      if (upErr) {
        await new Promise((r) => setTimeout(r, 1200));
        ({ error: upErr } = await saveInterview());
      }
      if (upErr) {
        toast.error("შედეგები ვერ შეინახა, გადაუღე ეკრანს სურათი, სანამ დახურავ");
      }
    } else {
      // No session id means the initial insert failed — results have nowhere to go.
      toast.error("სესია ვერ შეინახა, შედეგები მხოლოდ ამ ეკრანზეა");
    }
    setStep("done");
  }

  // ----- Render -----

  if (step === "loading") {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <BizCard>
          <p className="ka text-ink-muted">გასაუბრება მზადდება შენი პროფილისთვის...</p>
          <div className="mt-3 h-2 w-full bg-line rounded-full overflow-hidden">
            <div className="h-full bg-panel-soft animate-[loadbar_1.6s_ease-in-out_infinite]" style={{ width: "40%" }} />
          </div>
          {error && <p className="ka text-xs text-danger mt-3">{error}</p>}
        </BizCard>
        <style>{`@keyframes loadbar { 0%{transform:translateX(-100%)} 100%{transform:translateX(250%)} }`}</style>
      </BusinessShell>
    );
  }

  // ---- No AI access: locked, but visible ----
  // Placed after the loading state (so `biz` is populated) and before every
  // interactive step, so no path into the interview bypasses it.
  if (trialGateClosed) {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <AiLockedCard
          title="გასაუბრების სიმულაცია"
          description="ივარჯიშე რეალურ გასაუბრებაზე AI-სთან და მიიღე დეტალური შეფასება."
          unlockProgress={unlockWords ?? 0}
          unlockTarget={TRIAL_AI_UNLOCK_WORDS}
        />
      </BusinessShell>
    );
  }

  if (noAiAccess) {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <AiLockedCard
          title="გასაუბრების სიმულაცია"
          description="ივარჯიშე რეალურ გასაუბრებაზე AI-სთან და მიიღე დეტალური შეფასება, რა გამოგივიდა და რა უნდა გააუმჯობესო."
          trialAvailable={shouldOfferTrial(biz)}
        />
      </BusinessShell>
    );
  }

  const b = session?.briefing as any;
  // Answers given so far — decides whether leaving loses the weekly session.
  const answeredCount = history.filter((h) => h.role === "candidate").length;

  // ---- Resume offer ----
  if (step === "resumeOffer" && resumable) {
    const rb = resumable.session_data?.briefing;
    const answered = (resumable.transcript || []).filter((t) => t.role === "candidate").length;
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <div className="space-y-3">
          <BizCard>
            <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
              დაუსრულებელი გასაუბრება
            </p>
            <h2 className="ka text-lg font-bold text-ink mt-1">
              {rb?.roleTitleKa || rb?.roleTitle}
              {rb?.companyName ? ` · ${rb.companyName}` : ""}
            </h2>
            <p className="ka text-sm text-ink-muted mt-2">
              ბოლო გასაუბრება შეწყდა {answered} პასუხის შემდეგ. შეგიძლია იქიდან
              გააგრძელო, სადაც გაჩერდი, ახალი AI სესია არ დაგეხარჯება.
            </p>
            <div className="mt-4 space-y-2">
              <BizButton onClick={() => resumeSession(resumable)}>
                გააგრძელე გასაუბრება
              </BizButton>
              <button
                onClick={discardResumable}
                className="ka w-full text-sm font-semibold text-wine underline underline-offset-4 py-2"
              >
                ახლიდან დაწყება
              </button>
            </div>
          </BizCard>
        </div>
      </BusinessShell>
    );
  }

  // ---- Mode picker ----
  if (step === "picker") {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <div className="space-y-3">
          <BizCard>
            <h2 className="ka text-lg font-bold text-ink">აირჩიე გასაუბრების ტიპი</h2>
            <p className="ka text-sm text-ink-muted mt-1">{"\n"}</p>
            <p className="ka text-[11px] text-ink-muted mt-1.5">
              ამ კვირაში დარჩა {aiRemaining}/{aiLimit} AI სესია
            </p>
          </BizCard>

          <ModeCard
            titleKa="რეალური ვაკანსია"
            badgeKa="⭐ პრემიუმ"
            descKa="ატვირთე რეალური ვაკანსია, რომელზეც აპლიცირებ. კითხვები შენს რეზიუმესა და ვაკანსიას მოერგება, სუსტ წერტილებზეც."
            emoji="🎯"
            locked={!hasResume || (PAYMENTS_LIVE && !isPaidUser) || aiEmpty}
            lockedHintKa={
              !hasResume
                ? "ჯერ ატვირთე რეზიუმე"
                : PAYMENTS_LIVE && !isPaidUser
                  ? "⭐ პრემიუმ ფუნქცია"
                  : aiLockedHint
            }
            onClick={() => { setMode("real"); setStep("posting"); }}
            onLockedClick={() => {
              if (!hasResume) navigate("/path/business/resume");
              else if (PAYMENTS_LIVE && !isPaidUser) navigate("/path/business/premium");
            }}
          />
          <ModeCard
            titleKa="მორგებული ვაკანსია"
            descKa="AI შექმნის რეალისტურ ვაკანსიას შენს რეზიუმეზე მორგებულს, ერთი საფეხურით მაღლა. წაიკითხავ და გაივლი გასაუბრებას."
            emoji="✨"
            locked={!hasResume || aiEmpty}
            lockedHintKa={!hasResume ? "ჯერ ატვირთე რეზიუმე" : aiLockedHint}
            onClick={() => { setMode("matched"); startSession("matched"); }}
            onLockedClick={() => {
              if (!hasResume) navigate("/path/business/resume");
              else if (!isPaidUser) navigate("/path/business/premium");
            }}
          />
          <ModeCard
            titleKa="შემთხვევითი გასაუბრება"
            descKa="მზა როლი: გაყიდვები, ბუღალტერია, მარკეტინგი და სხვა. რეზიუმე არ სჭირდება. სწრაფი ვარჯიში."
            emoji="🎲"
            locked={aiEmpty}
            lockedHintKa={aiLockedHint}
            onClick={() => { setMode("random"); startSession("random"); }}
            onLockedClick={() => { if (!isPaidUser) navigate("/path/business/premium"); }}
          />

          {error && <p className="ka text-xs text-danger">{error}</p>}
        </div>
      </BusinessShell>
    );
  }

  // ---- Real mode: paste the job posting ----
  if (step === "posting") {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <div className="space-y-3">
          <BizCard>
            <h2 className="ka text-lg font-bold text-ink">ჩასვი ვაკანსიის ტექსტი</h2>
            <p className="ka text-sm text-ink-muted mt-1">
              დააკოპირე რეალური ვაკანსიის აღწერა (მოვალეობები და მოთხოვნები). გასაუბრება სწორედ ამ ვაკანსიაზე მოგირგებს.
            </p>
            <textarea
              value={jobPosting}
              onChange={(e) => setJobPosting(e.target.value)}
              rows={10}
              placeholder="Paste the job description here..."
              className="mt-3 w-full rounded-xl border border-line bg-card p-3 text-sm text-ink focus:outline-none focus:border-wine"
            />
            <div className="mt-3 flex gap-2">
              <BizButton
                onClick={() => startSession("real", jobPosting)}
                disabled={jobPosting.trim().length < 40 || starting}
              >
                გასაუბრების დაწყება
              </BizButton>
              <button
                onClick={() => setStep("picker")}
                className="ka px-4 py-2 rounded-xl border border-line text-sm text-ink-muted"
              >
                უკან
              </button>
            </div>
            {jobPosting.trim().length > 0 && jobPosting.trim().length < 40 && (
              <p className="ka text-xs text-danger mt-2">ცოტა მეტი დეტალი ჩასვი (მინიმუმ რამდენიმე წინადადება).</p>
            )}
          </BizCard>
        </div>
      </BusinessShell>
    );
  }

  // ---- Matched mode: show the invented posting before the briefing ----
  if (step === "matchedPosting" && matchedPostingText) {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <div className="space-y-3">
          <BizCard>
            <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">მორგებული ვაკანსია</p>
            <h2 className="ka text-lg font-bold text-ink mt-1">წაიკითხე ვაკანსია</h2>
            <p className="ka text-sm text-ink-muted mt-1">
              ეს ვაკანსია შენს რეზიუმეზეა მორგებული, ოდნავ მაღალ დონეზე. წაიკითხე, შემდეგ დაიწყე გასაუბრება.
            </p>
            <div className="mt-3 p-3 rounded-xl bg-cream border border-line whitespace-pre-wrap text-sm text-ink">
              {matchedPostingText}
            </div>
            <div className="mt-3">
              <BizButton onClick={() => setStep("briefing")}>მზად ვარ</BizButton>
            </div>
          </BizCard>
        </div>
      </BusinessShell>
    );
  }

  if (!session) {
    return (
      <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
        <BizCard>
          <p className="ka text-ink-muted">იტვირთება...</p>
          {error && <p className="ka text-xs text-danger mt-2">{error}</p>}
        </BizCard>
      </BusinessShell>
    );
  }

  return (
    <BusinessShell back={{ to: "/path/business/home", label: "SpeakBusy" }}>
      {step !== "done" && <Header step={step} session={session} stageIdx={stageIdx} curriculum={curriculum} />}

      {step === "briefing" && (
        <div className="space-y-3">
          {previouslyLearned && (
            <BizCard className="bg-cream border-dashed">
              <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                წინა გასაუბრებიდან
              </p>
              <p className="ka text-xs text-ink-muted mt-1">{previouslyLearned.topicKa}</p>
              <div className="mt-2 space-y-1.5">
                {previouslyLearned.phrases.map((p, i) => (
                  <div key={i} className="p-2 rounded-lg bg-card border border-line">
                    <p className="text-sm text-wine font-medium">"{p.en}"</p>
                    <p className="ka text-[11px] text-ink-muted">{p.ka}</p>
                  </div>
                ))}
              </div>
              <p className="ka text-[11px] text-ink mt-2">↑ ამაზე ავაშენებთ სესიას</p>
            </BizCard>
          )}
          <BizCard className="border-l-4 border-l-ink">
            {curriculum && (
              <p className="ka text-[10px] uppercase tracking-wider text-ink-muted font-semibold mb-1">
                {/* "ეტაპი" is already the word used for the five stages
                    INSIDE one interview ("ეტაპი 1 / 5" at the bottom of the
                    chat). Using it here too meant one session showed
                    "ეტაპი 1 / 7" and "ეტაპი 1 / 5" at the same time. */}
                თემა {curriculum.step} / {curriculum.total}
                {curriculum.cycle > 1 ? ` · გავლა #${curriculum.cycle}` : ""} · {curriculum.titleKa}
              </p>
            )}
            <p className="ka text-[11px] uppercase tracking-wider text-ink font-semibold">
              გასაუბრების ბრიფინგი · ~{session.estimatedMinutes} წუთი
            </p>
            <h2 className="ka text-xl font-bold text-wine mt-2">{b.roleTitleKa}</h2>
            <p className="text-sm text-ink-muted mt-0.5">{b.roleTitle}</p>

            <div className="mt-4 grid grid-cols-1 gap-2">
              <BriefRow label="კომპანია" valueKa={b.companyName} sub={b.companyType} />
              <BriefRow label="ინდუსტრია" valueKa={b.industryKa} />
              <BriefRow label="ინტერვიუერი" valueKa={b.interviewerName} sub={b.interviewerTitle} />
            </div>

            <div className="mt-4 p-3 rounded-lg bg-cream border border-line">
              <p className="ka text-xs font-semibold text-wine">კომპანიის შესახებ</p>
              <p className="ka text-sm text-ink mt-1">{b.aboutCompanyKa}</p>
            </div>
            <div className="mt-2 p-3 rounded-lg bg-cream border border-gold-soft">
              <p className="ka text-xs font-semibold text-ink">რას უნდა ელოდე</p>
              <p className="ka text-sm text-ink mt-1">{b.whatToExpectKa}</p>
            </div>

            <div className="mt-5 flex justify-end">
              <BizButton onClick={() => { setWarmupIdx(0); setWarmupChoice(null); setStep("warmup"); }}>
                გავხურდეთ →
              </BizButton>
            </div>
          </BizCard>
        </div>
      )}

      {step === "warmup" && session.warmUp[warmupIdx] && (
        <BizCard>
          <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
            გახურება · {warmupIdx + 1} / {session.warmUp.length}
          </p>
          <p className="text-xs text-ink-muted mt-2 italic">"{session.warmUp[warmupIdx].contextEn}"</p>
          <p className="ka text-sm font-semibold text-wine mt-2">
            {session.warmUp[warmupIdx].promptKa}
          </p>
          <div className="mt-3 space-y-2">
            {session.warmUp[warmupIdx].options.map((o, i) => {
              const reveal = warmupChoice !== null;
              const isPicked = warmupChoice === i;
              const cls = !reveal
                ? "border-line hover:border-wine"
                : o.isBetter
                  ? "border-sage bg-sage-soft"
                  : isPicked
                    ? "border-danger bg-cream"
                    : "border-line opacity-60";
              return (
                <button
                  key={i}
                  disabled={reveal}
                  onClick={() => setWarmupChoice(i)}
                  className={`w-full text-left p-3 rounded-xl border transition ${cls}`}
                >
                  <p className="text-xs font-semibold text-ink-muted">Option {o.label}</p>
                  <p className="text-sm text-wine mt-1">{o.text}</p>
                  {reveal && (
                      <>
                        <p className="ka text-[11px] font-semibold text-ink mt-2">💡 {o.whyKa}</p>
                        {o.why && <p className="text-[11px] text-ink-muted mt-0.5">{o.why}</p>}
                      </>
                    )}
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex items-center justify-between">
            <BizButton variant="ghost" onClick={() => setStep("briefing")}>← უკან</BizButton>
            <BizButton
              disabled={warmupChoice === null}
              onClick={() => {
                if (warmupIdx + 1 < session.warmUp.length) {
                  setWarmupIdx((i) => i + 1);
                  setWarmupChoice(null);
                } else {
                  startInterview();
                }
              }}
            >
              {warmupIdx + 1 < session.warmUp.length ? "შემდეგი →" : "გასაუბრების დაწყება →"}
            </BizButton>
          </div>
        </BizCard>
      )}

      {(step === "interview" || step === "verdict") && (
        <div className="space-y-3">
          {/* Interview "set" card */}
          <div className="rounded-2xl bg-gradient-to-br from-panel-soft via-wine dark:via-wine-soft to-panel-deep text-on-dark p-4 shadow-[0_12px_30px_-15px_rgba(92,26,46,0.5)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-panel text-gold grid place-items-center font-bold text-sm">
                {initials(b.interviewerName)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold break-words line-clamp-2">{b.interviewerName}</p>
                <p className="ka text-[11px] text-on-dark/70 break-words line-clamp-2">
                  {b.interviewerTitle} · {b.companyName}
                </p>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <span className="ka text-[10px] uppercase tracking-wider text-gold-soft">
                  {currentStage && session.stageLabelsKa[currentStage]
                    ? session.stageLabelsKa[currentStage]
                    : "ინტერვიუ"}
                </span>
                {step === "interview" && (
                  <button
                    onClick={() => setConfirmExit(true)}
                    className="ka text-[10px] font-semibold text-on-dark/80 hover:text-on-dark border border-on-dark/30 rounded-md px-2 py-1 shrink-0"
                  >
                    გასვლა
                  </button>
                )}
              </div>
            </div>
          </div>

          {confirmExit && (
            <BizCard className="border-l-4 border-l-wine">
              <p className="ka text-sm font-bold text-wine">გასაუბრებიდან გასვლა?</p>
              <p className="ka text-xs text-ink-muted mt-2 leading-relaxed">
                {answeredCount > 0
                  ? "პასუხები შენახულია. როცა დაბრუნდები, იქიდან გააგრძელებ, სადაც გაჩერდი და ახალი AI სესია არ დაგეხარჯება."
                  : "ჯერ არცერთი პასუხი არ გაგიცია, ამიტომ AI სესია არ დაგხარჯვია. დაბრუნებისას გასაუბრება თავიდან დაიწყება."}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => setConfirmExit(false)}
                  className="ka flex-1 h-10 rounded-xl bg-wine dark:bg-wine-soft text-on-dark text-sm font-semibold"
                >
                  გავაგრძელო
                </button>
                {/* Not "გასვლა": the header button that opens this dialog is
                    already labelled that, so the confirm step showed two
                    identical buttons at once. */}
                <button
                  onClick={() => navigate("/path/business/home")}
                  className="ka flex-1 h-10 rounded-xl border border-line text-wine text-sm font-semibold"
                >
                  დადასტურება
                </button>
              </div>
            </BizCard>
          )}

          {/* Conversation */}
          <div
            ref={chatRef}
            className="paper-card rounded-2xl p-3 max-h-[420px] overflow-y-auto space-y-2"
          >
            {history.map((t, i) => (
              <div
                key={i}
                className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  t.role === "interviewer"
                    ? "bg-cream border border-line text-wine mr-auto rounded-bl-sm"
                    : "bg-panel-soft text-on-dark ml-auto rounded-br-sm"
                }`}
              >
                {t.text}
              </div>
            ))}
            {thinking && (
              <div className="max-w-[85%] p-3 rounded-2xl bg-cream border border-line mr-auto inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-panel-soft animate-[blink_1s_infinite]" />
                <span className="w-1.5 h-1.5 rounded-full bg-panel-soft animate-[blink_1s_.15s_infinite]" />
                <span className="w-1.5 h-1.5 rounded-full bg-panel-soft animate-[blink_1s_.3s_infinite]" />
              </div>
            )}
          </div>

          {/* Highlight toast */}
          {activeHighlight && (
            <div className="rounded-2xl bg-sage-soft border border-sage-line p-3 animate-[pop_.4s_ease-out]">
              <p className="ka text-[11px] uppercase tracking-wider text-sage-deep font-semibold">
                ✨ კარგად გამოიყენე ეს ფრაზა
              </p>
              <p className="text-sm font-bold text-wine mt-1">"{activeHighlight.phraseEn}"</p>
              <p className="ka text-[11px] text-ink-muted">{activeHighlight.ka}</p>
              <p className="ka text-xs text-sage-deep mt-1">{activeHighlight.praiseKa}</p>
            </div>
          )}

          {/* Mini quiz */}
          {activeQuiz && step === "interview" && (
            <BizCard className="border-l-4 border-l-ink">
              <p className="ka text-[11px] uppercase tracking-wider text-ink font-semibold">
                სწრაფი კითხვა
              </p>
              <p className="ka text-sm font-semibold text-wine mt-2">{activeQuiz.promptKa}</p>
              <div className="mt-2 space-y-2">
                {activeQuiz.options.map((o, i) => {
                  const reveal = quizChoice !== null;
                  const isPicked = quizChoice === i;
                  const cls = !reveal
                    ? "border-line hover:border-wine"
                    : o.isBetter
                      ? "border-sage bg-sage-soft"
                      : isPicked
                        ? "border-danger bg-cream"
                        : "border-line opacity-60";
                  return (
                    <button
                      key={i}
                      disabled={reveal}
                      onClick={() => setQuizChoice(i)}
                      className={`w-full text-left p-3 rounded-xl border transition ${cls}`}
                    >
                      <p className="text-xs font-semibold text-ink-muted">Option {o.label}</p>
                      <p className="text-sm text-wine mt-1">{o.text}</p>
                      {reveal && (
                      <>
                        <p className="ka text-[11px] font-semibold text-ink mt-2">💡 {o.whyKa}</p>
                        {o.why && <p className="text-[11px] text-ink-muted mt-0.5">{o.why}</p>}
                      </>
                    )}
                    </button>
                  );
                })}
              </div>
              {quizChoice !== null && (
                <div className="mt-3 text-right">
                  <BizButton variant="ghost" onClick={() => { setActiveQuiz(null); setQuizChoice(null); }}>
                    გასაუბრებაში დაბრუნება →
                  </BizButton>
                </div>
              )}
            </BizCard>
          )}

          {/* Input */}
          {step === "interview" && (
            <BizCard>
              <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                შენი პასუხი
              </p>
              <textarea
                value={candidateText}
                onChange={(e) => setCandidateText(e.target.value)}
                placeholder="Type your answer in English..."
                className="mt-2 w-full min-h-[110px] p-3 rounded-lg border border-line text-sm text-wine outline-none focus:border-wine resize-y"
                disabled={thinking}
              />
              {error && <p className="ka text-xs text-danger mt-2">{error}</p>}
              <div className="mt-3 flex items-center justify-between">
                <span className="ka text-[11px] text-ink-muted">
                  ეტაპი {stageIdx + 1} / {stages.length}
                </span>
                <BizButton onClick={submitAnswer} disabled={!candidateText.trim() || thinking}>
                  {thinking ? "..." : "გაგზავნა →"}
                </BizButton>
              </div>
            </BizCard>
          )}

          {/* Verdict reveal */}
          {step === "verdict" && verdict && (
            <BizCard className={
              verdict.verdict === "strong"
                ? "border-l-4 border-l-sage bg-sage-soft"
                : verdict.verdict === "average"
                  ? "border-l-4 border-l-ink bg-cream"
                  : "border-l-4 border-l-danger bg-cream"
            }>
              <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                გასაუბრების შედეგი
              </p>
              <h3 className="ka text-xl font-bold text-wine mt-2">{verdict.headlineKa}</h3>
              <p className="text-sm text-ink mt-2 italic">"{verdict.messageEn}"</p>
              <div className="mt-4 text-right">
                <BizButton onClick={loadDebrief} disabled={thinking}>
                  {thinking ? "Debrief მზადდება..." : "სრული Debrief →"}
                </BizButton>
              </div>
            </BizCard>
          )}
        </div>
      )}

      {step === "debrief" && debrief && (
        <div className="space-y-3">
          <BizCard>
            <p className="ka text-[11px] uppercase tracking-wider text-ink font-semibold">
              Debrief · მწვრთნელის შეფასება
            </p>
            <p className="text-sm text-wine mt-2 leading-relaxed">{debrief.summaryKa}</p>
          </BizCard>

          {debrief.wentWell?.length > 0 && (
            <BizCard>
              <p className="ka text-xs font-semibold text-sage-deep">✓ რა გამოგივიდა</p>
              <div className="mt-2 space-y-2">
                {debrief.wentWell.map((w, i) => (
                  <div key={i} className="p-3 rounded-lg bg-sage-soft border border-sage-line">
                    <p className="ka text-sm font-semibold text-sage-deep">{w.whyKa}</p>
                    <p className="text-xs text-wine mt-1 italic">"{w.phraseEn}"</p>
                    <p className="text-[11px] text-ink-muted mt-1">{w.why || w.momentKa}</p>
                  </div>
                ))}
              </div>
            </BizCard>
          )}

          {debrief.hurtChances?.length > 0 && (
            <BizCard>
              <p className="ka text-xs font-semibold text-danger">↗ რამ დააზიანა შენი შანსები</p>
              <div className="mt-2 space-y-2">
                {debrief.hurtChances.map((w, i) => (
                  <div key={i} className="p-3 rounded-lg bg-cream border border-danger-line">
                    <p className="ka text-sm font-semibold text-danger-deep">{w.whyKa}</p>
                    <p className="text-xs text-wine mt-1 italic">"{w.phraseEn}"</p>
                    <p className="text-[11px] text-ink-muted mt-1">{w.why || w.momentKa}</p>
                  </div>
                ))}
              </div>
            </BizCard>
          )}

          {debrief.keyPhrases?.length > 0 && (
            <BizCard>
              <p className="ka text-xs font-semibold text-wine">3 ფრაზა შემდეგისთვის</p>
              <div className="mt-2 space-y-2">
                {debrief.keyPhrases.map((p, i) => (
                  <div key={i} className="p-3 rounded-lg bg-cream border border-line">
                    <p className="text-sm font-bold text-wine">{p.en}</p>
                    <p className="ka text-xs text-ink-muted">{p.ka}</p>
                    <p className="text-[11px] text-ink mt-1">📍 {p.whenKa}</p>
                  </div>
                ))}
              </div>
            </BizCard>
          )}

          {debrief.modelAnswers && debrief.modelAnswers.length > 0 && (
            <BizCard>
              <p className="ka text-xs font-semibold text-wine">💪 როგორ გეპასუხა უკეთ</p>
              <div className="mt-2 space-y-3">
                {debrief.modelAnswers.map((m, i) => (
                  <div key={i} className="p-3 rounded-lg bg-cream border border-line">
                    <p className="text-sm font-semibold text-ink">{m.questionEn}</p>
                    <p className="text-[11px] text-danger mt-1">{m.theirAnswerKa}</p>
                    <div className="mt-2 p-2 rounded-lg bg-card border border-line">
                      <p className="text-sm text-ink">{m.modelAnswerEn}</p>
                    </div>
                    <p className="ka text-[11px] font-semibold text-sage-deep mt-1.5">✓ {m.whyStrongerKa}</p>
                    {m.whyStronger && <p className="text-[11px] text-ink-muted mt-0.5">{m.whyStronger}</p>}
                  </div>
                ))}
              </div>
            </BizCard>
          )}

          <BizCard className="bg-cream border-gold-soft">
            <p className="ka text-xs font-semibold text-ink">🎯 ერთი რამ, რაც უნდა ივარჯიშო</p>
            <p className="text-sm text-wine mt-1">{debrief.practiceNextKa}</p>
          </BizCard>

          <div className="text-right">
            <BizButton onClick={completeSession}>დასრულება ✓</BizButton>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="relative">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-panel-soft via-wine dark:via-wine-soft to-panel-deep text-on-dark p-7 shadow-[0_20px_50px_-20px_rgba(92,26,46,0.6)]">
            <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-panel/20 blur-3xl pointer-events-none animate-[glow_3s_ease-in-out_infinite_alternate]" />
            <div className="absolute -bottom-20 -left-10 w-48 h-48 rounded-full bg-sage/15 blur-3xl pointer-events-none" />
            <div className="relative text-center">
              <div className="mx-auto relative w-20 h-20">
                <div className="absolute inset-0 rounded-full bg-panel/15 animate-[ping_1.6s_ease-out_1]" />
                <div className="absolute inset-0 rounded-full border border-ink/40" />
                <div className="absolute inset-1 rounded-full bg-gradient-to-br from-panel to-panel-line grid place-items-center shadow-[0_8px_24px_-6px_rgba(28,28,30,0.6)] animate-[pop_.55s_cubic-bezier(.2,.9,.3,1.3)]">
                  <svg viewBox="0 0 24 24" className="w-9 h-9 text-gold" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7" style={{ strokeDasharray: 30, strokeDashoffset: 30, animation: "draw .55s .25s ease-out forwards" }} />
                  </svg>
                </div>
              </div>
              <p className="ka text-[11px] uppercase tracking-[0.18em] text-gold-soft font-semibold mt-5">
                {displayName ? `შესრულებულია, ${displayName}` : "შესრულებულია"}
              </p>
              <h2 className="ka text-2xl font-bold mt-1 leading-snug">
                {verdict?.headlineKa || "გასაუბრება დასრულდა"}
              </h2>
              <p className="ka text-sm text-on-dark/75 mt-2">
                {b.roleTitleKa} · {b.companyName}
              </p>
            </div>
          </div>

          <BizCard className="mt-4">
            <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
              სესიის შედეგი
            </p>
            <ul className="mt-3 space-y-2">
              <SumRow ok label={`როლი: ${b.roleTitle}`} />
              <SumRow ok label={`${highlights.length} ძლიერი ფრაზა გამოყენებული`} />
              <SumRow ok label={`${savedCount || debrief?.vocabulary?.length || 0} ფრაზა შენახული ლექსიკაში`} />
              <SumRow ok label={`${history.filter((t) => t.role === "candidate").length} პასუხი მიცემული`} />
            </ul>
          </BizCard>

          <BizCard className="mt-3">
            <div className="flex items-end justify-between">
              <div>
                <p className="ka text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
                  გასაუბრებების პროგრესი
                </p>
                <p className="ka text-sm text-wine mt-1">
                  <b className="text-lg">{stats.total + 1}</b> გასაუბრება გავიარე
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-wine">{score >= 0 ? `+${score}` : score}</div>
                <div className="ka text-[10px] text-ink-muted">საერთო ქულა</div>
              </div>
            </div>
            <div className="mt-3 h-2 rounded-full bg-cream overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-panel to-gold transition-all duration-700"
                style={{ width: `${Math.min(100, (stats.total + 1) * 10)}%` }}
              />
            </div>
          </BizCard>

          <BizCard className="mt-3 bg-cream border-gold-soft">
            <div className="flex items-start gap-3">
              <div className="text-xl">🌅</div>
              <div className="min-w-0">
                <p className="ka text-[11px] uppercase tracking-wider text-ink font-semibold">
                  შემდეგი სესია
                </p>
                <p className="ka text-sm text-wine mt-1 leading-relaxed">
                  {session.tomorrowTeaseKa}
                </p>
              </div>
            </div>
          </BizCard>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <BizButton variant="outline" onClick={() => navigate("/path/business/lexicon?tab=phrases")}>
              ლექსიკონის ნახვა
            </BizButton>
            <BizButton onClick={() => navigate("/path/business/home")}>
              დაშბორდზე დაბრუნება
            </BizButton>
          </div>

          <style>{`
            @keyframes pop { 0%{transform:scale(.5);opacity:0} 100%{transform:scale(1);opacity:1} }
            @keyframes glow { 0%{opacity:.5} 100%{opacity:1} }
            @keyframes draw { to { stroke-dashoffset: 0 } }
            @keyframes blink { 0%,80%,100%{opacity:.2} 40%{opacity:1} }
          `}</style>
        </div>
      )}

      <style>{`
        @keyframes pop { 0%{transform:scale(.92);opacity:0} 100%{transform:scale(1);opacity:1} }
        @keyframes blink { 0%,80%,100%{opacity:.2} 40%{opacity:1} }
      `}</style>
    </BusinessShell>
  );
}

function ModeCard({
  titleKa, descKa, emoji, locked, lockedHintKa, onClick, onLockedClick, badgeKa,
}: {
  titleKa: string; descKa: string; emoji: string; locked: boolean;
  lockedHintKa?: string; onClick: () => void; onLockedClick?: () => void;
  badgeKa?: string;
}) {
  return (
    <button
      onClick={locked ? onLockedClick : onClick}
      className={[
        // Same sand "paper" card as the rest of the app (it was a white card
        // on cream here, the only screen that looked different).
        "paper-card w-full text-left p-4 rounded-2xl",
        locked ? "opacity-70" : "lift",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <div className="text-2xl">{emoji}</div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="ka font-bold text-paper-ink">{titleKa}</h3>
            {badgeKa && (
              <span className="ka text-[10px] font-bold text-wine bg-gold/25 border border-gold/40 px-1.5 py-0.5 rounded-full">
                {badgeKa}
              </span>
            )}
            {locked && <span className="text-xs">🔒</span>}
          </div>
          <p className="ka text-xs text-paper-ink-muted mt-1 leading-relaxed">{descKa}</p>
          {locked && lockedHintKa && (
            <p className="ka text-[11px] text-wine font-semibold mt-1.5">{lockedHintKa} →</p>
          )}
        </div>
      </div>
    </button>
  );
}

function Header({ step, session, stageIdx, curriculum }: { step: Step; session: SessionData; stageIdx: number; curriculum: CurriculumStep | null }) {
  const steps: Step[] = ["briefing", "warmup", "interview", "verdict", "debrief"];
  const overall = Math.max(0, steps.indexOf(step));
  const totalStages = session.stages.length;
  const interviewPct = step === "interview" ? (stageIdx / Math.max(1, totalStages)) * 100 : step === "verdict" || step === "debrief" ? 100 : 0;
  const pct =
    step === "interview" || step === "verdict" || step === "debrief"
      ? 40 + interviewPct * 0.55
      : ((overall + 1) / steps.length) * 40;
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <h1 className="ka text-xl font-bold text-wine inline-flex items-center gap-2"><Briefcase size={18} strokeWidth={2.25} /> გასაუბრება</h1>
        <span className="ka text-[11px] text-ink-muted">
          {curriculum
            ? `${curriculum.step}/${curriculum.total} · ${curriculum.shortKa}`
            : step === "interview" && session.stages[stageIdx]
              ? session.stageLabelsKa[session.stages[stageIdx]]
              : step === "briefing"
                ? "ბრიფინგი"
                : step === "warmup"
                  ? "გახურება"
                  : step === "verdict"
                    ? "შედეგი"
                    : "Debrief"}
        </span>
      </div>
      <div className="h-1.5 w-full bg-line rounded-full overflow-hidden">
        <div
          className="h-full bg-panel-soft transition-all duration-500"
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

function BriefRow({ label, valueKa, sub }: { label: string; valueKa: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-dashed border-line last:border-0">
      <span className="ka text-[11px] uppercase tracking-wider text-ink-muted">{label}</span>
      <div className="text-right min-w-0">
        <p className="ka text-sm font-semibold text-wine break-words">{valueKa}</p>
        {sub && <p className="text-[11px] text-ink-muted break-words">{sub}</p>}
      </div>
    </div>
  );
}

function SumRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-start gap-2">
      <span
        className={`mt-0.5 shrink-0 w-4 h-4 rounded-full grid place-items-center text-[10px] ${
          ok ? "bg-sage-deep text-on-dark dark:text-panel-deep" : "bg-line text-ink-muted"
        }`}
      >
        {ok ? "✓" : "—"}
      </span>
      <span className="ka text-xs text-ink">{label}</span>
    </li>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");
}