import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requireUser } from "../_shared/auth.ts";
import { consumeAiSession, refundAiSession, quotaExceededResponse } from "../_shared/aiQuota.ts";


const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY")!;

type Action =
  | "email_write"
  | "email_fix"
  | "cover_letter"
  | "resume_improve"
  | "bio_write"
  | "adjust";

type Profile = {
  fullName?: string;
  jobTitle?: string;
  industry?: string;
  skills?: string[];
  yearsOfExperience?: string;
  education?: string;
  rawResumeText?: string;
  level?: string;
  fields?: string[];
  goals?: string[];
};

// WHY THE GEORGIAN HERE IS A FIXED LIST.
//
// The model used to write its own one-line Georgian explanations. Asked for
// Georgian prose it produced things like "ეს ფრაზა ნეიტრალურად ახსნა
// გადავადების მიზეზი, რომელიც არ მომხდარა კონტროლირებადი" — grammatically
// broken, and impossible to fix from here because nobody can review every
// sentence a model will ever generate.
//
// So the split is: the REASONING is in English, where the model is reliable,
// and the Georgian is a label the model CHOOSES rather than writes. Anything
// it returns that is not on this list is replaced below, so a hallucinated
// label can never reach a user.
const WHY_TAGS = [
  "ასე უფრო პროფესიონალურია",
  "ასე უფრო ნათელია",
  "ასე უფრო მოკლეა",
  "თავაზიანი ფორმულირებაა",
  "ბუნებრივი ინგლისურია",
  "თავდაჯერებულად ჟღერს",
  "რბილად გადმოსცემს უსიამოვნოს",
  "კონკრეტიკას ამატებს",
  "ბიზნესში ხშირად გამოიყენება",
  "მკაფიოდ ითხოვს მოქმედებას",
  "გრამატიკულად სწორია",
  "ტონი შეესაბამება ადრესატს",
] as const;

const WHY_TAG_LIST = WHY_TAGS.map((s) => `"${s}"`).join(", ");
const WHY_TAG_RULE =
  `"whyKa" MUST be copied EXACTLY from this list, character for character — ` +
  `never translated, reworded or invented: [${WHY_TAG_LIST}]. ` +
  `Put the specific reasoning in "why", in English, one short sentence.`;

const WHY_SET = new Set<string>(WHY_TAGS as readonly string[]);

/** Replaces any whyKa the model invented with a label we control. */
function clampWhyTags(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clampWhyTags);
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    for (const k of Object.keys(o)) {
      if (k === "whyKa") {
        if (typeof o[k] !== "string" || !WHY_SET.has((o[k] as string).trim())) {
          o[k] = WHY_TAGS[0];
        }
      } else {
        o[k] = clampWhyTags(o[k]);
      }
    }
    return o;
  }
  return value;
}

const SYSTEM_BASE = `You are a senior professional writer helping Georgian users produce real English business documents they can actually use.
Output STRICT JSON only — no markdown, no commentary outside JSON.
Never use the em dash character (—) anywhere in your output, in Georgian or English. Use a comma, a colon or a full stop instead.
Rules:
- Output the polished English document.
- Add 3-6 "highlights": short phrases from the document, each with a Georgian label and a one-sentence English reason. These are subtle learning moments.
- ${WHY_TAG_RULE}
- Every other explanation, summary or note you write is in ENGLISH. The only Georgian you produce is the "title" field and the fixed labels above.
- Tone: professional, natural, modern (not stiff, not corporate-cliche).
- Use the user's profile/resume context to personalize specifics (industry, role, skills).
- Never invent fake credentials or specific employer names not in the profile.`;

function profileBlock(p: Profile) {
  return `
USER PROFILE:
- name: ${p.fullName || "(not provided)"}
- current role: ${p.jobTitle || "(not provided)"}
- industry: ${p.industry || "(not provided)"}
- years of experience: ${p.yearsOfExperience || "(not provided)"}
- education: ${p.education || "(not provided)"}
- skills: ${(p.skills || []).join(", ") || "(not provided)"}
- english level: ${p.level || "business_intermediate"}
- learning fields: ${(p.fields || []).join(", ") || "general"}
- learning goals: ${(p.goals || []).join(", ") || "general"}
${p.rawResumeText ? `\nRESUME TEXT (truncated to 3000 chars):\n${p.rawResumeText.slice(0, 3000)}` : ""}`;
}

