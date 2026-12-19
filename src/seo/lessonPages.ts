// src/seo/lessonPages.ts
//
// HTML for the public lessons (speakbusy.com/gakvetili/make-tu-do) and their
// index (speakbusy.com/gakvetilebi). Same approach as wordPages.ts: plain HTML
// strings written into the build as real files, and rendered by the React
// routes too. The answer comes first on every page, because that is the part
// Google's AI answers quote.

import { LESSONS, type Lesson } from "./lessons";
import { SITE, cta, cut, esc, footer, header, wrap, type PageHead, type StaticPage } from "./wordPages";

export const LESSONS_PATH = "/gakvetilebi.html";
export const lessonPath = (l: Lesson) => `/gakvetili/${l.slug}.html`;

export function lessonHead(l: Lesson): PageHead {
  const path = lessonPath(l);
  return {
    title: `${l.title} | SpeakBusy`,
    description: cut(l.description, 160),
    path,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: l.title,
        description: l.description,
        inLanguage: "ka",
        url: SITE + path,
        author: { "@type": "Organization", name: "SpeakBusy", url: SITE + "/" },
        publisher: { "@type": "Organization", name: "SpeakBusy", url: SITE + "/" },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: l.title,
            acceptedAnswer: { "@type": "Answer", text: l.answer },
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "SpeakBusy", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "გაკვეთილები", item: SITE + LESSONS_PATH },
          { "@type": "ListItem", position: 3, name: l.title, item: SITE + path },
        ],
      },
    ],
  };
}

export function lessonsIndexHead(): PageHead {
  return {
    title: "ბიზნეს ინგლისურის მოკლე გაკვეთილები ქართულად | SpeakBusy",
    description: "Make თუ do, by თუ until, since თუ for, ცრუ მეგობრები და იმეილის შეცდომები: მოკლე გაკვეთილები ქართულად, მაგალითებითა და ტესტით.",
    path: LESSONS_PATH,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: LESSONS.map((l, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + lessonPath(l), name: l.title })),
      },
    ],
  };
}

function example(e: { en: string; ka: string; mark?: "bad" | "good" }): string {
  const badge =
    e.mark === "bad"
      ? `<span class="ka mr-2 inline-flex rounded-full bg-red-600/10 px-2 py-0.5 text-xs font-bold text-red-700 dark:text-red-300">არასწორია</span>`
      : e.mark === "good"
      ? `<span class="ka mr-2 inline-flex rounded-full bg-green-600/10 px-2 py-0.5 text-xs font-bold text-green-700 dark:text-green-300">სწორია</span>`
      : "";
  const en = e.mark === "bad" ? `<s class="text-ink-muted">${esc(e.en)}</s>` : esc(e.en);
  return `<li class="rounded-2xl border border-ink/10 bg-white/60 dark:bg-white/5 p-4">
      <p class="text-[16px] leading-snug">${badge}${en}</p>
      <p class="ka mt-1 text-[15px] leading-snug text-ink-muted">${esc(e.ka)}</p>
    </li>`;
}

export function lessonBody(l: Lesson): string {
  const i = LESSONS.indexOf(l);
  const more = [1, 2, 3].map((k) => LESSONS[(i + k) % LESSONS.length]);
  return wrap(`${header()}
<main>
  <nav class="ka text-sm text-ink-muted" aria-label="breadcrumb">
    <a href="/" class="underline underline-offset-4">SpeakBusy</a> ›
    <a href="${LESSONS_PATH}" class="underline underline-offset-4">გაკვეთილები</a>
  </nav>

  <h1 class="ka mt-4 text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">${esc(l.title)}</h1>

  <p class="ka mt-4 text-lg leading-relaxed">${esc(l.answer)}</p>

  ${l.sections
    .map(
      (s) => `<h2 class="ka mt-10 text-2xl font-extrabold">${esc(s.h)}</h2>
  ${s.text ? `<p class="ka mt-3 text-[16px] leading-relaxed">${esc(s.text)}</p>` : ""}
  ${s.examples?.length ? `<ul class="mt-4 space-y-3">\n    ${s.examples.map(example).join("\n    ")}\n  </ul>` : ""}`,
    )
    .join("\n\n  ")}

  ${
    l.quiz
      ? `<section class="paper-card mt-10 rounded-3xl p-6">
    <p class="ka text-sm font-bold uppercase tracking-wider text-paper-ink-muted">შეამოწმე თავი</p>
    <p class="mt-2 text-xl font-bold text-paper-ink">${esc(l.quiz.q)}</p>
    <p class="ka mt-2 text-[15px] text-paper-ink-muted">ვარიანტები: ${l.quiz.options.map(esc).join(", ")}</p>
    <details class="mt-4">
      <summary class="ka cursor-pointer text-[15px] font-bold text-paper-ink">ნახე პასუხი</summary>
      <p class="ka mt-2 text-[15px] text-paper-ink"><strong>${esc(l.quiz.answer)}</strong>. ${esc(l.quiz.why)}</p>
    </details>
  </section>`
      : ""
  }

  ${cta("ასეთი ინგლისური ყოველდღე, 5 წუთში")}

  <h2 class="ka mt-10 text-2xl font-extrabold">სხვა გაკვეთილები</h2>
  <ul class="mt-4 space-y-2">
    ${more.map((m) => `<li><a href="${lessonPath(m)}" class="ka underline underline-offset-4">${esc(m.title)}</a></li>`).join("\n    ")}
  </ul>
</main>
${footer()}`);
}

export function lessonsIndexBody(): string {
  return wrap(`${header()}
<main>
  <h1 class="ka mt-4 text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">ბიზნეს ინგლისურის მოკლე გაკვეთილები</h1>
  <p class="ka mt-4 text-lg leading-relaxed">
    ყველაზე ხშირი კითხვები და შეცდომები, რომლებიც ქართველებს ინგლისურ ენაზე სამსახურში აქვთ. თითოეულ გაკვეთილს აქვს პირდაპირი პასუხი, მაგალითები და მოკლე ტესტი.
  </p>
  <ul class="mt-8 space-y-3">
    ${LESSONS.map(
      (l) => `<li><a href="${lessonPath(l)}" class="block rounded-2xl border border-ink/10 bg-white/60 dark:bg-white/5 p-4 hover:border-ink/30">
      <span class="ka block text-lg font-bold">${esc(l.title)}</span>
      <span class="ka mt-1 block text-[15px] text-ink-muted">${esc(l.description)}</span>
    </a></li>`,
    ).join("\n    ")}
  </ul>
  ${cta("ისწავლე ბიზნეს ინგლისური დღეში 5 წუთში")}
</main>
${footer()}`);
}

export function allLessonPages(): StaticPage[] {
  return [
    { file: "gakvetilebi.html", head: lessonsIndexHead(), body: lessonsIndexBody() },
    ...LESSONS.map((l) => ({ file: `gakvetili/${l.slug}.html`, head: lessonHead(l), body: lessonBody(l) })),
  ];
}
