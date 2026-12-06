/**
 * @file statistics-inline-frequency-table-normalizer.ts
 * @description محول ذري يحول التوزيعات التكرارية النصية (سطرين x/f أو س/ك أو فئات وتكرارات أو قوائم نقطية رأسية)
 * إلى جداول Markdown منظمة موحدة عبر كامل المنصة (PDF والاختبارات والواجبات) بدون المساس بالنصوص العادية.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

export const MODULE_ID_STATISTICS_INLINE_FREQUENCY_TABLE_NORMALIZER =
  "statistics_inline_frequency_table_normalizer" as const;

const VAR_ROW_LABEL_RE =
  /^(?:[-•*]\s*)?(?:\*\*)?(?:(?:ال)?(?:قيمة|قيم|فئة|فئات|مجموعة|مجموعات|درجة|درجات|ساعات|عمر|أعمار|أجر|أجور|طول|أطوال|وزن|أوزان|كتل[ةه]?|متغير(?:\s+الدرجات)?|الحدود\s+العليا(?:\s+للمجموعات)?|المفردة|المسافة|الزمن|السرعة|النقاط|الأهداف|عدد\s+[\u0621-\u064A]{2,})|[xXsSس])(?:\s*[\(（][^\)）]{1,12}[\)）])?(?:\*\*)?$/;

const FREQ_ROW_LABEL_RE =
  /^(?:[-•*]\s*)?(?:\*\*)?(?:(?:ال)?(?:تكرار(?:ات)?(?:\s+المتجمع(?:\s+(?:الصاعد|النازل|الهابط))?)?|عدد\s+[\u0621-\u064A]{2,})|[fFkKك])(?:\s*[\(（][^\)）]{1,12}[\)）])?(?:\*\*)?$/;

const BULLET_PAIR_LINE_RE =
  /^\s*[-•*]\s*(.+?)\s*[,،؛;]\s*((?:ال)?(?:تكرار|عدد\s+(?:الطلاب|التلاميذ|الأسر|العمال|الأيام|الأفراد))[^:：=]*[:：=]?\s*[\s\S]+)$/;

const STAT_CELL_RE =
  /^(?:\$[^$]+\$|\\\([^)]+\\\)|-?\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d*)?|[a-zA-Z]|[\u0621-\u064A]|[0-9٠-٩]*\s*[a-zA-Zكمن](?:\s*[+-]\s*[0-9٠-٩]+)?)$/;

const MCQ_CHOICE_LINE_RE = /^\s*(?:\([أابجدABCD]\)|[أابجدABCD]\s*\))/;

function stripMathAndMdWrappers(s: string): string {
  return s
    .replace(/^\s*[-•*]\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, "")
    .replace(/\\text\s*\{([^}]*)\}/g, "$1")
    .trim();
}

function splitRowCellsSafely(rawList: string): string[] {
  const cleaned = rawList.replace(/\.\s*$/, "").trim();
  const cells: string[] = [];
  let current = "";
  let inMath = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "\\" && (cleaned[i + 1] === "(" || cleaned[i + 1] === ")")) {
      inMath = cleaned[i + 1] === "(";
      current += ch + cleaned[i + 1];
      i++;
      continue;
    }
    if (ch === "$") {
      inMath = !inMath;
      current += ch;
      continue;
    }
    const isThousandsComma =
      ch === "," && /\d/.test(cleaned[i - 1] ?? "") && /^\d{3}(?!\d)/.test(cleaned.slice(i + 1));
    if ((ch === "،" || (ch === "," && !isThousandsComma)) && !inMath) {
      if (current.trim()) cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) cells.push(current.trim());

  // دعم قوائم داخل كتلة رياضية واحدة مثل `$2, 4, 6, 8$`
  if (cells.length === 1 && /^\$[^$]+\$$/.test(cells[0])) {
    const inner = cells[0].slice(1, -1);
    const parts = inner.split(/\s*,\s*/).filter(Boolean);
    if (parts.length >= 2 && parts.length <= 12 && parts.every((p) => STAT_CELL_RE.test(p.trim()))) {
      return parts.map((p) => `$${p.trim()}$`);
    }
  }
  return cells;
}

function parseLabeledListLine(line: string): { label: string; cells: string[] } | null {
  if (!line || line.includes("|") || MCQ_CHOICE_LINE_RE.test(line)) return null;
  const trimmed = line.trim();
  const m = trimmed.match(/^([^:：]+?)\s*[:：]\s*(.+)$/);
  if (!m) return null;
  const rawLabel = m[1].trim();
  const rawList = m[2].trim();
  if (rawLabel.length > 48 || rawList.length > 140) return null;

  const cells = splitRowCellsSafely(rawList);
  if (cells.length < 2 || cells.length > 12) return null;
  if (!cells.every((c) => STAT_CELL_RE.test(stripMathAndMdWrappers(c)))) return null;

  return { label: rawLabel.replace(/^\s*[-•*]\s*/, "").replace(/\*\*/g, "").trim(), cells };
}