function emailPrompt(b: any, p: Profile) {
  return `${profileBlock(p)}

TASK: Write a professional English email.

User's intent (Georgian or simple English):
"""${b.intent}"""

Recipient: ${b.recipient || "colleague"}
Relationship: ${b.relationship || "colleague"}
Desired outcome: ${b.outcome || "clear professional communication"}
Tone preference: ${b.tone || "balanced professional"}

Return JSON:
{
  "title": "short Georgian title for saving (e.g. 'იმეილი მენეჯერთან პროექტის გადადებაზე')",
  "subject": "English subject line",
  "content": "Full email body in English with greeting, body paragraphs separated by \\n\\n, and sign-off",
  "highlights": [
    { "phrase": "exact phrase from email", "whyKa": "one label from the allowed list", "why": "1 short English sentence" }
  ]
}`;
}

function coverLetterPrompt(b: any, p: Profile) {
  return `${profileBlock(p)}

TASK: Write a tailored English cover letter.

Target job title: ${b.jobTitle}
${b.jobDescription ? `Job description:\n"""${b.jobDescription.slice(0, 2500)}"""` : "(No job description provided — write based on title and the user's resume.)"}

Return JSON:
{
  "title": "short Georgian title (e.g. 'სამოტივაციო წერილი, Product Manager')",
  "content": "Full English cover letter — header, greeting, 3 body paragraphs, closing. Use \\n\\n between paragraphs",
  "emphasized": ["1-3 short ENGLISH bullets describing which parts of their experience were emphasized and why"],
  "highlights": [
    { "phrase": "exact phrase from letter", "whyKa": "one label from the allowed list", "why": "1 short English sentence" }
  ]
}`;
}

function resumeImprovePrompt(b: any, p: Profile) {
  return `${profileBlock(p)}

TASK: Analyze the user's resume and give specific, actionable improvements AND produce a fully rewritten, ready-to-use version of the resume.

Resume text:
"""${(b.resumeText || p.rawResumeText || "").slice(0, 4000)}"""

${b.jobDescription ? `Target role / job description:\n"""${b.jobDescription.slice(0, 2000)}"""` : ""}

Return JSON:
{
  "title": "Georgian title (e.g. 'რეზიუმეს გაუმჯობესება')",
  "content": "Short ENGLISH executive summary (3-5 sentences) of the resume's strengths and main areas to improve",
  "toneAssessmentKa": "1-2 ENGLISH sentences about overall professional tone",
  "missingKeywords": ["English keywords missing for the target role (5-10)"],
  "suggestions": [
    {
      "sectionKa": "section name as it appears in the resume, in English (e.g. 'Work experience — Project X')",
      "issueKa": "1-line ENGLISH explanation of what's weak",
      "before": "exact weak phrase from the resume (English)",
      "after": "stronger English rewrite",
      "whyKa": "one label from the allowed list",
      "why": "1 short English sentence on why the rewrite is stronger"
    }
  ],
  "rewrittenResume": "FULL rewritten resume in clean plain text English. STRICT RULES: (1) Keep EXACTLY the same sections and same order as the user's original (e.g. header/name, summary, experience, education, skills, etc. — only those that exist). (2) Keep ALL same factual information (companies, dates, roles, schools, skills). Do NOT invent or remove facts. (3) Rewrite phrasing with stronger professional language and action verbs; apply all suggestions above. (4) Use clear section headers in UPPERCASE on their own line, blank line between sections. (5) For experience entries: line 1 = Role — Company — Dates; following lines = '- ' bullets. (6) Plain text only, no markdown, real line breaks.",
  "highlights": []
}
Include 4-7 suggestions. The rewrittenResume must be the COMPLETE document the user can copy and paste.`;
}

function bioPrompt(b: any, p: Profile) {
  return `${profileBlock(p)}

TASK: Write a professional bio in three lengths.

Purpose: ${b.purpose || "general professional bio (LinkedIn, portfolio, email signature)"}
Tone preference: ${b.tone || "confident, warm, professional"}

Return JSON:
{
  "title": "Georgian title (e.g. 'პროფესიონალური ბიო')",
  "short": "2-3 sentence English bio",
  "medium": "1 paragraph (4-6 sentences) English bio",
  "full": "2-3 paragraph English bio with line breaks (\\n\\n)",
  "content": "use the medium version as the default content",
  "highlights": [
    { "phrase": "exact phrase from bio", "whyKa": "one label from the allowed list", "why": "1 short English sentence" }
  ]
}`;
}

