// src/seo/wordPages.ts
//
// Public word pages: one page per word in the bank (speakbusy.com/sitkva/deadline)
// plus an index of all of them (speakbusy.com/sitkvebi).
//
// Why: people search Google in Georgian for things like "deadline ქართულად" or
// "რას ნიშნავს deadline", and Google's AI answers quote pages that answer that
// question directly. Until now the site had nothing to quote: one landing page
// and the legal pages.
//
// Everything here is plain HTML strings, used twice:
//   1. vite.config.ts writes them into the built site as real .html files, so
//      every crawler (Google, Bing for ChatGPT, Brave for Claude) reads the
//      content without running any JavaScript.
//   2. The React routes /sitkva/:slug and /sitkvebi render the same strings, so
//      a visitor sees the same page even if the host serves the app shell.
// One source, so the two can never disagree.
//
// The Tailwind classes below are picked up because tailwind.config scans
// src/**/*.ts. No em dashes in anything a reader sees.

import { ALL_WORDS, type VocabWord } from "../pages/paths/business/lib/vocabBank";

export const SITE = "https://speakbusy.com";
const AUDIO_BASE = "https://hmpwjhzrmfyapijikkuc.supabase.co/storage/v1/object/public/word-audio/";
const SIGNUP = "/auth?mode=signup";
const TOTAL = ALL_WORDS.length;

/** Georgian names of the topics, for "related words" headings. */
const WEEK_TOPIC: Record<number, string> = {
  1: "საბაზისო სიტყვები",
  2: "კომუნიკაცია",
  3: "გუნდური მუშაობა",
  4: "ნიუანსები",
};
const FIELD_KA: Record<string, string> = {
  remote_work: "დისტანციური მუშაობა",
  management: "მენეჯმენტი",
  marketing: "მარკეტინგი",
  sales: "გაყიდვები",
  finance: "ფინანსები",
  project_management: "პროექტების მართვა",
  hr: "HR",
};

// The public URLs end in .html: Lovable's host sends any path without a file
// extension to the app shell, so /sitkva/deadline would never reach the
// pre-rendered file. /sitkva/deadline.html does. The clean URLs still work in
// the app (React routes), and their canonical points at the .html address.
export const wordPath = (w: VocabWord) => `/sitkva/${w.key}.html`;
export const INDEX_PATH = "/sitkvebi.html";
export const stripHtml = (slug: string) => slug.replace(/\.html$/, "");

export function findBySlug(slug: string): VocabWord | undefined {
  const key = stripHtml(slug);
  return ALL_WORDS.find((w) => w.key === key);
}

// ---------- small helpers ----------
export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
/** The bank was cleaned of em dashes; this keeps any stray one off the page. */
export const clean = (s: string) => (s || "").replace(/\s*—\s*/g, ": ").trim();
export const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

function topicOf(w: VocabWord): string {
  if (w.field) return FIELD_KA[w.field] ?? "ბიზნეს სიტყვები";
  return WEEK_TOPIC[w.week ?? 0] ?? "ბიზნეს სიტყვები";
}

/** Up to 8 words from the same week or field, the ones next to it in the bank first. */
function related(w: VocabWord): VocabWord[] {
  const group = ALL_WORDS.filter((x) =>
    x.key !== w.key && (w.field ? x.field === w.field : !x.field && x.week === w.week),
  );
  const i = ALL_WORDS.indexOf(w);
  return group
    .map((x) => ({ x, d: Math.abs(ALL_WORDS.indexOf(x) - i) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 8)
    .map((o) => o.x);
}

// ---------- head (title, description, structured data) ----------
export type PageHead = {
  title: string;
  description: string;
  path: string;
  jsonLd: object[];
};

export function wordHead(w: VocabWord): PageHead {
  const en = clean(w.en);
  const ka = clean(w.ka);
  const path = wordPath(w);
  return {
    title: `${en} ქართულად: ${ka}. მნიშვნელობა და მაგალითები | SpeakBusy`,
    description: cut(`${en} ქართულად ნიშნავს „${ka}“. ${clean(w.explanationKa)} მაგალითი: ${clean(w.exampleEn)}`, 158),
    path,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "DefinedTerm",
        name: en,
        alternateName: ka,
        description: `${ka}. ${clean(w.explanationKa)}`,
        inLanguage: "en",
        url: SITE + path,
        inDefinedTermSet: {
          "@type": "DefinedTermSet",
          name: "SpeakBusy: ბიზნეს ინგლისურის ლექსიკონი",
          url: SITE + INDEX_PATH,
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "SpeakBusy", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "ბიზნეს სიტყვები", item: SITE + INDEX_PATH },
          { "@type": "ListItem", position: 3, name: en, item: SITE + path },
        ],
      },
    ],
  };
}

