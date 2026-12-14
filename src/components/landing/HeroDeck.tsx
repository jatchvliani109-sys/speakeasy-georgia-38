// src/components/landing/HeroDeck.tsx
//
// The landing hero's moving part: a small deck of paper flashcards, the same
// sand "paper" colour as the session card inside the app. Tap the front card
// to turn it between English and Georgian; tap again to turn it back. The
// card keeps the same word on both sides. Once it shows the Georgian, a small
// "next word" button deals the next card.
//
// It never turns on its own. Until the visitor touches it, the card lifts a
// corner every few seconds and a small hand pulses, as a hint that it turns.
// The hint stops for good after the first tap.
//
// Words are a fresh random set from the real bank on every visit
// (landingWords.ts), so the translations match what the app teaches.
//
// Motion rules: transform/opacity only; the pointer loop stops when it
// settles; reduced motion keeps the deck still and drops the hint animation.

import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, Pointer } from "lucide-react";
import { hasFinePointer, useReducedMotion } from "@/lib/motion";
import { deckWords } from "./landingWords";
import "./heroDeck.css";

const WORDS = deckWords(6);

const FLIP_MS = 700;

/** The fan is tighter on a phone so the back cards stay on screen. */
function poseSpread() {
  return typeof window !== "undefined" && window.innerWidth < 640 ? 0.55 : 1;
}

/** Resting pose of the three cards, back to front. */
const POSE = [
  { x: 34, y: -26, r: 7, depth: 0.45 },
  { x: -30, y: -12, r: -6, depth: 0.7 },
  { x: 0, y: 0, r: -1.5, depth: 1 },
];