function parseBulletedPairLine(line: string): {
  xLabel: string;
  xVal: string;
  fLabel: string;
  fVal: string;
} | null {
  if (!line || line.includes("|") || MCQ_CHOICE_LINE_RE.test(line)) return null;
  const m = line.match(BULLET_PAIR_LINE_RE);
  if (!m) return null;

  const parseSide = (side: string): { label: string; val: string } | null => {
    const colonM = side.match(/^([^:：]+?)\s*[:：]\s*(.+)$/);
    if (colonM) {
      return { label: colonM[1].trim(), val: colonM[2].trim().replace(/[،,.]+$/, "") };
    }
    const wrappedEqM = side.match(/^(.+?)\s*\$([^$=]+?)\s*=\s*([^$]+?)\$\s*$/);
    if (wrappedEqM) {
      return {
        label: `${wrappedEqM[1].trim()} ($${wrappedEqM[2].trim()}$)`,
        val: `$${wrappedEqM[3].trim()}$`,
      };
    }
    const eqM = side.match(/^(.+?)\s*=\s*(.+)$/);
    if (eqM) {
      const lhs = eqM[1].trim();
      const rhs = eqM[2].trim().replace(/[،,.]+$/, "");
      const symM = lhs.match(/^(.*?)\s+([a-zA-Zكمن]|\$[a-zA-Z]\$|\\\([a-zA-Z]\\\))$/);
      if (symM) {
        return { label: `${symM[1].trim()} (${symM[2].trim()})`, val: rhs };
      }
      return { label: lhs, val: rhs };
    }
    return null;
  };

  const xSide = parseSide(m[1]);
  const fSide = parseSide(m[2]);
  if (!xSide || !fSide) return null;

  const xClean = stripMathAndMdWrappers(xSide.val);
  const fClean = stripMathAndMdWrappers(fSide.val);
  if (!STAT_CELL_RE.test(xClean) || !STAT_CELL_RE.test(fClean)) return null;

  return {
    xLabel: xSide.label.replace(/\*\*/g, "").trim(),
    xVal: xSide.val,
    fLabel: fSide.label.replace(/\*\*/g, "").trim(),
    fVal: fSide.val,
  };
}

function buildMarkdownPipeTable(rows: readonly (readonly string[])[]): string {
  if (rows.length === 0) return "";
  const colCount = rows[0].length;
  const sep = `| ${Array(colCount).fill("---").join(" | ")} |`;
  const lines = rows.map((r) => `| ${r.join(" | ")} |`);
  return [lines[0], sep, ...lines.slice(1)].join("\n");
}

/** يحول قوائم التوزيع التكراري النصية (السطرين أو القوائم النقطية) إلى جداول Markdown منظمة. */
export function normalizeInlineFrequencyTablesToMarkdown(rawText: string): string {
  if (!rawText) return rawText;
  const lines = rawText.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    // النمط ب: قائمة نقطية رأسية من 3 أسطر متتالية فأكثر (الأجر x = 50، التكرار f = 7)
    const firstPair = parseBulletedPairLine(lines[i]);
    if (firstPair) {
      const pairs = [firstPair];
      let j = i + 1;
      while (j < lines.length) {
        const nextPair = parseBulletedPairLine(lines[j]);
        if (!nextPair) break;
        pairs.push(nextPair);
        j++;
      }
      if (pairs.length >= 3) {
        out.push(
          buildMarkdownPipeTable([
            [pairs[0].xLabel, ...pairs.map((p) => p.xVal)],
            [pairs[0].fLabel, ...pairs.map((p) => p.fVal)],
          ])
        );
        i = j;
        continue;
      }
    }

    // النمط أ: سطران أو ثلاثة متتالية (x/f أو الفئات/التكرار)
    const r1 = parseLabeledListLine(lines[i]);
    const r2 = i + 1 < lines.length ? parseLabeledListLine(lines[i + 1]) : null;
    if (
      r1 &&
      r2 &&
      r1.cells.length === r2.cells.length &&
      VAR_ROW_LABEL_RE.test(stripMathAndMdWrappers(r1.label)) &&
      FREQ_ROW_LABEL_RE.test(stripMathAndMdWrappers(r2.label))
    ) {
      const tableRows: string[][] = [
        [r1.label, ...r1.cells],
        [r2.label, ...r2.cells],
      ];
      let consumed = 2;
      const r3 = i + 2 < lines.length ? parseLabeledListLine(lines[i + 2]) : null;
      if (r3 && r3.cells.length === r1.cells.length) {
        tableRows.push([r3.label, ...r3.cells]);
        consumed = 3;
      }
      out.push(buildMarkdownPipeTable(tableRows));
      i += consumed;
      continue;
    }

    out.push(lines[i]);
    i++;
  }

  return out.join("\n");
}

/** يحدد ما إذا كان النص يحتوي على جدول تكراري مدمج عريض يستوجب العرض الكامل في القالب المدرسي الحديث. */
export function hasWideInlineFrequencyTable(rawText: string): boolean {
  if (!rawText) return false;
  const normalized = normalizeInlineFrequencyTablesToMarkdown(rawText);
  if (normalized === rawText) return false;
  const firstTableLine = normalized.split("\n").find((l) => l.trim().startsWith("|"));
  if (!firstTableLine) return false;
  const pipeCount = (firstTableLine.match(/\|/g) ?? []).length;
  // >= 5 أعمدة إجمالاً (عمود عنوان + 4 بيانات على الأقل)
  return pipeCount >= 6;
}
