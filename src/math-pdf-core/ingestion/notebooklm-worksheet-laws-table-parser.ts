/**
 * @file notebooklm-worksheet-laws-table-parser.ts
 * @description محلل حتمي لحصر أفكار ورقة العمل وجداول القوانين الموحدة (LAWS_TABLE أو جداول Markdown)،
 * مع التحقق من الأبعاد المعلنة، تطبيع صيغ LaTeX، وتجريد وسوم `\color`.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 260 سطراً).
 */

import type {
  WorksheetLawsTableIR,
  WorksheetLawsTableRowIR,
} from "../ir/worksheet-laws-table-ir";

export const MODULE_ID_NOTEBOOKLM_WORKSHEET_LAWS_TABLE_PARSER =
  "notebooklm_worksheet_laws_table_parser" as const;

const ARABIC_TO_WESTERN_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

export function normalizeArabicDigitsToWestern(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => ARABIC_TO_WESTERN_DIGITS[d] ?? d);
}

function stripLatexColorMacros(input: string): string {
  let text = input;
  const marker = "\\color{";
  let safety = 0;
  while (text.includes(marker) && safety < 25) {
    safety++;
    const idx = text.indexOf(marker);
    const colorEnd = text.indexOf("}", idx + marker.length);
    if (colorEnd === -1) break;
    const afterColor = colorEnd + 1;
    if (text[afterColor] === "{") {
      let depth = 0;
      let endIdx = -1;
      for (let i = afterColor; i < text.length; i++) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}") {
          depth--;
          if (depth === 0) {
            endIdx = i;
            break;
          }
        }
      }
      if (endIdx !== -1) {
        const inner = text.slice(afterColor + 1, endIdx);
        text = text.slice(0, idx) + inner + text.slice(endIdx + 1);
        continue;
      }
    }
    text = text.slice(0, idx) + text.slice(colorEnd + 1);
  }
  return text;
}

export function normalizeWorksheetTableCellText(cell: string): string {
  let s = cell ?? "";
  s = s.replace(/\\\\\(/g, "$").replace(/\\\\\)/g, "$");
  s = s.replace(/\\\(/g, "$").replace(/\\\)/g, "$");
  s = s.replace(/\\\\\[/g, "$").replace(/\\\\\]/g, "$");
  s = s.replace(/\\\[/g, "$").replace(/\\\]/g, "$");
  s = stripLatexColorMacros(s);
  s = s.replace(/\*\*/g, "");
  return s.trim();
}