export default function HeroDeck({ pointerArea }: { pointerArea?: RefObject<HTMLElement> }) {
  const reduced = useReducedMotion();
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [showBack, setShowBack] = useState(false);
  const [idx, setIdx] = useState(0);
  // The Georgian face changes only while it is hidden, so a word never
  // swaps in front of the visitor.
  const [backIdx, setBackIdx] = useState(0);
  const [touched, setTouched] = useState(false);

  // Lean toward the cursor. Mouse only.
  useEffect(() => {
    if (reduced || !hasFinePointer()) return;
    const area = pointerArea?.current ?? cardRefs.current[2]?.parentElement;
    if (!area) return;
    const spread = poseSpread();
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;
    const apply = () => {
      cur.x += (target.x - cur.x) * 0.09;
      cur.y += (target.y - cur.y) * 0.09;
      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        const p = POSE[i];
        const tx = p.x * spread + cur.x * 18 * p.depth;
        const ty = p.y * spread + cur.y * 12 * p.depth;
        el.style.transform =
          `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) ` +
          `rotate(${p.r}deg) rotateX(${(-cur.y * 7 * p.depth).toFixed(2)}deg) ` +
          `rotateY(${(cur.x * 9 * p.depth).toFixed(2)}deg)`;
      });
      if (Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.002) {
        raf = requestAnimationFrame(apply);
      } else {
        raf = 0;
      }
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const move = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      target.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      target.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      kick();
    };
    const leave = () => {
      target.x = 0;
      target.y = 0;
      kick();
    };
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    return () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, [reduced, pointerArea]);

  const turn = () => {
    setTouched(true);
    setShowBack((v) => !v);
  };

  const next = () => {
    const n = (idx + 1) % WORDS.length;
    setIdx(n); // the English face is hidden right now
    setShowBack(false);
    window.setTimeout(() => setBackIdx(n), FLIP_MS);
  };

  const front = WORDS[idx];
  const back = WORDS[backIdx];
  const hint = !touched && !reduced;

  return (
    <div
      className="hero-deck relative mx-auto w-[230px] sm:w-[300px] lg:w-[290px] xl:w-[320px] aspect-[16/10] sm:aspect-[4/3] [perspective:1100px]"
    >
      {/* two blank cards behind, for the deck's depth */}
      {[0, 1].map((i) => (
        <div
          key={i}
          ref={(el) => (cardRefs.current[i] = el)}
          aria-hidden
          className="hero-deal absolute inset-0 rounded-[22px] paper-card"
          style={{
            transform: `translate3d(${POSE[i].x * poseSpread()}px, ${POSE[i].y * poseSpread()}px, 0) rotate(${POSE[i].r}deg)`,
            animationDelay: `${380 + i * 110}ms`,
          }}
        >
          <div className="absolute inset-x-6 top-6 h-2 rounded-full bg-paper-3/70" />
          <div className="absolute inset-x-6 top-11 h-2 w-1/2 rounded-full bg-paper-3/60" />
        </div>
      ))}

      {/* the front card, which turns over */}
      <div
        ref={(el) => (cardRefs.current[2] = el)}
        className="hero-deal absolute inset-0"
        style={{
          transform: `translate3d(${POSE[2].x}px, ${POSE[2].y}px, 0) rotate(${POSE[2].r}deg)`,
          animationDelay: "600ms",
          transformStyle: "preserve-3d",
        }}
      >
        <div className={`absolute inset-0 [transform-style:preserve-3d] ${hint ? "hero-peek" : ""}`}>
        <button
          type="button"
          onClick={turn}
          aria-label={showBack ? `${back.en}: ${back.ka}. შეეხე, რომ უკან გადააბრუნო` : `${front.en}. შეეხე თარგმანის სანახავად`}
          className="group absolute inset-0 rounded-[22px] [transform-style:preserve-3d] transition-transform duration-700 ease-[cubic-bezier(0.77,0,0.175,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rule focus-visible:ring-offset-4 focus-visible:ring-offset-cream"
          style={{ transform: showBack ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          {/* English face */}
          <span className="paper-card absolute inset-0 rounded-[22px] [backface-visibility:hidden] flex flex-col items-start justify-between p-5 sm:p-7 text-left">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-paper-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-cta" />
              English
            </span>
            <span className="text-[1.7rem] sm:text-[2.3rem] font-extrabold tracking-tight text-paper-ink leading-none">
              {front.en}
            </span>
            <span className="ka inline-flex items-center gap-1.5 text-[11px] font-semibold text-paper-ink-muted">
              {hint && (
                <span className="hero-tap relative inline-flex h-5 w-5 items-center justify-center rounded-full bg-cta/15 text-cta" aria-hidden>
                  <Pointer size={12} strokeWidth={2.4} />
                </span>
              )}
              შეეხე, რომ გადააბრუნო
            </span>
          </span>
          {/* Georgian face */}
          <span className="paper-card absolute inset-0 rounded-[22px] [backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col items-start justify-between p-5 sm:p-7 text-left">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-paper-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-cta" />
              <span className="ka">ქართულად</span>
            </span>
            <span className="ka text-[1.3rem] sm:text-[1.75rem] font-extrabold text-paper-ink leading-tight">
              {back.ka}
            </span>
            {/* on a phone the card is too narrow for this line and the next-word button */}
            <span className="invisible sm:visible text-[12px] font-semibold text-paper-ink-muted">{back.en}</span>
          </span>
        </button>
        </div>

      </div>

    {/* next word: shown on the Georgian side. It sits outside the 3D card
        on purpose: inside it, the turned card covered it for taps in Safari
        and Chrome, so the button looked right but did nothing. */}
      <button
        type="button"
        onClick={next}
        tabIndex={showBack ? 0 : -1}
        aria-hidden={!showBack}
        className={`ka absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 inline-flex items-center gap-1 min-h-[34px] sm:min-h-[36px] rounded-full bg-paper-btn px-3 sm:px-3.5 text-[11.5px] sm:text-[12px] font-bold text-paper-btn-fg shadow-sm transition-[opacity,translate] duration-300 hover:bg-paper-btn/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rule ${
          showBack ? "opacity-100 translate-y-0 delay-500" : "pointer-events-none opacity-0 translate-y-1"
        }`}
      >
        შემდეგი სიტყვა
        <ArrowRight size={13} strokeWidth={2.5} />
      </button>
    </div>
  );
}
