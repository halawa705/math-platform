/**
 * @file mcq-choice-markers-parser-helper.ts
 * @description محلل ومستخرج بدائل الاختيار من متعدد الأربعة بالترتيب القانوني (أ←ب←جـ←د) مع حراسة
 * كاملة ضد اختصارات الأقواس مثل `(ع. م. أ)` و`(م. م. أ)` ومنع إزاحة الخيارات أو تكرار `(د)`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 200 سطراً).
 */

export const MODULE_ID_MCQ_CHOICE_MARKERS_PARSER_HELPER =
  "mcq_choice_markers_parser_helper" as const;

const OPTION_MARKER_REGEX =
  /(?:^|\n|\s+)(\(\s*(?:أ|ا|ب|جـ?|د|A|B|C|D)\s*\)|(?:أ|ب|جـ|د|A|B|C|D)\s*[)\].:-])(?=\s|$|\n)/gi;

interface IndexedOptionMarker {
  readonly slot: 0 | 1 | 2 | 3;
  readonly matchStart: number;
  readonly contentStart: number;
  readonly atLineStart: boolean;
}

function resolveMarkerSlot(rawToken: string): 0 | 1 | 2 | 3 | undefined {
  const letter = rawToken
    .replace(/[\s()[\].:-]/g, "")
    .trim()
    .toUpperCase();
  if (letter === "أ" || letter === "ا" || letter === "A") return 0;
  if (letter === "ب" || letter === "B") return 1;
  if (letter === "ج" || letter === "جـ" || letter === "C") return 2;
  if (letter === "د" || letter === "D") return 3;
  return undefined;
}

function hasUnclosedOpenParenOnSameLine(text: string, markerStart: number): boolean {
  const lineStart = text.lastIndexOf("\n", Math.max(0, markerStart - 1)) + 1;
  const linePrefix = text.slice(lineStart, markerStart);
  let openCount = 0;
  let closeCount = 0;
  for (let i = 0; i < linePrefix.length; i++) {
    if (linePrefix[i] === "(") openCount++;
    else if (linePrefix[i] === ")") closeCount++;
  }
  return openCount > closeCount;
}

function collectValidOrderedMarkers(text: string): IndexedOptionMarker[] {
  const valid: IndexedOptionMarker[] = [];
  for (const m of text.matchAll(OPTION_MARKER_REGEX)) {
    const token = m[1] ?? "";
    const fullIdx = m.index ?? 0;
    const tokenOffset = m[0].lastIndexOf(token);
    const matchStart = fullIdx + Math.max(0, tokenOffset);
    const contentStart = fullIdx + m[0].length;
    const slot = resolveMarkerSlot(token);
    if (slot === undefined) continue;

    // تجاهل أي علامة تنتهي بقوس مغلق `أ)` إذا كانت تغلق قوساً مفتوحاً على نفس السطر مثل `(ع. م. أ)` أو `(م. م. أ)`
    const trimmedToken = token.trim();
    const isBareClosingParen = !trimmedToken.startsWith("(") && trimmedToken.endsWith(")");
    if (isBareClosingParen && hasUnclosedOpenParenOnSameLine(text, matchStart)) {
      continue;
    }

    const prevLineBreak = text.lastIndexOf("\n", Math.max(0, matchStart - 1));
    const atLineStart = /^\s*$/.test(text.slice(prevLineBreak + 1, matchStart));
    valid.push({ slot, matchStart, contentStart, atLineStart });
  }
  return valid;
}

function pickCanonicalQuadruple(
  markers: readonly IndexedOptionMarker[]
): readonly [IndexedOptionMarker, IndexedOptionMarker, IndexedOptionMarker, IndexedOptionMarker] | undefined {
  const quadruples: Array<
    readonly [IndexedOptionMarker, IndexedOptionMarker, IndexedOptionMarker, IndexedOptionMarker]
  > = [];

  for (let i0 = 0; i0 < markers.length; i0++) {
    if (markers[i0].slot !== 0) continue;
    const m0 = markers[i0];
    const m1 = markers.slice(i0 + 1).find((m) => m.slot === 1);
    if (!m1) continue;
    const i1 = markers.indexOf(m1, i0 + 1);
    const m2 = markers.slice(i1 + 1).find((m) => m.slot === 2);
    if (!m2) continue;
    const i2 = markers.indexOf(m2, i1 + 1);
    const m3 = markers.slice(i2 + 1).find((m) => m.slot === 3);
    if (!m3) continue;
    quadruples.push([m0, m1, m2, m3]);
  }

  if (quadruples.length === 0) return undefined;
  const lineStartQuad = quadruples.filter((q) => q.every((m) => m.atLineStart));
  const pool = lineStartQuad.length > 0 ? lineStartQuad : quadruples;
  return pool[pool.length - 1];
}

