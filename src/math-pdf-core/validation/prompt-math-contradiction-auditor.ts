/**
 * @file prompt-math-contradiction-auditor.ts
 * @description مدقق ذري مستقل للتناقضات الرياضية في نص أسئلة NotebookLM قبل الطباعة:
 * - تناقض مجموع أجزاء قطعة مستقيمة (`AD + DC ≠ AC` عددياً أو جبرياً مثل `AD=x+4, DC=10, AC=2x+3` مع `AB=12`).
 * - تناقض متباينة أو مجموع زوايا المثلث في متن السؤال.
 * - تناقض الزوايا المتقابلة في الرباعي الدائري (`≠ 180°`).
 * - تناقض وضع الدائرتين مع أطوال `r1, r2, MN`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import type { PrintableMathQuestionItem } from "../pdf-layout-engine/a4-vector-html-sheet-renderer";
import { toWesternNumeralsSSOT } from "../ssot/numeral-and-unit-ssot";

export const MODULE_ID_PROMPT_MATH_CONTRADICTION_AUDITOR =
  "prompt_math_contradiction_auditor" as const;

interface LinearExpr {
  readonly a: number;
  readonly b: number;
}

const iso = (s: string) => `\u2066${s}\u2069`;

function normalizeMathPrompt(raw: string): string {
  return toWesternNumeralsSSOT(raw || "")
    .replace(/\\\(|\\\)|\$|\\overline\{?|\\text\{[^{}]*\}|\}/g, " ")
    .replace(/\\angle/g, "∠")
    .replace(/\\triangle|\\Delta/g, "△")
    .replace(/\\in/g, "∈")
    .replace(/\\parallel/g, "//")
    .replace(/\s+/g, " ")
    .trim();
}

function parseLinearExpr(raw: string): LinearExpr | null {
  const s = raw.replace(/[()]/g, "").replace(/\s+/g, "").replace(/سم|متر|مم|كم|م$/g, "");
  if (!s) return null;
  if (/^[+-]?\d+(?:\.\d+)?$/.test(s)) return { a: 0, b: Number(s) };
  const m = s.match(/^([+-]?\d*(?:\.\d+)?)([xس])([+-]\d+(?:\.\d+)?)?$/i);
  if (m) {
    const aStr = m[1];
    const a = aStr === "" || aStr === "+" ? 1 : aStr === "-" ? -1 : Number(aStr);
    const b = m[3] ? Number(m[3]) : 0;
    return Number.isFinite(a) && Number.isFinite(b) ? { a, b } : null;
  }
  const mRev = s.match(/^([+-]?\d+(?:\.\d+)?)([+-]\d*(?:\.\d+)?)([xس])$/i);
  if (mRev) {
    const b = Number(mRev[1]);
    const aStr = mRev[2];
    const a = aStr === "+" ? 1 : aStr === "-" ? -1 : Number(aStr);
    return Number.isFinite(a) && Number.isFinite(b) ? { a, b } : null;
  }
  return null;
}

function extractEdgeExpressions(norm: string): Map<string, LinearExpr> {
  const out = new Map<string, LinearExpr>();
  const re = /\b([A-Z]{2})\s*=\s*(\([^)]+\)|[+-]?\d*(?:\.\d+)?[xس](?:\s*[+-]\s*\d+(?:\.\d+)?)?|[+-]?\d+(?:\.\d+)?(?:\s*[+-]\s*\d*(?:\.\d+)?[xس])?)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(norm)) !== null) {
    const edge = m[1].toUpperCase();
    const expr = parseLinearExpr(m[2]);
    if (expr) {
      out.set(edge, expr);
      out.set(`${edge[1]}${edge[0]}`, expr);
    }
  }
  return out;
}

function extractSingleAngles(norm: string): Map<string, number> {
  const out = new Map<string, number>();
  const re = /(?:m\s*\(\s*∠\s*([A-Z])\s*\)|∠\s*([A-Z]))\s*=\s*(\d+(?:\.\d+)?)\s*(?:°|\\circ|\^\\circ|درجة)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(norm)) !== null) {
    const v = (m[1] || m[2] || "").toUpperCase();
    const deg = Number(m[3]);
    if (v && Number.isFinite(deg)) out.set(v, deg);
  }
  return out;
}

function checkCollinearSegmentSums(norm: string, edges: Map<string, LinearExpr>): string[] {
  const warnings: string[] = [];
  const colRe = /\b([A-Z])\s*(?:∈|تقع\s+على|على\s+الضلع|على|منتصف)\s*([A-Z]{2})\b/g;
  let m: RegExpExecArray | null;
  while ((m = colRe.exec(norm)) !== null) {
    const mid = m[1].toUpperCase();
    const full = m[2].toUpperCase();
    const a = full[0];
    const c = full[1];
    if (mid === a || mid === c) continue;

    const e1 = edges.get(`${a}${mid}`);
    const e2 = edges.get(`${mid}${c}`);
    const eFull = edges.get(`${a}${c}`);
    if (!e1 || !e2 || !eFull) continue;

    if (e1.a === 0 && e2.a === 0 && eFull.a === 0) {
      if (Math.abs(e1.b + e2.b - eFull.b) > 0.08) {
        warnings.push(
          `تنبيه صياغة (NotebookLM): مجموع الجزأين ${iso(`${a}${mid} (${e1.b})`)} + ${iso(`${mid}${c} (${e2.b})`)} = ${e1.b + e2.b} ولا يساوي ${iso(`${a}${c} (${eFull.b})`)}.`
        );
      }
      continue;
    }

    const diffA = e1.a + e2.a - eFull.a;
    const diffB = e1.b + e2.b - eFull.b;
    if (Math.abs(diffA) < 1e-6 && Math.abs(diffB) > 1e-3) {
      warnings.push(
        `تنبيه صياغة (NotebookLM): المعطيات على القطعة ${iso(`${a}${c}`)} متناقضة جبرياً (${iso(`${a}${mid} + ${mid}${c} ≠ ${a}${c}`)}) ولا يوجد حل لقيمة المجهول.`
      );
    } else if (Math.abs(diffA) > 1e-6) {
      const xVal = -diffB / diffA;
      const v1 = e1.a * xVal + e1.b;
      const v2 = e2.a * xVal + e2.b;
      const vF = eFull.a * xVal + eFull.b;
      if (v1 <= 0 || v2 <= 0 || vF <= 0) {
        warnings.push(
          `تنبيه صياغة (NotebookLM): حل أطوال ${iso(`${a}${mid} + ${mid}${c} = ${a}${c}`)} ينتج طولاً سالباً أو صفرياً (${xVal.toFixed(2)}).`
        );
        continue;
      }
      // تحقق إضافي من حالة التشابه الشهيرة AB² = AD · AC (مثل المقالي 31 / PDF #44)
      const simMatch = norm.match(new RegExp(`m\\s*\\(\\s*∠\\s*${a}([A-Z])${mid}\\s*\\)\\s*=\\s*m\\s*\\(\\s*∠\\s*${a}${c}\\1\\s*\\)`, "i"));
      const bVert = simMatch?.[1]?.toUpperCase();
      const eAB = bVert ? edges.get(`${a}${bVert}`) : undefined;
      if (bVert && eAB && eAB.a === 0 && Math.abs(v1 * vF - eAB.b * eAB.b) > 0.25) {
        warnings.push(
          `تنبيه صياغة (NotebookLM): تناقض عددي بين ${iso(`${a}${mid} + ${mid}${c} = ${a}${c}`)} وبين شرط التشابه ${iso(`${a}${bVert}² = ${a}${mid} · ${a}${c}`)} (${Math.round(v1 * vF)} ≠ ${Math.round(eAB.b * eAB.b)}).`
        );
      }
    }
  }
  return warnings;
}

function checkTriangleAndCyclicQuadAndCircles(
  norm: string,
  edges: Map<string, LinearExpr>,
  angles: Map<string, number>
): string[] {
  const warnings: string[] = [];

  // 1. متباينة المثلث ومجموع الزوايا في نص السؤال
  const triM = norm.match(/△\s*([A-Z]{3})/);
  if (triM) {
    const [u, v, w] = triM[1].toUpperCase().split("");
    const s1 = edges.get(`${u}${v}`);
    const s2 = edges.get(`${v}${w}`);
    const s3 = edges.get(`${u}${w}`);
    if (s1?.a === 0 && s2?.a === 0 && s3?.a === 0) {
      if (s1.b + s2.b <= s3.b || s1.b + s3.b <= s2.b || s2.b + s3.b <= s1.b) {
        warnings.push(
          `تنبيه صياغة (NotebookLM): أطوال أضلاع المثلث ${iso(`${u}${v}${w}`)} (${s1.b}، ${s2.b}، ${s3.b}) لا تحقق متباينة المثلث.`
        );
      }
    }
    const triAngs = [angles.get(u), angles.get(v), angles.get(w)].filter((x): x is number => x !== undefined);
    if (triAngs.length === 2 && triAngs[0] + triAngs[1] >= 180) {
      warnings.push(`تنبيه صياغة (NotebookLM): مجموع زاويتين في المثلث ${iso(triM[1])} يساوي ${triAngs[0] + triAngs[1]}° (يجب أن يقل عن 180°).`);
    } else if (triAngs.length === 3 && Math.abs(triAngs[0] + triAngs[1] + triAngs[2] - 180) > 1.2) {
      warnings.push(`تنبيه صياغة (NotebookLM): مجموع زوايا المثلث ${iso(triM[1])} يساوي ${triAngs[0] + triAngs[1] + triAngs[2]}° وليس 180°.`);
    }
  }

  // 2. الرباعي الدائري: مجموع كل زاويتين متقابلتين = 180°
  if (/رباعي\s*دائري/i.test(norm)) {
    const quadM = norm.match(/\b([A-Z]{4})\b/);
    if (quadM) {
      const [a, b, c, d] = quadM[1].toUpperCase().split("");
      const aA = angles.get(a), aC = angles.get(c), aB = angles.get(b), aD = angles.get(d);
      if (aA !== undefined && aC !== undefined && Math.abs(aA + aC - 180) > 1.2) {
        warnings.push(`تنبيه صياغة (NotebookLM): الزاويتان المتقابلتان في الرباعي الدائري (${iso(a)} + ${iso(c)} = ${aA + aC}°) لا تساويان 180°.`);
      }
      if (aB !== undefined && aD !== undefined && Math.abs(aB + aD - 180) > 1.2) {
        warnings.push(`تنبيه صياغة (NotebookLM): الزاويتان المتقابلتان في الرباعي الدائري (${iso(b)} + ${iso(d)} = ${aB + aD}°) لا تساويان 180°.`);
      }
    }
  }

  // 3. علاقة الدائرتين مع r1, r2, MN
  const radiiM = norm.match(/نصفي\s*قطريهما\s*(\d+(?:\.\d+)?)\s*(?:سم|م)?\s*و\s*(\d+(?:\.\d+)?)/i);
  const mnM = norm.match(/(?:MN|م\s*ن|البعد\s*بين\s*مركزيهما(?:\s*يساوي)?)\s*=?\s*(\d+(?:\.\d+)?)/i);
  if (radiiM && mnM) {
    const r1 = Number(radiiM[1]);
    const r2 = Number(radiiM[2]);
    const mn = Number(mnM[1]);
    const sum = r1 + r2;
    const diff = Math.abs(r1 - r2);
    if (/متماستان\s*من\s*الخارج/i.test(norm) && Math.abs(mn - sum) > 0.1) {
      warnings.push(`تنبيه صياغة (NotebookLM): الدائرتان موصوفتان بأنهما متماستان من الخارج لكن ${iso(`MN=${mn}`)} لا يساوي ${sum}.`);
    } else if (/متماستان\s*من\s*الداخل/i.test(norm) && Math.abs(mn - diff) > 0.1) {
      warnings.push(`تنبيه صياغة (NotebookLM): الدائرتان موصوفتان بأنهما متماستان من الداخل لكن ${iso(`MN=${mn}`)} لا يساوي ${diff}.`);
    } else if (/متقاطعتان/i.test(norm) && !(mn > diff + 0.05 && mn < sum - 0.05)) {
      warnings.push(`تنبيه صياغة (NotebookLM): الدائرتان موصوفتان بأنهما متقاطعتان لكن ${iso(`MN=${mn}`)} خارج الفترة (${diff}، ${sum}).`);
    } else if (/متباعدتان/i.test(norm) && mn <= sum + 0.05) {
      warnings.push(`تنبيه صياغة (NotebookLM): الدائرتان موصوفتان بأنهما متباعدتان لكن ${iso(`MN=${mn}`)} ليس أكبر من ${sum}.`);
    }
  }

  return warnings;
}

function checkCollinearParallelImpossibility(norm: string): string[] {
  const warnings: string[] = [];
  const colMatch = norm.match(/(?:النقط|النقاط)\s*([A-Z](?:\s*[,،و]\s*[A-Z]){2,5})\s*على\s*استقامة\s*واحدة/i);
  if (!colMatch) return warnings;
  const colPtsList = colMatch[1]
    .split(/\s*[,،و]\s*/)
    .map((x) => x.trim().toUpperCase())
    .filter((x) => /^[A-Z]$/.test(x));
  if (colPtsList.length < 3) return warnings;
  const colSet = new Set(colPtsList);

  const parMatches = norm.matchAll(/\b([A-Z]{2})\s*(?:\/\/|∥|يوازي)\s*([A-Z]{2})\b/g);
  for (const pm of parMatches) {
    const e1 = pm[1].toUpperCase();
    const e2 = pm[2].toUpperCase();
    const e1In = colSet.has(e1[0]) && colSet.has(e1[1]);
    const e2In = colSet.has(e2[0]) && colSet.has(e2[1]);
    const e1Any = colSet.has(e1[0]) || colSet.has(e1[1]);
    const e2Any = colSet.has(e2[0]) || colSet.has(e2[1]);
    if ((e1In && e2Any) || (e2In && e1Any)) {
      const shared = (e1In ? [e2[0], e2[1]] : [e1[0], e1[1]]).find((v) => colSet.has(v)) ?? "";
      warnings.push(
        `تنبيه صياغة (NotebookLM): تناقض هندسي مستحيل — النقط ${iso(colPtsList.join(", "))} على استقامة واحدة بينما ${iso(`${e1} // ${e2}`)} وتشترك النقطة ${iso(shared)} على نفس الخط مما ينهار معه المثلث.`
      );
    }
  }
  return warnings;
}

