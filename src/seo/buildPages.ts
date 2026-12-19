// src/seo/buildPages.ts
//
// A Vite plugin that runs at the end of `vite build` (also on Lovable's
// build). It writes the public word and lesson pages into the built site as
// real HTML files, and a sitemap that lists all of them:
//
//   dist/sitkvebi.html           dist/sitkva/deadline.html  (one per word)
//   dist/gakvetilebi.html        dist/gakvetili/make-tu-do.html (one per lesson)
//   dist/sitemap.xml
//
// The host serves sitkva/deadline.html at /sitkva/deadline.html (paths without
// an extension go to the app shell, so the URLs keep the .html). Each file is
// the normal app page (same scripts and styles) with the content already
// inside <div id="root"> and its own title, description, canonical link and
// structured data. Crawlers read it without JavaScript; for visitors, the app
// starts and the React route renders the same page.
//
// Only imported by vite.config.ts. Never by the app.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { SITE, allWordPages, esc, type StaticPage } from "./wordPages";
import { allLessonPages } from "./lessonPages";

/** Pages that are not generated here but belong in the sitemap. */
const OTHER_URLS: { path: string; priority: string; freq: string }[] = [
  { path: "/", priority: "1.0", freq: "weekly" },
  { path: "/contact", priority: "0.4", freq: "monthly" },
  { path: "/privacy", priority: "0.2", freq: "yearly" },
  { path: "/terms", priority: "0.2", freq: "yearly" },
];

const fileToPath = (file: string) => "/" + file;

function setMeta(html: string, attr: "name" | "property", key: string, value: string): string {
  const re = new RegExp(`<meta\\s+${attr}="${key}"[^>]*>`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
}

export function renderStaticPage(shell: string, page: StaticPage): string {
  const { head, body } = page;
  const url = SITE + head.path;
  let html = shell.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(head.title)}</title>`);
  html = setMeta(html, "name", "description", head.description);
  html = setMeta(html, "property", "og:title", head.title);
  html = setMeta(html, "property", "og:description", head.description);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "name", "twitter:title", head.title);
  html = setMeta(html, "name", "twitter:description", head.description);
  // The home page's own structured data does not describe this page.
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, "");
  const ld = head.jsonLd
    .map((j) => `    <script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`)
    .join("\n");
  html = html.replace("</head>", `    <link rel="canonical" href="${url}" />\n${ld}\n  </head>`);
  if (!html.includes('<div id="root"></div>')) throw new Error("seo-pages: no empty #root in index.html");
  return html.replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

export function sitemapXml(pages: StaticPage[], today: string): string {
  const rows = [
    ...OTHER_URLS.map((u) => ({ loc: SITE + u.path, freq: u.freq, priority: u.priority })),
    ...pages.map((p) => {
      const pth = fileToPath(p.file);
      const isIndex = !pth.slice(1).includes("/");
      return { loc: SITE + pth, freq: isIndex ? "weekly" : "monthly", priority: isIndex ? "0.8" : "0.6" };
    }),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.map((r) => `  <url><loc>${r.loc}</loc><lastmod>${today}</lastmod><changefreq>${r.freq}</changefreq><priority>${r.priority}</priority></url>`).join("\n")}
</urlset>
`;
}

export function seoPagesPlugin(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "speakbusy-seo-pages",
    apply: "build",
    configResolved(c) {
      config = c;
    },
    async closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir);
      const shell = await readFile(path.join(outDir, "index.html"), "utf8");
      const pages = [...allWordPages(), ...allLessonPages()];
      for (const page of pages) {
        const file = path.join(outDir, page.file);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, renderStaticPage(shell, page));
      }
      const today = new Date().toISOString().slice(0, 10);
      await writeFile(path.join(outDir, "sitemap.xml"), sitemapXml(pages, today));
      config.logger.info(`seo-pages: wrote ${pages.length} pages and sitemap.xml`);
    },
  };
}
