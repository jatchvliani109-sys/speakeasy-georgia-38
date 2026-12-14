import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import Layout from "@/components/Layout";
import SEO from "@/components/SEO";
import { toast } from "sonner";
import { z } from "zod";
import { ArrowRight, Mail, CheckCircle2 } from "lucide-react";
import { track, resetTrackedUser } from "@/lib/track";
import { suggestEmail } from "@/lib/emailTypo";

const loginSchema = z.object({
  email: z.string().trim().email("არასწორი ელ-ფოსტა").max(255),
  password: z.string().min(6, "მინიმუმ 6 სიმბოლო").max(72),
});
const signupSchema = loginSchema.extend({
  termsAccepted: z.boolean().refine((v) => v === true, { message: "გთხოვთ, დაეთანხმოთ წესებს, პირობებს და კონფიდენციალობის პოლიტიკას" }),
});

export default function Auth() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"signup" | "login">(params.get("mode") === "login" ? "login" : "signup");
  const [email, setEmail] = useState("");
  // "Did you mean gmail.com?" — signup does not wait for a confirmation email
  // any more, so a typo is never caught by the person failing to receive it.
  // Shown only once they have stopped typing (blur), never while mid-address.
  const [emailHint, setEmailHint] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  // A disabled button explains nothing — the user is blocked with no idea why.
  // Both buttons now stay clickable and POINT AT the reason instead.
  const [termsShake, setTermsShake] = useState(false);
  const termsRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Preserve return target (used by /.lovable/oauth/consent redirect flow).
  const rawNext = params.get("next") ?? "";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";
  const afterAuthAbsolute = `${window.location.origin}${nextPath}`;


  /**
   * Called when someone tries to continue without accepting the terms.
   * Draws the eye to the checkbox rather than silently refusing: scrolls it
   * into view, shakes it, flashes the border red, and says why.
   * Returns true if the attempt was blocked.
   */
  const blockedByTerms = (): boolean => {
    if (mode !== "signup" || termsAccepted) return false;
    termsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTermsShake(true);
    window.setTimeout(() => setTermsShake(false), 600);
    toast.error("გთხოვთ, დაეთანხმოთ წესებს, პირობებს და კონფიდენციალობის პოლიტიკას");
    return true;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blockedByTerms()) return;
    const parsed = mode === "signup"
      ? signupSchema.safeParse({ email, password, termsAccepted })
      : loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    // One last check before an account is created on a mistyped address.
    // Never blocks twice: showing the suggestion is enough, and the second
    // press goes through whatever they chose.
    if (mode === "signup" && !emailHint) {
      const hint = suggestEmail(email);
      if (hint) {
        setEmailHint(hint);
        toast.error(`შეამოწმე ელ-ფოსტა, იქნებ ${hint}?`);
        return;
      }
    }
    setLoading(true);
    if (mode === "signup") track("signup_started");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: afterAuthAbsolute },
        });
        if (error) throw error;
        resetTrackedUser();          // a new account exists: re-resolve the id
        // "signup_completed" is sent by the auth provider (src/lib/auth.tsx),
        // which also covers Google sign-ups and survives the page change.
        if (!data.session) {
          setPendingEmail(email);
        } else {
          window.location.href = afterAuthAbsolute;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (/confirm/i.test(error.message)) {
            setPendingEmail(email);
            return;
          }
          throw error;
        }
        toast.success("კეთილი იყოს თქვენი დაბრუნება");
        window.location.href = afterAuthAbsolute;
      }
    } catch (err: any) {
      // Supabase returns these in English; the common ones deserve Georgian.
      const raw = String(err?.message ?? "");
      const ka =
        /already registered|already exists/i.test(raw)
          ? "ეს ელ-ფოსტა უკვე დარეგისტრირებულია, სცადე შესვლა"
          : /invalid login credentials/i.test(raw)
          ? "ელ-ფოსტა ან პაროლი არასწორია"
          : /rate limit|too many/i.test(raw)
          ? "ძალიან ბევრი მცდელობა, სცადე ცოტა ხანში"
          : /network|fetch/i.test(raw)
          ? "კავშირი ვერ დამყარდა, შეამოწმე ინტერნეტი"
          : raw || "შეცდომა";
      toast.error(ka);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (!pendingEmail) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: { emailRedirectTo: afterAuthAbsolute },
      });
      if (error) throw error;
      toast.success("ბმული თავიდან გაიგზავნა");
    } catch (err: any) {
      toast.error(err.message ?? "ვერ მოხერხდა გაგზავნა");
    } finally {
      setResending(false);
    }
  };

  if (pendingEmail) {
    return (
      <Layout showLogout={false}>
        <SEO
          title="დაადასტურე ელ-ფოსტა, SpeakBusy"
          description="შეამოწმე შენი ელ-ფოსტა და დაადასტურე SpeakBusy-ის ანგარიში, რომ დაიწყო ბიზნეს ინგლისურის სწავლა."
          path="/auth"
        />
        <div className="max-w-sm mx-auto py-10">
          <div className="text-center mb-6">
            <span className="inline-flex w-14 h-14 rounded-full bg-panel-deep text-on-dark items-center justify-center">
              <Mail className="w-6 h-6" />
            </span>
            <h1 className="text-2xl font-extrabold ka text-wine mt-4 tracking-tight">
              შეამოწმეთ თქვენი ელ-ფოსტა
            </h1>
            <p className="text-sm text-ink-muted mt-3 ka leading-relaxed">
              დადასტურების ბმული გამოგიგზავნეთ. გთხოვთ, გადახედოთ inbox-ს და
              დააჭიროთ ბმულს.
            </p>
            <p className="text-xs text-ink-muted-2 mt-3 ka">
              გავაგზავნეთ: <span className="font-semibold text-wine">{pendingEmail}</span>
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-cream border border-line space-y-3">
            <div className="flex items-start gap-2 text-xs text-ink-muted ka">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-wine" />
              <span>ბმულზე დაჭერის შემდეგ ავტომატურად შეხვალთ აპში.</span>
            </div>
            <button
              type="button"
              onClick={resend}
              disabled={resending}
              className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl border border-wine-deep/30 text-sm font-semibold text-wine hover:bg-panel-deep/5 transition-colors disabled:opacity-60 ka"
            >
              {resending ? "იგზავნება..." : "ხელახლა გაგზავნა"}
            </button>
          </div>

          <button
            onClick={() => {
              setPendingEmail(null);
              setMode("login");
            }}
            className="w-full text-center mt-6 text-sm text-ink-muted hover:text-wine transition-colors ka"
          >
            ← სხვა ანგარიში / შესვლა
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout showLogout={false}>
      {/* Named keyframes: Tailwind cannot generate an arbitrary animation
          without config, so it is defined here alongside its only user. */}
      <style>{`
        @keyframes termsShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-5px); }
          40% { transform: translateX(5px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(3px); }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-terms-row] { animation: none !important; }
        }
      `}</style>
      <SEO
        title={mode === "signup" ? "რეგისტრაცია, SpeakBusy" : "შესვლა, SpeakBusy"}
        description={
          mode === "signup"
            ? "შექმენი უფასო SpeakBusy ანგარიში და დაიწყე ბიზნეს ინგლისურის სწავლა AI-powered პლატფორმით."
            : "შედი შენს SpeakBusy ანგარიშში და გააგრძელე ბიზნეს ინგლისურის სწავლა."
        }
        path="/auth"
      />
      <div className="max-w-sm mx-auto py-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] uppercase text-ink">
            <span className="h-px w-6 bg-panel" />
            {mode === "signup" ? "Welcome" : "Sign in"}
            <span className="h-px w-6 bg-panel" />
          </div>
          <h1 className="text-3xl font-extrabold ka text-wine mt-3 tracking-tight">
            {mode === "signup" ? "შექმენი ანგარიში" : "შესვლა"}
          </h1>
          <p className="text-sm text-ink-muted mt-2 ka">
            {mode === "signup" ? "ელ-ფოსტა და პაროლი" : "კეთილი იყოს თქვენი მობრძანება."}
          </p>
        </div>

        <form
          onSubmit={submit}
          className="space-y-4 p-6 sm:p-7 rounded-2xl bg-cream border border-line shadow-[0_2px_10px_-4px_rgba(61,18,32,0.08)]"
        >
          <div>
            <Label htmlFor="email" className="ka text-xs font-semibold tracking-wide uppercase text-ink-muted">
              ელ-ფოსტა
            </Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailHint) setEmailHint(null);
              }}
              onBlur={(e) => setEmailHint(suggestEmail(e.target.value))}
              className="h-11 mt-1.5 rounded-lg bg-card border-line focus-visible:ring-ink"
            />
            {emailHint && (
              <p className="ka mt-1.5 text-xs text-ink-muted">
                იქნებ იგულისხმე{" "}
                <button
                  type="button"
                  onClick={() => {
                    setEmail(emailHint);
                    setEmailHint(null);
                  }}
                  className="font-semibold text-wine underline underline-offset-2"
                >
                  {emailHint}
                </button>
                ?
              </p>
            )}
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="ka text-xs font-semibold tracking-wide uppercase text-ink-muted">
                პაროლი
              </Label>
              {mode === "login" && (
                <Link
                  to="/forgot-password"
                  className="ka text-xs text-ink-muted hover:text-wine underline underline-offset-2 transition-colors"
                >
                  დაგავიწყდათ პაროლი?
                </Link>
              )}
            </div>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 mt-1.5 rounded-lg bg-card border-line focus-visible:ring-ink"
            />
          </div>
          {mode === "signup" && (
            <div
              ref={termsRef}
              data-terms-row
              className={`flex items-start gap-3 rounded-lg -mx-2 px-2 py-1.5 transition-colors ${
                termsShake ? "animate-[termsShake_.5s_ease-in-out] bg-danger/5" : ""
              }`}
            >
              {/* shrink-0: without it the flex row squashes the box into a
                  sliver next to the long Georgian label on narrow phones.
                  Border darkened — #E4E2DF on the #F5F4F2 form background was
                  almost invisible, so users could not see what was blocking
                  the disabled submit button. */}
              <Checkbox
                id="terms"
                checked={termsAccepted}
                onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                className={`mt-0.5 shrink-0 h-5 w-5 border-2 transition-colors data-[state=checked]:bg-wine dark:data-[state=checked]:bg-wine-soft data-[state=checked]:border-wine data-[state=checked]:text-on-dark ${
                  termsShake ? "border-danger" : "border-wine/40"
                }`}
              />
              <Label htmlFor="terms" className="text-xs text-ink-muted ka leading-relaxed cursor-pointer">
                ვეთანხმები{" "}
                <Link to="/terms" className="underline hover:text-wine transition-colors">
                  წესებს და პირობებს
                </Link>{" "}
                და{" "}
                <Link to="/privacy" className="underline hover:text-wine transition-colors">
                  კონფიდენციალობის პოლიტიკას
                </Link>
              </Label>
            </div>
          )}
          {/* aria-disabled rather than disabled: the button stays clickable so it
              can explain WHY it is blocked, while screen readers still announce
              it as unavailable. A plain disabled button tells the user nothing. */}
          <button
            type="submit"
            disabled={loading}
            aria-disabled={mode === "signup" && !termsAccepted}
            className="group w-full inline-flex items-center justify-center gap-2 h-12 rounded-xl bg-cta text-cta-fg text-[15px] font-bold tracking-wide ka hover:bg-cta-hover shadow-[0_12px_26px_-12px_hsl(var(--cta)/0.75)] transition-colors press disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                {mode === "signup" ? "რეგისტრაცია" : "შესვლა"}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[10px] uppercase tracking-[0.18em] text-ink-muted-2">ან</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          disabled={loading}
          aria-disabled={mode === "signup" && !termsAccepted}
          onClick={async () => {
            if (blockedByTerms()) return;
            setLoading(true);
            try {
              const result = await lovable.auth.signInWithOAuth("google", {
                redirect_uri: window.location.origin,
              });
              if (result.error) {
                toast.error("Google-ით შესვლა ვერ მოხერხდა");
                return;
              }
              if (result.redirected) return;
              window.location.href = afterAuthAbsolute;
            } finally {
              setLoading(false);
            }
          }}
          className="w-full inline-flex items-center justify-center gap-2 h-12 rounded-xl border border-line bg-card text-sm font-semibold text-ink hover:bg-cream transition-colors disabled:opacity-60 ka"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
            <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.8l4-3.1z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
          </svg>
          Google-ით გაგრძელება
        </button>

        {/* "Sign in with Google" also SIGNS YOU UP when no account exists, so
            in login mode — where the terms checkbox is not rendered and
            blockedByTerms() short-circuits to false — a brand new account
            could be created without the terms ever being shown. The checkbox
            still gates signup mode; this covers the other door. */}
        {mode === "login" && (
          <p className="ka text-[11px] text-ink-muted-2 leading-relaxed text-center mt-3">
            Google-ით გაგრძელებით ეთანხმები{" "}
            <Link to="/terms" className="underline hover:text-wine transition-colors">
              წესებს და პირობებს
            </Link>
            , ასევე{" "}
            <Link to="/privacy" className="underline hover:text-wine transition-colors">
              კონფიდენციალობის პოლიტიკას
            </Link>
            .
          </p>
        )}


        <button
          onClick={() => setMode(mode === "signup" ? "login" : "signup")}
          className="w-full text-center mt-6 text-sm text-ink-muted hover:text-wine transition-colors ka"
        >
          {mode === "signup" ? "უკვე მაქვს ანგარიში → შესვლა" : "ანგარიში არ მაქვს → რეგისტრაცია"}
        </button>

        <div className="flex items-center justify-center gap-4 mt-6 text-xs text-ink-muted-2 ka">
          <Link to="/privacy" className="hover:text-wine transition-colors">
            კონფიდენციალობის პოლიტიკა
          </Link>
          <span className="text-on-dark-muted">|</span>
          <Link to="/terms" className="hover:text-wine transition-colors">
            წესები და პირობები
          </Link>
        </div>
      </div>
    </Layout>
  );
}