function checkProofVsAnswerContradiction(q: PrintableMathQuestionItem): string[] {
  const promptNorm = normalizeMathPrompt(q.promptAr || "");
  const ansNorm = `${q.modelAnswerAr || ""} ${(q.solutionStepsAr ?? []).join(" ")}`;
  if (!promptNorm || !ansNorm) return [];
  const asksProveEqual = /(?:ف?أثبت|ف?برهن)\s+أن\s+[^،.؟\n]{1,40}=/.test(promptNorm);
  const concludesNotEqual = /(?:غير\s+متساويتين|غير\s+متساويين|≠|\\neq|\\ne\b)/.test(ansNorm);
  if (asksProveEqual && concludesNotEqual) {
    return [
      "تنبيه صياغة (NotebookLM): السؤال يطلب «أثبت أن ... = ...» لكن نموذج الحل يذكر أنهما غير متساويتين (≠) — يرجى تصحيح صياغة السؤال إلى «بيّن هل ...» أو تصحيح الدالتين.",
    ];
  }
  return [];
}

export function detectPromptMathContradictions(q: PrintableMathQuestionItem): readonly string[] {
  const norm = normalizeMathPrompt(q.promptAr || "");
  if (!norm) return [];
  const edges = extractEdgeExpressions(norm);
  const angles = extractSingleAngles(norm);
  return [
    ...checkCollinearSegmentSums(norm, edges),
    ...checkTriangleAndCyclicQuadAndCircles(norm, edges, angles),
    ...checkCollinearParallelImpossibility(norm),
    ...checkProofVsAnswerContradiction(q),
  ];
}
