// src/pages/PublicPages.tsx
//
// The public word and lesson pages, as React routes:
//   /sitkvebi            all words          /gakvetilebi           all lessons
//   /sitkva/:slug        one word           /gakvetili/:slug       one lesson
//
// The same pages are also written into the built site as plain .html files
// (see src/seo/buildPages.ts), so search engines and AI crawlers read them
// without JavaScript. These routes render exactly the same HTML strings, so a
// visitor sees the same page whichever version the host serves.

import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useParams } from "react-router-dom";
import NotFound from "./NotFound";
import { SITE, findBySlug, indexBody, indexHead, wordBody, wordHead, type PageHead } from "@/seo/wordPages";
import { findLesson } from "@/seo/lessons";
import { lessonBody, lessonHead, lessonsIndexBody, lessonsIndexHead } from "@/seo/lessonPages";

function Page({ head, body }: { head: PageHead; body: string }) {
  // A new page should start at the top, unless it was opened at an anchor.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [head.path]);

  return (
    <>
      <Helmet>
        <title>{head.title}</title>
        <meta name="description" content={head.description} />
        <link rel="canonical" href={SITE + head.path} />
        <meta property="og:title" content={head.title} />
        <meta property="og:description" content={head.description} />
        <meta property="og:url" content={SITE + head.path} />
        {head.jsonLd.map((j, i) => (
          <script key={i} type="application/ld+json">{JSON.stringify(j)}</script>
        ))}
      </Helmet>
      <div dangerouslySetInnerHTML={{ __html: body }} />
    </>
  );
}

export function WordsIndexPage() {
  return <Page head={indexHead()} body={indexBody()} />;
}

export function WordPage() {
  const { slug = "" } = useParams();
  const w = findBySlug(slug);
  if (!w) return <NotFound />;
  return <Page head={wordHead(w)} body={wordBody(w)} />;
}

export function LessonsIndexPage() {
  return <Page head={lessonsIndexHead()} body={lessonsIndexBody()} />;
}

export function LessonPage() {
  const { slug = "" } = useParams();
  const l = findLesson(slug);
  if (!l) return <NotFound />;
  return <Page head={lessonHead(l)} body={lessonBody(l)} />;
}