export function parseChoicesTupleFromBlock(
  rawBlock: string,
  rawKind = ""
): readonly [string, string, string, string] | undefined {
  if (!rawBlock) return undefined;
  const cleanChoice = (c: string) =>
    c
      .trim()
      .replace(
        /^(?:(?:أ|ا|ب|جـ?|د|[ABCD])[)\].:-]\s*|[1-4](?:[)\]:-]|\.(?!\d))\s*|\((?:أ|ا|ب|جـ?|د|[ABCD1-4])\)\s*)/i,
        ""
      )
      .replace(/\|\s*معرف\s*السؤال.*$/i, "")
      .replace(/^\s*\|\s*|\s*\|\s*$/g, "")
      .replace(/\s*---+\s*$/g, "")
      .replace(/[،,.;]+$/g, "")
      .trim();

  const explicitChoicesLine = rawBlock.match(/(?:^|\n)\s*(?:البدائل|الاختيارات|\[?OPTIONS\]?|\[?CHOICES\]?)\s*:\s*([^\n]+)/i)?.[1];
  if (explicitChoicesLine) {
    const rawPipes = explicitChoicesLine.split("|").map(cleanChoice);
    if (rawPipes.length >= 4) return [rawPipes[0], rawPipes[1], rawPipes[2], rawPipes[3]];
  }

  if (/(?:مقالي|برهان|أكمل|قصيرة|essay|proof|comp|short)/i.test(rawKind)) {
    return undefined;
  }

  const preAnswerText = (
    rawBlock.split(/\n\s*(?:الإجابة[_\s]*الصحيحة|الإجابة[_\s]*النهائية|الناتج[_\s]*النهائي|خطوات[_\s]*الحل|البرهان|الحل|الشرح)\s*:/i)[0] || rawBlock
  ).replace(/^\s*\|.*$/gm, "");

  const validMarkers = collectValidOrderedMarkers(preAnswerText);
  const quad = pickCanonicalQuadruple(validMarkers);
  if (!quad) return undefined;

  const isExplicitMcq = /(?:اختر|mcq|multiple|اختيار)/i.test(rawKind) || /\[اختر\]|اختر\s+الإجابة/i.test(rawBlock);
  const hasCorrectAnswerLine = /(?:^|\n)\s*(?:الإجابة[_\s]*الصحيحة|إجابة[_\s]*الصحيحة)\s*:/i.test(rawBlock);
  if (!isExplicitMcq) {
    const stemBeforeA = preAnswerText.slice(0, quad[0].matchStart);
    if (
      /(?:اذكر|احسب|أوجد|اوجد|بيّن|بين|حدد|قارن|برهن|أثبت|اثبت|اشرح|اختبر)[\s\S]{0,90}(?:لكل\s+(?:مضلع\s+|شكل\s+)?من|كلاً\s+من|كل\s+من|الآتية\s*:|مما\s+يأتي\s*:)/i.test(
        stemBeforeA
      ) ||
      /^(?:\s*[-•*]?\s*)(?:اذكر|احسب|أوجد|اوجد|بيّن|بين|قارن|اشرح|برهن|اختبر)\b/i.test(stemBeforeA) ||
      (!hasCorrectAnswerLine &&
        (/(?:المطلوب\s*(?:من\s+خلال[^:]*)?:|في\s+المقدار\s+الجبري)/i.test(stemBeforeA) ||
          /^(?:\s*[-•*]?\s*)(?:اكتب|حل)\s+كلاً\s+من/i.test(stemBeforeA)))
    ) {
      return undefined;
    }
  }

  const stopTailMatch = preAnswerText
    .slice(quad[3].contentStart)
    .match(/\n\s*(?:الإجابة|الحل|خطوات|الناتج|\|\s*معرف)/i);
  const hardEnd =
    stopTailMatch?.index !== undefined
      ? quad[3].contentStart + stopTailMatch.index
      : preAnswerText.length;

  const slots = [0, 1, 2, 3].map((i) => {
    const start = quad[i].contentStart;
    const end = i < 3 ? quad[i + 1].matchStart : hardEnd;
    return cleanChoice(preAnswerText.slice(start, Math.max(start, end)));
  });
  return [slots[0], slots[1], slots[2], slots[3]];
}

export function stripInlineChoicesFromPromptText(promptText: string): string {
  if (!promptText) return "";
  const lines = promptText.split("\n");
  const nonTableLines: string[] = [];
  for (const line of lines) {
    if (/^\s*\|.*\|\s*$/.test(line)) {
      nonTableLines.push(line);
      continue;
    }
    const lineMarkers = collectValidOrderedMarkers(line);
    const firstA = lineMarkers.find((m) => m.slot === 0);
    const firstB = firstA ? lineMarkers.find((m) => m.slot === 1 && m.matchStart > firstA.contentStart) : undefined;
    if (firstA && firstB) {
      if (firstA.matchStart > 2) nonTableLines.push(line.slice(0, firstA.matchStart).trim());
      break;
    }
    nonTableLines.push(line);
  }
  const joined = nonTableLines.join("\n").trim();
  const joinedMarkers = collectValidOrderedMarkers(joined);
  const quad = pickCanonicalQuadruple(joinedMarkers);
  if (quad && quad[0].atLineStart && quad[1].atLineStart) {
    return joined.slice(0, quad[0].matchStart).trim();
  }
  return joined;
}
