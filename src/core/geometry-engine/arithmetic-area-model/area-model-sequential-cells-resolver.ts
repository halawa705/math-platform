/**
 * @file area-model-sequential-cells-resolver.ts
 * @description محلل حتمي لمواقع الخلايا والمجاهيل في نموذج مساحة المستطيل للضرب (الموضع الصريح أو التسلسلي الطبيعي)
 * دون تسريب قيمة المجهول أو الاعتماد على ترتيب الصفوف والأعمدة عند وجود قيمة واحدة مفقودة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

export const MODULE_ID_AREA_MODEL_SEQUENTIAL_CELLS_RESOLVER =
  "area_model_sequential_cells_resolver" as const;

function sanitizeCellValueToken(raw: string): string {
  return raw
    .replace(/[`$\\]/g, "")
    .replace(/(?<=\d),(?=\d{3}\b)/g, "")
    .replace(/[\s،]+$/g, "")
    .replace(/[.;:]+$/g, "")
    .trim();
}

function isNumericToken(tok: string): boolean {
  return /^[0-9]+(?:\.[0-9]+)?$/.test(tok);
}

function isSymbolicUnknownToken(tok: string): boolean {
  return /^(?:[?؟]|[A-Za-z]|س|ص|ع|ك|م|ن)$/.test(tok);
}

export function resolveMultiplicationAreaModelCells(params: {
  readonly normalizedText: string;
  readonly topColumns: readonly string[];
  readonly sideRows: readonly string[];
  readonly computedGrid: readonly (readonly string[])[];
}): string[][] {
  const { normalizedText, topColumns, sideRows, computedGrid } = params;
  const cellGrid: string[][] = computedGrid.map((row) => [...row]);
  const numRows = sideRows.length;
  const numCols = topColumns.length;
  let hasPositionalCell = false;

  const applyPositional = (re: RegExp, rIdx: number, cIdx: number) => {
    const m = normalizedText.match(re);
    if (!m?.[1] || rIdx < 0 || rIdx >= numRows || cIdx < 0 || cIdx >= numCols) return;
    const tok = sanitizeCellValueToken(m[1]);
    if (tok) {
      cellGrid[rIdx][cIdx] = tok;
      hasPositionalCell = true;
    }
  };

  applyPositional(/أعلى\s*يسار\s*[:=]?\s*([^\s;؛،\]]+)/i, 0, 0);
  if (numCols >= 3) applyPositional(/أعلى\s*(?:وسط|منتصف)\s*[:=]?\s*([^\s;؛،\]]+)/i, 0, 1);
  applyPositional(/أعلى\s*يمين\s*[:=]?\s*([^\s;؛،\]]+)/i, 0, numCols - 1);
  applyPositional(/أسفل\s*يسار\s*[:=]?\s*([^\s;؛،\]]+)/i, numRows - 1, 0);
  if (numCols >= 3) applyPositional(/أسفل\s*(?:وسط|منتصف)\s*[:=]?\s*([^\s;؛،\]]+)/i, numRows - 1, 1);
  applyPositional(/أسفل\s*يمين\s*[:=]?\s*([^\s;؛،\]]+)/i, numRows - 1, numCols - 1);
  if (hasPositionalCell) return cellGrid;

  if (
    numRows === 2 &&
    numCols === 2 &&
    /(?:الخانة\s*(?:الأولى|أعلى)[\s\S]*?(?:المتغير|المجهول))/i.test(normalizedText)
  ) {
    const unknownVar = normalizedText.match(/(?:المتغير|المجهول)\s*([^\s،,;؛\]]+)/i)?.[1];
    const otherNumsMatch = normalizedText.match(
      /(?:تحتوي(?:\s*على)?\s*الأعداد|الأخرى\s*تحتوي(?:\s*على)?(?:\s*الأعداد)?)\s*([0-9.\s،,]+)/i
    );
    const otherNums = otherNumsMatch?.[1]?.match(/[0-9]+(?:\.[0-9]+)?/g);
    if (unknownVar) {
      cellGrid[0][0] = sanitizeCellValueToken(unknownVar);
      if (otherNums && otherNums.length >= 3) {
        cellGrid[0][1] = otherNums[0];
        cellGrid[1][0] = otherNums[1];
        cellGrid[1][1] = otherNums[2];
      }
      return cellGrid;
    }
  }

  const textBeforeAsked = normalizedText.split(/(?:(?:\.(?!\d)|[;؛\n])|^)\s*المطلوب\s*[:=]/i)[0] || normalizedText;
  const explicitUnknownMatch =
    textBeforeAsked.match(
      /(?:المستطيل|الجزء|المربع|الخانة)\s*(?:الرابع[ة]?|الأخير[ة]?|الصغير[ة]?|السفلي[ة]?|المتبقي[ة]?)[^;؛\]]*?(?:المجهول[ة]?|قيمت[هـا](?:\s*المجهولة)?|به|هو|هي|=|:)\s*([A-Za-z؟?]|س|ص|ع|ك|م|ن)(?=[\s.,،;؛\]]|$)/i
    ) ??
    textBeforeAsked.match(
      /(?:به|بداخله|قيمته(?:\s*المجهولة)?)\s*(?:المجهول|المتغير|الرمز)?\s*([A-Za-z؟?])(?=[\s.,،;؛\]]|$)/i
    );
  const unknownSym = explicitUnknownMatch?.[1] ? sanitizeCellValueToken(explicitUnknownMatch[1]) : undefined;

  const seqMatch = textBeforeAsked.match(
    /(?:مساحات\s*الأجزاء|المساحات\s*الجزئية|مساحات\s*المستطيلات|الأجزاء\s*(?:الناتجة|المعطاة|المحسوبة|الداخلية))[^:؛;\]]*?(?:هي|هما|:|=)\s*([^;؛\]]+)/i
  );
  const rawTokens = seqMatch?.[1]
    ? (seqMatch[1].match(/[0-9]+(?:\.[0-9]+)?|(?<![A-Za-z])[A-Za-z](?![A-Za-z])|[؟?]|(?<![أ-ي])[سصعكمن](?![أ-ي])/g) ?? [])
        .map(sanitizeCellValueToken)
        .filter(Boolean)
    : [];

  const totalCells = numRows * numCols;
  const numericTokens = rawTokens.filter(isNumericToken);
  const symTokens = rawTokens.filter(isSymbolicUnknownToken);
  const resolvedSym = symTokens[0] ?? unknownSym;

  if (resolvedSym && numericTokens.length === totalCells - 1) {
    const missingPositions: Array<{ r: number; c: number }> = [];
    const remainingNums = numericTokens.map(Number);
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const expected = Number(computedGrid[r][c]);
        const matchIdx = remainingNums.findIndex((n) => Math.abs(n - expected) < 1e-6);
        if (matchIdx !== -1) {
          remainingNums.splice(matchIdx, 1);
        } else {
          missingPositions.push({ r, c });
        }
      }
    }
    if (missingPositions.length === 1) {
      cellGrid[missingPositions[0].r][missingPositions[0].c] = resolvedSym;
      return cellGrid;
    }
  }

  if (rawTokens.length === totalCells) {
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        cellGrid[r][c] = rawTokens[r * numCols + c];
      }
    }
    return cellGrid;
  }

  if (resolvedSym) {
    cellGrid[numRows - 1][numCols - 1] = resolvedSym;
  }

  return cellGrid;
}