export function parseWorksheetIdeasInventory(rawText: string): Readonly<Record<number, string>> {
  const result: Record<number, string> = {};
  const coreMatch = rawText.match(
    /===\s*\[(?:WORKSHEET_CORE|كبسولة_الدرس|لب_الدرس)\]\s*===([\s\S]*?)(?====\s*\[|$)/i
  );
  const scope = coreMatch?.[1] ?? rawText;
  const invMatch = scope.match(/حصر_الأفكار\s*:?\s*([\s\S]*?)(?====|$)/i);
  if (!invMatch) return result;

  for (const rawLine of invMatch[1].split("\n")) {
    const line = rawLine.trim();
    const m = line.match(/^[-•*]?\s*الفكرة\s*\(?([0-9٠-٩]+)\)?\s*[:\-–]\s*([^|\n]+)/i);
    if (m) {
      const ideaNum = parseInt(normalizeArabicDigitsToWestern(m[1]), 10);
      const title = m[2].trim();
      if (Number.isFinite(ideaNum) && title) {
        result[ideaNum] = title;
      }
    }
  }
  return result;
}

function isSeparatorPipeRow(line: string): boolean {
  const t = line.trim();
  return /^\|[\s\-:|]+\|?$/.test(t) && t.includes("-");
}

function isDataPipeRow(line: string): boolean {
  const t = line.trim();
  if (!t.startsWith("|") || isSeparatorPipeRow(t)) return false;
  return (t.match(/\|/g)?.length ?? 0) >= 2;
}

function splitRawPipeCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  let mathEnd: string | null = null;

  for (let i = 0; i < trimmed.length; i++) {
    if (mathEnd === null) {
      if (trimmed.startsWith("\\\\(", i)) {
        mathEnd = "\\\\)";
        current += "\\\\(";
        i += 2;
        continue;
      }
      if (trimmed.startsWith("\\(", i)) {
        mathEnd = "\\)";
        current += "\\(";
        i += 1;
        continue;
      }
      if (trimmed.startsWith("\\\\[", i)) {
        mathEnd = "\\\\]";
        current += "\\\\[";
        i += 2;
        continue;
      }
      if (trimmed.startsWith("\\[", i)) {
        mathEnd = "\\]";
        current += "\\[";
        i += 1;
        continue;
      }
      if (trimmed.startsWith("$$", i)) {
        mathEnd = "$$";
        current += "$$";
        i += 1;
        continue;
      }
      if (trimmed[i] === "$" && trimmed[i - 1] !== "\\") {
        mathEnd = "$";
        current += "$";
        continue;
      }
      if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
        current += "\\|";
        i += 1;
        continue;
      }
      if (trimmed[i] === "|") {
        cells.push(current.trim());
        current = "";
        continue;
      }
    } else {
      if (mathEnd === "$") {
        if (trimmed[i] === "$" && trimmed[i - 1] !== "\\") {
          mathEnd = null;
        }
      } else if (trimmed.startsWith(mathEnd, i)) {
        current += mathEnd;
        i += mathEnd.length - 1;
        mathEnd = null;
        continue;
      }
    }
    current += trimmed[i];
  }

  cells.push(current.trim());
  return cells;
}

function parseIdeaNumberCell(cell: string): number | null {
  const cleaned = normalizeArabicDigitsToWestern(normalizeWorksheetTableCellText(cell));
  const m = cleaned.match(/^(?:الفكرة\s*)?\(?(\d+)\)?$/);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  return Number.isFinite(num) ? num : null;
}

export function parseWorksheetLawsTableMarkdownBlock(params: {
  readonly rawTableBlock: string;
  readonly titleAr?: string;
  readonly declaredRows?: number;
  readonly declaredCols?: number;
  readonly ideaTitlesByNumber?: Readonly<Record<number, string>>;
  readonly fallbackIdeaNumber?: number | null;
}): WorksheetLawsTableIR | null {
  const pipeLines = params.rawTableBlock
    .split("\n")
    .map((l) => l.trim())
    .filter(isDataPipeRow);

  if (pipeLines.length < 2) return null;

  const rawRows = pipeLines.map(splitRawPipeCells);
  const rawHeader = rawRows[0].map((c) =>
    normalizeWorksheetTableCellText(c).replace(/<br\s*\/?>/gi, " ").trim()
  );
  const rawDataRows = rawRows.slice(1);
  const diagnosticsAr: string[] = [];

  const targetCols = Math.max(params.declaredCols ?? 0, rawHeader.length);
  const headerCells =
    rawHeader.length < targetCols
      ? [...rawHeader, ...Array<string>(targetCols - rawHeader.length).fill("")]
      : rawHeader.slice(0, targetCols);

  if (params.declaredCols !== undefined && rawHeader.length !== params.declaredCols) {
    diagnosticsAr.push(`صف العناوين: ${rawHeader.length} أعمدة بدل ${params.declaredCols}`);
  }

  const firstHeaderLooksLikeIdea = /فكرة/i.test(headerCells[0] ?? "");
  const firstDataHasIdeaNum = rawDataRows.some((r) => parseIdeaNumberCell(r[0] ?? "") !== null);
  const hasIdeaCol = firstHeaderLooksLikeIdea && firstDataHasIdeaNum;

  const rows: WorksheetLawsTableRowIR[] = [];
  let lastIdeaNumber: number | null = params.fallbackIdeaNumber ?? null;

  rawDataRows.forEach((rawRow, idx) => {
    if (rawRow.length !== targetCols) {
      diagnosticsAr.push(`الصف ${idx + 1}: ${rawRow.length} أعمدة بدل ${targetCols}`);
    }
    const fitted =
      rawRow.length < targetCols
        ? [...rawRow, ...Array<string>(targetCols - rawRow.length).fill("")]
        : rawRow.slice(0, targetCols);

    let ideaNumber: number | null = params.fallbackIdeaNumber ?? null;
    let labelSourceRaw = fitted[0] ?? "";
    let rawValueSlice = fitted.slice(1);

    if (hasIdeaCol) {
      const parsedIdea = parseIdeaNumberCell(fitted[0] ?? "");
      if (parsedIdea !== null) {
        ideaNumber = parsedIdea;
        lastIdeaNumber = parsedIdea;
      } else {
        ideaNumber = lastIdeaNumber;
      }
      labelSourceRaw = fitted[1] ?? "";
      rawValueSlice = fitted.slice(2);
    }

    const brParts = labelSourceRaw
      .split(/<br\s*\/?>/i)
      .map(normalizeWorksheetTableCellText)
      .filter(Boolean);
    const labelAr = brParts[0] ?? "";
    const formulaText = brParts.length > 1 ? brParts.slice(1).join(" ") : undefined;
    const valueCells = rawValueSlice.map((cell) =>
      normalizeWorksheetTableCellText(cell.replace(/<br\s*\/?>/gi, "\n"))
    );

    rows.push({ ideaNumber, labelAr, formulaText, valueCells });
  });

  if (params.declaredRows !== undefined && rows.length !== params.declaredRows) {
    diagnosticsAr.push(`عدد صفوف البيانات ${rows.length} بدل المعلن ${params.declaredRows}`);
  }

  return {
    titleAr: params.titleAr?.trim() || undefined,
    headerCells,
    rows,
    declaredRows: params.declaredRows,
    declaredCols: params.declaredCols,
    ideaTitlesByNumber: params.ideaTitlesByNumber ?? {},
    diagnosticsAr,
  };
}