export function indexHead(): PageHead {
  return {
    title: `ბიზნეს ინგლისურის ${TOTAL} სიტყვა ქართულად | SpeakBusy`,
    description: cut(
      `${TOTAL} ბიზნეს ინგლისურის სიტყვა ქართული თარგმანით, ახსნით, გამოთქმით და სამსახურის მაგალითებით: deadline, invoice, stakeholder და სხვა.`,
      158,
    ),
    path: INDEX_PATH,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "DefinedTermSet",
        name: "SpeakBusy: ბიზნეს ინგლისურის ლექსიკონი",
        description: `${TOTAL} ბიზნეს ინგლისურის სიტყვა ქართული ახსნებით`,
        url: SITE + INDEX_PATH,
        inLanguage: ["en", "ka"],
      },
    ],
  };
}

// ---------- shared chrome ----------
const WORDMARK =
  `<a href="/" class="inline-flex items-baseline text-xl leading-none tracking-tight text-ink" style="font-family:'Fraunces','Instrument Serif',Georgia,serif" aria-label="SpeakBusy">` +
  `<span style="font-weight:300">Speak</span><span style="font-weight:500;font-style:italic">Busy</span></a>`;

export function header(): string {
  return `<header class="flex items-center justify-between gap-4 py-5">
  ${WORDMARK}
  <a href="${SIGNUP}" class="ka inline-flex items-center min-h-[40px] rounded-full bg-cta px-4 text-sm font-bold text-cta-fg">დაიწყე უფასოდ</a>
</header>`;
}

export function cta(lead: string): string {
  return `<section class="paper-card mt-10 rounded-3xl p-6 sm:p-7">
  <p class="ka text-lg font-extrabold text-paper-ink">${lead}</p>
  <p class="ka mt-2 text-[15px] leading-relaxed text-paper-ink-muted">SpeakBusy-ში ${TOTAL} ბიზნეს სიტყვაა ქართული ახსნებით და აუდიოთი. დღეში 5 წუთი და ნასწავლი სიტყვები გამეორებით გამახსოვრდება.</p>
  <a href="${SIGNUP}" class="ka mt-4 inline-flex items-center justify-center min-h-[48px] rounded-xl bg-cta px-5 text-sm font-bold text-cta-fg">დაიწყე უფასოდ</a>
</section>`;
}

export function footer(): string {
  return `<footer class="ka mt-12 border-t border-ink/10 py-6 text-sm text-ink-muted">
  <nav class="flex flex-wrap gap-x-5 gap-y-2">
    <a href="/" class="underline underline-offset-4">მთავარი</a>
    <a href="${INDEX_PATH}" class="underline underline-offset-4">ყველა სიტყვა</a>
    <a href="/gakvetilebi.html" class="underline underline-offset-4">გაკვეთილები</a>
    <a href="https://www.instagram.com/speakbusy/" class="underline underline-offset-4" rel="noopener">Instagram</a>
    <a href="https://www.tiktok.com/@speakbusy" class="underline underline-offset-4" rel="noopener">TikTok</a>
    <a href="/privacy" class="underline underline-offset-4">კონფიდენციალობა</a>
    <a href="/terms" class="underline underline-offset-4">წესები და პირობები</a>
  </nav>
  <p class="mt-3">© ${new Date().getFullYear()} SpeakBusy</p>
</footer>`;
}

export const wrap = (inner: string) =>
  `<div class="min-h-screen bg-background text-ink"><div class="mx-auto max-w-2xl px-5">${inner}</div></div>`;

