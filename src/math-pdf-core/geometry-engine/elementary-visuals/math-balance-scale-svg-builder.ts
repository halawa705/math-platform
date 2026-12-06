/**
 * @file math-balance-scale-svg-builder.ts
 * @description راسم متجهي حتمي للميزان ذي الكفتين المتزن في مسائل المعادلات الجبرية والابتدائي/الإعدادي
 * (كفتان متزنتان تحويان كتلاً مجهولة x أو س وأثقالاً عددية بالجرام/كجم) كـ Vector SVG نقي شفاف.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 140 سطراً).
 */

import {
  formatNumeralsByModeSSOT,
  toWesternNumeralsSSOT,
  type NumeralDisplayMode,
} from "../../ssot/numeral-and-unit-ssot";

export const MODULE_ID_MATH_BALANCE_SCALE_SVG_BUILDER =
  "math_balance_scale_svg_builder" as const;

export interface BalanceScalePanSpec {
  readonly varCount: number;
  readonly varSymbol: string;
  readonly unitSquareCount?: number;
  readonly constLabel?: string;
}

type PanContent = BalanceScalePanSpec;

function stripLatexInlineDelimiters(raw: string): string {
  return (raw || "")
    .replace(/\\+\(|\\+\)|[`$]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractPanClause(
  normalizedDesc: string,
  targetRe: RegExp,
  otherRe: RegExp
): string {
  const m = targetRe.exec(normalizedDesc);
  if (!m) return "";
  const afterStart = m.index + m[0].length;
  const tail = normalizedDesc.slice(afterStart);
  const otherM = otherRe.exec(tail);
  const bracketEnd = tail.search(/[\]\n]/);
  let cut = tail.length;
  if (otherM && otherM.index < cut) cut = otherM.index;
  if (bracketEnd !== -1 && bracketEnd < cut) cut = bracketEnd;
  return tail.slice(0, cut).trim();
}

function parsePanSpec(clause: string, defaultSym: string): PanContent {
  const norm = toWesternNumeralsSSOT(stripLatexInlineDelimiters(clause));
  if (!norm) return { varCount: 0, varSymbol: defaultSym };

  let varCount = 0;
  let unitSquareCount: number | undefined;
  let constLabel: string | undefined;

  const symMatch = norm.match(
    /(?<![A-Za-z])([xyzXYZ])(?![A-Za-z])|(?<![أ-ي])([سصع])(?![أ-ي])/
  );
  const varSymbol = symMatch?.[1] || symMatch?.[2] || defaultSym;

  if (/مستطيلان|مستطيلين|قطعتان|قطعتين|كفتان|مكعبان|مكعبين|صندوقان|صندوقين|كتلتان|كتلتين/i.test(norm)) {
    varCount = 2;
  } else {
    const varObjMatch = norm.match(
      /(\d+)\s*(?:مستطيل(?:ات|ًا|اً)?|قطع(?:ة)?|مكعب(?:ات)?(?!\s*وحد(?:ة|ات))|صناديق|صندوق|أكياس|كيس|كتل(?:ة)?)/i
    );
    if (varObjMatch?.[1]) {
      varCount = Math.min(6, Math.max(1, Number(varObjMatch[1])));
    } else if (/مستطيل|شريط\s*(?:يمثل)?/i.test(norm)) {
      varCount = 1;
    } else {
      const coeffMatch = norm.match(/(\d+)\s*(?:[xyzXYZ]|[سصع])(?![A-Za-zأ-ي])/);
      if (coeffMatch?.[1]) {
        varCount = Math.min(6, Math.max(1, Number(coeffMatch[1])));
      } else if (symMatch) {
        varCount = 1;
      }
    }
  }

  const unitSqMatch = norm.match(
    /(\d+)\s*(?:مربع(?:ات|ًا|اً)?(?:\s*صغير(?:ة|ًا|اً)?)?|وحد(?:ة|ات)|مكعب(?:ات)?\s*وحد(?:ة)?|كر(?:ة|ات))(?:\s*(?:يمثل|تمثل)\s*كل\s*منها\s*(?:العدد\s*)?(\d+(?:\.\d+)?))?/i
  );
  if (unitSqMatch?.[1]) {
    const cnt = Number(unitSqMatch[1]);
    const unitVal = unitSqMatch[2] ? Number(unitSqMatch[2]) : 1;
    if (unitVal === 1 && cnt >= 1 && cnt <= 15) {
      unitSquareCount = cnt;
    } else if (cnt >= 1) {
      constLabel = String(cnt * unitVal);
    }
  }

  if (!unitSquareCount && !constLabel) {
    const unitWeightMatch = norm.match(
      /(\d+)\s*أثقال\s*من\s*فئة\s*(\d+(?:\.\d+)?)\s*(جرام|جم|كجم)?/i
    );
    if (unitWeightMatch?.[1]) {
      const cnt = Number(unitWeightMatch[1]);
      const val = Number(unitWeightMatch[2] || "1");
      const total = cnt * val;
      const unit = unitWeightMatch[3] === "جرام" ? "جم" : (unitWeightMatch[3] || "");
      constLabel = unit ? `${total} ${unit}` : `${total}`;
    } else {
      const weightMatch = norm.match(
        /(?:ثقل(?:\s*(?:وزنه|قدره))?|وزن[ها]?)\s*(\d+(?:\.\d+)?)\s*(كجم|كيلوجرام|جرام|جم)?/i
      );
      if (weightMatch?.[1]) {
        const unit =
          weightMatch[2] === "كيلوجرام" ? "كجم" : weightMatch[2] === "جرام" ? "جم" : (weightMatch[2] || "");
        constLabel = unit ? `${weightMatch[1]} ${unit}` : weightMatch[1];
      } else {
        const scrubbedVars = norm
          .replace(/(\d+)\s*(?:مستطيل(?:ات|ًا|اً)?|قطع(?:ة)?|مكعب(?:ات)?|صناديق|صندوق|أكياس|كيس|كتل(?:ة)?)/gi, " ")
          .replace(/\d+\s*(?:[xyzXYZ]|[سصع])(?![A-Za-zأ-ي])/g, " ");
        const plainNumMatch = scrubbedVars.match(/(?:العدد|\+|\b)\s*(\d+(?:\.\d+)?)\b/);
        if (plainNumMatch?.[1]) {
          constLabel = plainNumMatch[1];
        }
      }
    }
  }

  return { varCount, varSymbol, unitSquareCount, constLabel };
}

function hasPanContent(pan: PanContent): boolean {
  return pan.varCount > 0 || Boolean(pan.constLabel) || (pan.unitSquareCount ?? 0) > 0;
}

function renderUnitSquaresGrid(
  count: number,
  startX: number,
  panY: number,
  fmt: (s: string) => string
): { readonly markup: string; readonly width: number } {
  const cols = count <= 4 ? count : count <= 9 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  const sq = 11.5;
  const gap = 2;
  const gridW = cols * sq + (cols - 1) * gap;
  let markup = "";
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const rowFromBottom = Math.floor(i / cols);
    const rx = startX + col * (sq + gap);
    const ry = panY - (rowFromBottom + 1) * sq - rowFromBottom * gap;
    markup += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${sq}" height="${sq}" rx="2" fill="#FEF2F2" stroke="#C81E1E" stroke-width="1.2" /><text x="${(rx + sq / 2).toFixed(1)}" y="${(ry + 8.7).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="900" font-family="system-ui, sans-serif" fill="#C81E1E">${fmt("1")}</text>`;
  }
  void rows;
  return { markup, width: gridW };
}

function renderPanItemsSvg(pan: PanContent, cx: number, panY: number, fmt: (s: string) => string): string {
  const varW = 21;
  const varGap = 3;
  const sqCount = pan.unitSquareCount ?? 0;
  const sqCols = sqCount <= 0 ? 0 : sqCount <= 4 ? sqCount : sqCount <= 9 ? 3 : 4;
  const sqGridW = sqCount > 0 ? sqCols * 11.5 + (sqCols - 1) * 2 : 0;
  const constW = pan.constLabel ? Math.max(26, Math.min(50, pan.constLabel.length * 6.8 + 10)) : 0;

  const segmentsWidths: number[] = [];
  for (let i = 0; i < pan.varCount; i++) segmentsWidths.push(varW);
  if (sqCount > 0) segmentsWidths.push(sqGridW);
  if (pan.constLabel) segmentsWidths.push(constW);
  if (segmentsWidths.length === 0) return "";

  const groupGap = 5;
  const totalW =
    segmentsWidths.reduce((a, b) => a + b, 0) +
    Math.max(0, pan.varCount - 1) * varGap +
    ((pan.varCount > 0 && (sqCount > 0 || pan.constLabel)) ? groupGap : 0) +
    (sqCount > 0 && pan.constLabel ? groupGap : 0);

  let curX = cx - totalW / 2;
  let markup = "";
  const h = 21;
  const y = panY - h;

  for (let i = 0; i < pan.varCount; i++) {
    markup += `<rect x="${curX.toFixed(1)}" y="${y}" width="${varW}" height="${h}" rx="3.5" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.5" /><text x="${(curX + varW / 2).toFixed(1)}" y="${y + 14.5}" text-anchor="middle" font-size="10.5" font-weight="900" font-family="system-ui, sans-serif" fill="#0369A1">${fmt(pan.varSymbol)}</text>`;
    curX += varW + (i < pan.varCount - 1 ? varGap : 0);
  }
  if (pan.varCount > 0 && (sqCount > 0 || pan.constLabel)) curX += groupGap;

  if (sqCount > 0) {
    const grid = renderUnitSquaresGrid(sqCount, curX, panY, fmt);
    markup += grid.markup;
    curX += grid.width + (pan.constLabel ? groupGap : 0);
  }

  if (pan.constLabel) {
    markup += `<rect x="${curX.toFixed(1)}" y="${y}" width="${constW}" height="${h}" rx="3.5" fill="#FEF2F2" stroke="#C81E1E" stroke-width="1.5" /><text x="${(curX + constW / 2).toFixed(1)}" y="${y + 14.5}" text-anchor="middle" font-size="10.5" font-weight="900" font-family="system-ui, sans-serif" fill="#C81E1E">${fmt(pan.constLabel)}</text>`;
  }

  return markup;
}

export function renderMathBalanceScaleSvg(
  leftPan: BalanceScalePanSpec,
  rightPan: BalanceScalePanSpec,
  numeralMode: NumeralDisplayMode = "western"
): string {
  const fmt = (s: string) => formatNumeralsByModeSSOT(s, numeralMode);
  const leftCx = 66;
  const rightCx = 214;
  const panY = 82;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 128" width="100%" height="100%" style="display:block;margin:auto;background:transparent;">
    <line x1="104" y1="118" x2="176" y2="118" stroke="#0F172A" stroke-width="3" stroke-linecap="round" />
    <line x1="140" y1="24" x2="140" y2="118" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round" />
    <polygon points="140,19 133,31 147,31" fill="#0F172A" />
    <line x1="${leftCx}" y1="28" x2="${rightCx}" y2="28" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round" />
    <line x1="${leftCx}" y1="28" x2="${leftCx - 34}" y2="${panY}" stroke="#475569" stroke-width="1.2" />
    <line x1="${leftCx}" y1="28" x2="${leftCx + 34}" y2="${panY}" stroke="#475569" stroke-width="1.2" />
    <line x1="${rightCx}" y1="28" x2="${rightCx - 34}" y2="${panY}" stroke="#475569" stroke-width="1.2" />
    <line x1="${rightCx}" y1="28" x2="${rightCx + 34}" y2="${panY}" stroke="#475569" stroke-width="1.2" />
    <path d="M ${leftCx - 46} ${panY} Q ${leftCx} ${panY + 13} ${leftCx + 46} ${panY} Z" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.6" />
    <path d="M ${rightCx - 46} ${panY} Q ${rightCx} ${panY + 13} ${rightCx + 46} ${panY} Z" fill="#E2E8F0" stroke="#0F172A" stroke-width="1.6" />
    ${renderPanItemsSvg(leftPan, leftCx, panY, fmt)}
    ${renderPanItemsSvg(rightPan, rightCx, panY, fmt)}
  </svg>`;
}

/** يبني SVG لميزان ذي كفتين متزن إذا كان الوصف يصف مسألة ميزان معادلات. */
export function tryBuildMathBalanceScaleSvg(
  description: string,
  numeralMode: NumeralDisplayMode = "western"
): string | null {
  if (!description || !/ميزان\s*(?:ذو\s*)?كفتين|كفتي\s*الميزان|الاتزان\s*بالميزان/i.test(description)) {
    return null;
  }

  const normalized = toWesternNumeralsSSOT(stripLatexInlineDelimiters(description));
  const symHint = normalized.match(
    /(?<![A-Za-z])([xyzXYZ])(?![A-Za-z])|(?<![أ-ي])([سصع])(?![أ-ي])/
  );
  const defaultSym = symHint?.[1] || symHint?.[2] || "x";

  const rightMarker = /(?:ال)?كفة\s*(?:ال)?يمنى|(?:ال)?طرف\s*(?:ال)?أيمن/i;
  const leftMarker = /(?:ال)?كفة\s*(?:ال)?يسرى|(?:ال)?طرف\s*(?:ال)?أيسر/i;
  const rightClause = extractPanClause(normalized, rightMarker, leftMarker);
  const leftClause = extractPanClause(normalized, leftMarker, rightMarker);

  const rightPan = parsePanSpec(rightClause, defaultSym);
  const leftPan = parsePanSpec(leftClause, defaultSym);
  if (!hasPanContent(leftPan) && !hasPanContent(rightPan)) {
    return null;
  }

  return renderMathBalanceScaleSvg(leftPan, rightPan, numeralMode);
}