function emailFixPrompt(b: any, p: Profile) {
  return `${profileBlock(p)}

TASK: The user pasted an English email they wrote. Produce an improved, polished professional version AND explain each meaningful change so the user learns.

Original email:
"""${(b.original || "").slice(0, 4000)}"""

Recipient context: ${b.recipient || "(not provided)"}
Purpose / desired outcome: ${b.purpose || "(not provided)"}
Tone preference: ${b.tone || "balanced professional"}

Rules:
- Keep the user's intent and core content. Do not invent facts.
- Fix grammar, clarity, structure, tone, professionalism.
- Improve subject line if there was one (or propose one).
- Identify 3-8 SPECIFIC changes with concrete before/after snippets, a Georgian label and a short ENGLISH sentence on why each change is better.

Return JSON:
{
  "title": "short Georgian title for saving (e.g. 'გასწორებული იმეილი კლიენტს')",
  "subject": "improved English subject line (or empty string if not applicable)",
  "content": "the improved English email (greeting, body paragraphs separated by \\n\\n, sign-off)",
  "changes": [
    {
      "before": "exact snippet from the original (English)",
      "after": "improved snippet (English)",
      "whyKa": "one label from the allowed list",
      "why": "1 short English sentence on why this is better"
    }
  ],
  "summaryKa": "2-3 sentence ENGLISH summary of what was improved overall",
  "highlights": [
    { "phrase": "exact phrase from improved email", "whyKa": "one label from the allowed list", "why": "1 short English sentence" }
  ]
}`;
}

function adjustPrompt(b: any) {
  return `Rewrite the following English document with the requested adjustment. Keep the same purpose and core content. Output JSON only.

Document type: ${b.docType}
Original:
"""${b.content}"""

Adjustment: ${b.adjustment}

Return JSON:
{
  "content": "the rewritten English document",
  "highlights": [ { "phrase": "...", "whyKa": "one label from the allowed list", "why": "1 short English sentence" } ]
}`;
}

async function callAI(system: string, user: string) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    const status = res.status === 429 || res.status === 402 ? res.status : 500;
    return { ok: false as const, status, error: `AI gateway ${res.status}`, detail: txt };
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content ?? "{}";
  try {
    return { ok: true as const, parsed: JSON.parse(content) };
  } catch {
    return { ok: true as const, parsed: { raw: content } };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  let claimedUserId: string | null = null;
  let claimedWeek: string | null = null;
  try {
    const _auth = await requireUser(req);
    if (_auth.error) return _auth.error;
    const body = (await req.json()) as { action: Action; profile?: Profile } & Record<string, any>;
    const profile = body.profile || {};

    const KNOWN: Action[] = [
      "email_write", "email_fix", "cover_letter", "resume_improve", "bio_write", "adjust",
    ];
    if (!KNOWN.includes(body.action)) {
      return new Response(JSON.stringify({ error: "unknown action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Server-side weekly AI cap — the client check is only a UI hint.
    const quota = await consumeAiSession(_auth.user.id);
    if (!quota.ok) return quotaExceededResponse(quota, corsHeaders);
    claimedUserId = _auth.user.id;
    claimedWeek = quota.week;

    let r;
    if (body.action === "email_write") {
      r = await callAI(SYSTEM_BASE, emailPrompt(body, profile));
    } else if (body.action === "email_fix") {
      r = await callAI(SYSTEM_BASE, emailFixPrompt(body, profile));
    } else if (body.action === "cover_letter") {
      r = await callAI(SYSTEM_BASE, coverLetterPrompt(body, profile));
    } else if (body.action === "resume_improve") {
      r = await callAI(SYSTEM_BASE, resumeImprovePrompt(body, profile));
    } else if (body.action === "bio_write") {
      r = await callAI(SYSTEM_BASE, bioPrompt(body, profile));
    } else {
      r = await callAI(SYSTEM_BASE, adjustPrompt(body));
    }
    if (!r.ok) {
      // A failed generation must not cost the user a session.
      if (claimedUserId && claimedWeek) await refundAiSession(claimedUserId, claimedWeek);
      return new Response(JSON.stringify({ error: r.error, detail: r.detail }), {
        status: r.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Last line of defence: a label the model invented instead of choosing
    // never reaches a Georgian user (see WHY_TAGS above).
    const safe = clampWhyTags(r.parsed) as Record<string, unknown>;

    return new Response(JSON.stringify({ ...safe, aiRemaining: quota.remaining }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    if (claimedUserId && claimedWeek) {
      try { await refundAiSession(claimedUserId, claimedWeek); } catch (_i) { /* best effort */ }
    }
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

});