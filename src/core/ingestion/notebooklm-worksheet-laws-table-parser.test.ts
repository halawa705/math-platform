import { describe, it, expect } from "vitest";
import {
  parseWorksheetIdeasInventory,
  parseWorksheetLawsTables,
} from "./notebooklm-worksheet-laws-table-parser";

describe("notebooklm-worksheet-laws-table-parser", () => {
  it("parses declared dimensions, idea inventory, label/formula separation, and strips \\color macros", () => {
    const raw = `
=== [WORKSHEET_CORE] ===
اسم_الدرس: المضلعات ومحاور التماثل
الفكرة_العامة: مقارنة شاملة لقوانين المضلعات من الثلاثي إلى العشاري.
حصر_الأفكار:
- الفكرة 1: قوانين المضلعات | عدد_الأسئلة: 4
- الفكرة 2: محاور التماثل | عدد_الأسئلة: 4

=== [LAWS_TABLE: 1] | العنوان: الجدول المقارن للمضلعات | الأبعاد: 8 × 10 ===
| الفكرة | البيان والقانون | الثلاثي | الرباعي | الخماسي | السداسي | السباعي | الثماني | التساعي | العشاري |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **عدد الأضلاع**<br>\\\\(\\color{blue}{n}\\\\) | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| 1 | عدد المثلثات<br>$n - 2$ | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| 1 | مجموع الزوايا الداخلة<br>$(n - 2) \\times 180^\\circ$ | $180^\\circ$ | $360^\\circ$ | $540^\\circ$ | $720^\\circ$ | $900^\\circ$ | $1080^\\circ$ | $1260^\\circ$ | $1440^\\circ$ |
| 1 | عدد الأقطار<br>\\\\(\\color{blue}{\\frac{n(n-3)}{2}}\\\\) | 0 | 2 | 5 | 9 | 14 | 20 | 27 | 35 |
| 1 | الزاوية الداخلة للمنتظم<br>$\\frac{(n-2)\\times 180^\\circ}{n}$ | $60^\\circ$ | $90^\\circ$ | $108^\\circ$ | $120^\\circ$ | $128.57^\\circ$ | $135^\\circ$ | $140^\\circ$ | $144^\\circ$ |
| 1 | مجموع الزوايا الخارجة<br>$360^\\circ$ | $360^\\circ$ | $360^\\circ$ | $360^\\circ$ | $360^\\circ$ | $360^\\circ$ | $360^\\circ$ | $360^\\circ$ | $360^\\circ$ |
| 1 | الزاوية الخارجة للمنتظم<br>$\\frac{360^\\circ}{n}$ | $120^\\circ$ | $90^\\circ$ | $72^\\circ$ | $60^\\circ$ | $51.43^\\circ$ | $45^\\circ$ | $40^\\circ$ | $36^\\circ$ |
| 1 | عدد الأضلاع بدلالة الزاوية<br>$n = \\frac{360^\\circ}{180^\\circ - x^\\circ}$ | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
`;

    const ideaTitles = parseWorksheetIdeasInventory(raw);
    expect(ideaTitles[1]).toBe("قوانين المضلعات");
    expect(ideaTitles[2]).toBe("محاور التماثل");

    const tables = parseWorksheetLawsTables(raw, ideaTitles);
    expect(tables).toHaveLength(1);
    const t = tables[0];
    expect(t.titleAr).toBe("الجدول المقارن للمضلعات");
    expect(t.declaredRows).toBe(8);
    expect(t.declaredCols).toBe(10);
    expect(t.headerCells).toHaveLength(10);
    expect(t.rows).toHaveLength(8);
    expect(t.diagnosticsAr).toEqual([]);

    expect(t.rows[0].ideaNumber).toBe(1);
    expect(t.rows[0].labelAr).toBe("عدد الأضلاع");
    expect(t.rows[0].formulaText).toBe("$n$");
    expect(t.rows[0].valueCells).toHaveLength(8);

    expect(t.rows[3].formulaText).toBe("$\\frac{n(n-3)}{2}$");
    expect(t.rows[3].formulaText).not.toContain("\\color");
  });

  it("pads short rows and records dimension diagnostics without throwing", () => {
    const raw = `
=== [LAWS_TABLE: 1] | العنوان: جدول غير مكتمل | الأبعاد: 2 × 4 ===
| الفكرة | البيان | الثلاثي | الرباعي |
| --- | --- | --- | --- |
| 1 | عدد الأضلاع<br>$n$ | 3 |
`;

    const tables = parseWorksheetLawsTables(raw, {});
    expect(tables).toHaveLength(1);
    expect(tables[0].rows).toHaveLength(1);
    expect(tables[0].rows[0].valueCells).toEqual(["3", ""]);
    expect(tables[0].diagnosticsAr.length).toBeGreaterThanOrEqual(2);
  });
});