export function parseWorksheetLawsTables(
  rawText: string,
  ideaTitlesByNumber: Readonly<Record<number, string>> = {}
): WorksheetLawsTableIR[] {
  const tables: WorksheetLawsTableIR[] = [];
  const splits = rawText.split(/===\s*\[LAWS_TABLE\s*:\s*([0-9٠-٩]+)\]([^=\n]*)===/i);

  for (let i = 1; i < splits.length; i += 3) {
    const attrs = splits[i + 1] ?? "";
    const chunk = splits[i + 2] ?? "";
    const nextBoundary = chunk.search(/===\s*\[/);
    const body = nextBoundary !== -1 ? chunk.slice(0, nextBoundary) : chunk;

    const titleAr = attrs.match(/العنوان\s*:\s*([^|\n]+)/i)?.[1]?.trim();
    const dimMatch = normalizeArabicDigitsToWestern(attrs).match(
      /الأبعاد\s*:\s*(\d+)\s*[×xX*]\s*(\d+)/i
    );
    const declaredRows = dimMatch ? parseInt(dimMatch[1], 10) : undefined;
    const declaredCols = dimMatch ? parseInt(dimMatch[2], 10) : undefined;

    const parsed = parseWorksheetLawsTableMarkdownBlock({
      rawTableBlock: body,
      titleAr,
      declaredRows,
      declaredCols,
      ideaTitlesByNumber,
    });
    if (parsed) tables.push(parsed);
  }

  if (tables.length === 0) {
    const coreMatch = rawText.match(
      /===\s*\[(?:WORKSHEET_CORE|كبسولة_الدرس|لب_الدرس)\]\s*===([\s\S]*?)(?====\s*\[(?:QUESTION|سؤال)|$)/i
    );
    if (coreMatch && coreMatch[1].includes("|")) {
      const fallbackTable = parseWorksheetLawsTableMarkdownBlock({
        rawTableBlock: coreMatch[1],
        ideaTitlesByNumber,
      });
      if (fallbackTable) tables.push(fallbackTable);
    }
  }

  return tables;
}