// ---------- the word page ----------
export function wordBody(w: VocabWord): string {
  const en = esc(clean(w.en));
  const ka = esc(clean(w.ka));
  const examples = [
    [w.exampleEn, w.exampleKa],
    [w.example2En, w.example2Ka],
  ].filter(([e]) => e);
  const colls = (w.collocations ?? []).filter((c) => c.en);
  const rel = related(w);

  return wrap(`${header()}
<main>
  <nav class="ka text-sm text-ink-muted" aria-label="breadcrumb">
    <a href="/" class="underline underline-offset-4">SpeakBusy</a> ›
    <a href="${INDEX_PATH}" class="underline underline-offset-4">ბიზნეს სიტყვები</a> ›
    <span>${en}</span>
  </nav>

  <h1 class="ka mt-4 text-4xl font-extrabold leading-tight tracking-tight">${en} ქართულად</h1>

  <p class="ka mt-4 text-lg leading-relaxed">
    ინგლისური სიტყვა <strong>${en}</strong> ქართულად ნიშნავს: <strong>${ka}</strong>. ${esc(clean(w.explanationKa))}
  </p>

  <section class="paper-card mt-6 rounded-3xl p-6">
    <p class="text-3xl font-extrabold text-paper-ink">${en}</p>
    <p class="ka mt-1 text-xl font-bold text-paper-ink">${ka}</p>
    ${w.pronunciation ? `<p class="ka mt-3 text-[15px] text-paper-ink-muted">გამოითქმის ასე: <strong class="text-paper-ink">${esc(clean(w.pronunciation))}</strong></p>` : ""}
    <audio class="mt-4 w-full" controls preload="none" src="${AUDIO_BASE}${encodeURIComponent(w.key)}.mp3">
      <a href="${AUDIO_BASE}${encodeURIComponent(w.key)}.mp3">მოუსმინე</a>
    </audio>
  </section>

  <h2 class="ka mt-10 text-2xl font-extrabold">მაგალითები</h2>
  <ul class="mt-4 space-y-3">
    ${examples
      .map(
        ([e, k]) => `<li class="rounded-2xl border border-ink/10 bg-white/60 dark:bg-white/5 p-4">
      <p class="text-[16px] leading-snug">${esc(clean(e))}</p>
      <p class="ka mt-1 text-[15px] leading-snug text-ink-muted">${esc(clean(k))}</p>
    </li>`,
      )
      .join("\n    ")}
  </ul>

  ${
    colls.length
      ? `<h2 class="ka mt-10 text-2xl font-extrabold">როგორ იყენებენ</h2>
  <p class="ka mt-2 text-[15px] text-ink-muted">სიტყვები, რომლებთანაც ${en} ყველაზე ხშირად გვხვდება:</p>
  <ul class="mt-4 grid gap-2 sm:grid-cols-2">
    ${colls
      .map(
        (c) => `<li class="rounded-xl border border-ink/10 bg-white/60 dark:bg-white/5 px-4 py-3"><span class="font-bold">${esc(clean(c.en))}</span><span class="ka block text-sm text-ink-muted">${esc(clean(c.ka))}</span></li>`,
      )
      .join("\n    ")}
  </ul>`
      : ""
  }

  ${cta(`ისწავლე ${en} და კიდევ ${TOTAL - 1} ბიზნეს სიტყვა`)}

  ${
    rel.length
      ? `<h2 class="ka mt-10 text-2xl font-extrabold">მსგავსი სიტყვები: ${esc(topicOf(w))}</h2>
  <ul class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
    ${rel
      .map(
        (r) => `<li><a href="${wordPath(r)}" class="block rounded-xl border border-ink/10 bg-white/60 dark:bg-white/5 px-3 py-2 hover:border-ink/30"><span class="font-bold">${esc(clean(r.en))}</span><span class="ka block text-xs text-ink-muted">${esc(clean(r.ka))}</span></a></li>`,
      )
      .join("\n    ")}
  </ul>`
      : ""
  }
</main>
${footer()}`);
}

// ---------- the index of all words ----------
export function indexBody(): string {
  const sorted = [...ALL_WORDS].sort((a, b) => a.en.localeCompare(b.en, "en"));
  const groups = new Map<string, VocabWord[]>();
  for (const w of sorted) {
    const letter = w.en.trim()[0]?.toUpperCase() || "#";
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter)!.push(w);
  }
  const letters = [...groups.keys()];

  return wrap(`${header()}
<main>
  <h1 class="ka mt-4 text-4xl font-extrabold leading-tight tracking-tight">ბიზნეს ინგლისურის ${TOTAL} სიტყვა ქართულად</h1>
  <p class="ka mt-4 text-lg leading-relaxed">
    სიტყვები, რომლებიც სამსახურში ყოველდღე გვხვდება: იმეილებში, შეხვედრებზე და გასაუბრებებზე. თითოეულს აქვს ქართული თარგმანი, ახსნა, გამოთქმა, აუდიო და ორი რეალური მაგალითი.
  </p>
  <nav class="mt-6 flex flex-wrap gap-1.5" aria-label="ასოები">
    ${letters.map((l) => `<a href="#${l}" class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ink/15 text-sm font-bold hover:border-ink/40">${l}</a>`).join("")}
  </nav>
  ${letters
    .map(
      (l) => `<section id="${l}" class="mt-8">
    <h2 class="text-2xl font-extrabold">${l}</h2>
    <ul class="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
      ${groups
        .get(l)!
        .map((w) => `<li><a href="${wordPath(w)}" class="underline-offset-4 hover:underline"><span class="font-bold">${esc(clean(w.en))}</span> <span class="ka text-ink-muted">${esc(clean(w.ka))}</span></a></li>`)
        .join("\n      ")}
    </ul>
  </section>`,
    )
    .join("\n  ")}
  ${cta("ისწავლე ეს სიტყვები დღეში 5 წუთში")}
</main>
${footer()}`);
}

// ---------- everything the build writes ----------
export type StaticPage = { file: string; head: PageHead; body: string };

export function allWordPages(): StaticPage[] {
  return [
    { file: "sitkvebi.html", head: indexHead(), body: indexBody() },
    ...ALL_WORDS.map((w) => ({ file: `sitkva/${w.key}.html`, head: wordHead(w), body: wordBody(w) })),
  ];
}
