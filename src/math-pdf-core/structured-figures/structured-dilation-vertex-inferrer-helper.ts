/**
 * @file structured-dilation-vertex-inferrer-helper.ts
 * @description مساعد ذري لاستنتاج أسماء رؤوس الصورة الناقصة في قالب التمدد الهندسي (`dilation_figure`)
 * من نص السؤال العربي (`△ABC صورة △HDC`، `المضلع EBGF صورة المضلع ABCD`) أو من تسميات الأشعة والأضلاع.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 115 سطراً).
 */

import type { DilationFigureSpec } from "./structured-extended-geometry-spec-types";

export const MODULE_ID_STRUCTURED_DILATION_VERTEX_INFERRER_HELPER =
  "structured_dilation_vertex_inferrer_helper" as const;

function splitVertexTokens(raw: string): string[] {
  const cleaned = raw.replace(/[′’`]/g, "'").replace(/[^A-Za-z']/g, "");
  return cleaned.match(/[A-Za-z]'*/g) ?? [];
}

function sameVertexSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a.map((x) => x.toUpperCase()));
  return b.every((x) => setA.has(x.toUpperCase()));
}

export function inferDilationImageVerticesFromPromptAndSpec(params: {
  readonly spec: DilationFigureSpec;
  readonly origVerts: readonly string[];
  readonly centerId: string;
  readonly contextPromptArabic?: string;
}): string[] {
  const { spec, origVerts, centerId, contextPromptArabic } = params;

  if (spec.imageVertices && spec.imageVertices.length === origVerts.length) {
    return [...spec.imageVertices];
  }

  let inferred: string[] | undefined;

  // 1. Parse Arabic phrasing: "△ABC صورة △HDC" / "△ADE هي صورة △ABC" / "المضلع EBGF صورة المضلع ABCD"
  if (contextPromptArabic) {
    const norm = contextPromptArabic
      .replace(/\\(?:triangle|Delta)\s*/g, "△")
      .replace(/\\\(|\\\)|\$/g, " ")
      .replace(/[′’`]/g, "'")
      .replace(/\s+/g, " ");
    const m = norm.match(
      /(?:△|Δ|المثلث|المضلع|الشكل|المربع|المستطيل)\s*([A-Z']{3,8})\s*(?:هو|هي)?\s*صورة\s*(?:△|Δ|المثلث|المضلع|الشكل|المربع|المستطيل)\s*([A-Z']{3,8})/i
    );
    if (m) {
      const imgSeq = splitVertexTokens(m[1]);
      const origSeq = splitVertexTokens(m[2]);
      if (imgSeq.length === origVerts.length && origSeq.length === origVerts.length) {
        if (sameVertexSet(origSeq, origVerts)) {
          inferred = origVerts.map((v) => {
            const idx = origSeq.findIndex((x) => x.toUpperCase() === v.toUpperCase());
            return idx >= 0 ? imgSeq[idx] : v === centerId ? centerId : `${v}'`;
          });
        } else if (sameVertexSet(imgSeq, origVerts)) {
          inferred = origVerts.map((v) => {
            const idx = imgSeq.findIndex((x) => x.toUpperCase() === v.toUpperCase());
            return idx >= 0 ? origSeq[idx] : v === centerId ? centerId : `${v}'`;
          });
        }
      }
    }
  }

  // 2. Reconcile explicit rayLabels pairs (e.g. rayLabels={"CD":"3","DA":"5"} enforces D->A even if prompt swapped order)
  if (!inferred) {
    inferred = origVerts.map((v) => (v === centerId ? centerId : (v.includes("'") ? v : `${v}'`)));
  }
  const origSet = new Set(origVerts);

  if (spec.rayLabels) {
    for (const key of Object.keys(spec.rayLabels)) {
      const toks = splitVertexTokens(key);
      if (toks.length !== 2) continue;
      const [u, w] = toks;
      if (u === centerId || w === centerId) continue;
      const origIdx = origSet.has(u) && !origSet.has(w) ? origVerts.indexOf(u) : origSet.has(w) && !origSet.has(u) ? origVerts.indexOf(w) : -1;
      const imgCand = origSet.has(u) ? w : u;
      if (origIdx >= 0 && inferred[origIdx] !== imgCand) {
        const otherIdx = inferred.indexOf(imgCand);
        if (otherIdx >= 0) {
          inferred[otherIdx] = inferred[origIdx];
        }
        inferred[origIdx] = imgCand;
      }
    }
  }

  return inferred;
}
