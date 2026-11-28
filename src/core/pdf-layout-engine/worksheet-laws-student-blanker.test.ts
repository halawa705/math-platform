import { describe, it, expect } from "vitest";
import { maskLawsTableValueCellsForPractice } from "./worksheet-laws-student-blanker";
import type { WorksheetLawsTableIR } from "../ir/worksheet-laws-table-ir";

describe("worksheet-laws-student-blanker", () => {
  const sampleTable: WorksheetLawsTableIR = {
    titleAr: "المضلعات",
    headerCells: ["الفكرة", "البيان", "الثلاثي", "الرباعي", "الخماسي"],
    rows: [
      { ideaNumber: 1, labelAr: "عدد الأضلاع", formulaText: "$n$", valueCells: ["3", "4", "5"] },
      { ideaNumber: 1, labelAr: "المثلثات", formulaText: "$n-2$", valueCells: ["1", "2", "3"] },
    ],
    ideaTitlesByNumber: { 1: "المضلعات" },
    diagnosticsAr: [],
  };

  it("returns original table untouched when disabled", () => {
    const res = maskLawsTableValueCellsForPractice(sampleTable, false);
    expect(res).toBe(sampleTable);
  });

  it("masks alternating value cells while keeping labels, formulas, and some reference cells intact", () => {
    const res = maskLawsTableValueCellsForPractice(sampleTable, true);
    expect(res.rows[0].labelAr).toBe("عدد الأضلاع");
    expect(res.rows[0].formulaText).toBe("$n$");
    expect(res.rows[0].valueCells).toEqual(["3", "............", "5"]);
    expect(res.rows[1].valueCells).toEqual(["............", "2", "............"]);
  });
});
