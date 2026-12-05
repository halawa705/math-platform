import { describe, it, expect } from "vitest";
import { parseNotebookLMWorksheetResponse } from "./notebooklm-worksheet-parser";
import { expandCapsuleIntoFlowReadyAnchors } from "../pdf-layout-engine/worksheet-laws-table-flow-slicer";
import { buildStandardDocumentTitleSSOT } from "../ssot/curriculum-document-title-builder";
import { canonicalizeMathText } from "../math-text/math-text-canonicalizer";

const REAL_POLYGONS_REPLY = `=== [WORKSHEET_CORE] ===
اسم_الدرس: الوحدة 3 (الوحدة الثالثة: الهندسة والقياس) [دروس: المضلعات]
الفكرة_العامة: دراسة شاملة للمضلعات المحدبة والمنتظمة واستنتاج العلاقات الرياضية الحاكمة لزواياها وأقطارها، بالإضافة إلى حصر وتصنيف محاور التماثل للأشكال الهندسية المستوية والتطبيق عليها بأسئلة موضوعية ومقالية برهانية.
حصر_الأفكار:
- الفكرة 1: قوانين وخصائص المضلعات المحدبة والمنتظمة | عدد_الأسئلة: 8
- الفكرة 2: محاور التماثل وتطبيقاتها | عدد_الأسئلة: 7

=== [LAWS_TABLE: 1] | العنوان: جدول المقارنة الشامل لخصائص وقوانين المضلعات من الثلاثي إلى العشاري | الأبعاد: 7 × 9 ===
| البيان والقانون | الثلاثي | الرباعي | الخماسي | السداسي | السباعي | الثماني | التساعي | العشاري |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| عدد الأضلاع<br>\\\\(n\\\\) | \\\\(3\\\\) | \\\\(4\\\\) | \\\\(5\\\\) | \\\\(6\\\\) | \\\\(7\\\\) | \\\\(8\\\\) | \\\\(9\\\\) | \\\\(10\\\\) |
| قياس زاوية المضلع المنتظم الداخلة<br>\\\\(\\frac{(n - 2) \\times 180^\\circ}{n}\\\\) | \\\\(60^\\circ\\\\) | \\\\(90^\\circ\\\\) | \\\\(108^\\circ\\\\) | \\\\(120^\\circ\\\\) | \\\\(\\approx 128.57^\\circ\\\\) | \\\\(135^\\circ\\\\) | \\\\(140^\\circ\\\\) | \\\\(144^\\circ\\\\) |

=== [LAWS_TABLE: 2] | العنوان: دليل عدد محاور التماثل في الأشكال الهندسية والمضلعات المنتظمة | الأبعاد: 2 × 2 ===
| عدد محاور التماثل | الأشكال الهندسية المقابلة |
| --- | --- |
| \\\\(0\\\\) (صفر - لا يوجد) | المثلث المختلف الأضلاع، متوازي الأضلاع |
| عدد لا نهائي (\\\\(\\infty\\\\)) | الدائرة |

=== [QUESTION: 1] | الفكرة: 1 | النوع: MCQ | الدرجة: 1 ===
النص: عدد أقطار المضلع الخماسي المحدب يساوي: | الرسم: لا يوجد
البدائل: (أ) $3$ | (ب) $5$ | (جـ) $8$ | (د) $10$
الإجابة_الصحيحة: (ب)

=== [QUESTION: 11] | الفكرة: 1 | النوع: مقالي | الدرجة: 2 ===
النص: في الشكل المقابل، \\\\(ABCDE\\\\) مضلع خماسي فيه \\\\(\\overline{AB} \\parallel \\overline{ED}\\\\)، و \\\\(m(\\angle A) = 110^\\circ\\\\)، و \\\\(m(\\angle C) = 125^\\circ\\\\)، و \\\\(m(\\angle D) = 100^\\circ\\\\). احسب بالبرهان قياس كل من \\\\(\\angle E\\\\) و \\\\(\\angle B\\\\). | الرسم: [شكل: {"template":"geometry_scene","points":{"A":[0,3.2],"B":[3.04,0.99],"C":[1.88,-2.59],"D":[-1.88,-2.59],"E":[-3.04,0.99]},"polygons":[["A","B","C","D","E"]]}]
البرهان_والخطوات: \\\\(\\because \\overline{AB} \\parallel \\overline{ED}\\\\) | \\\\(\\therefore m(\\angle B) = 135^\\circ\\\\).

=== [QUESTION: 12] | الفكرة: 1 | النوع: مقالي | الدرجة: 2 ===
النص: مضلع منتظم قياس إحدى زواياه الداخلة يعادل خمسة أمثال قياس زاويته الخارجة. أوجد بالخطوات الرياضية عدد أضلاع هذا المضلع، ثم احسب محيطه إذا كان طول ضلعه \\\\(7\\text{ سم}\\\\). | الرسم: لا يوجد
البرهان_والخطوات: \\\\(\\therefore \\text{محيط المضلع} = \\text{طول الضلع} \\times n = 7 \\times 12 = 84\\text{ سم}\\\\).

=== [QUESTION: 13] | الفكرة: 1 | النوع: مقالي | الدرجة: 2 ===
النص: في الشكل المقابل، \\\\(ABCDE\\\\) مضلع خماسي منتظم، رُسم القطر \\\\(\\overline{AC}\\\\). أثبت بالبرهان أن المثلث \\\\(ABC\\\\) متساوي الساقين، ثم احسب قياس كل من \\\\(\\angle BAC\\\\) و \\\\(\\angle ACD\\\\). | الرسم: [شكل: {"template":"geometry_scene","points":{"A":[0,3.2],"B":[3.04,0.99],"C":[1.88,-2.59],"D":[-1.88,-2.59],"E":[-3.04,0.99]},"segments":[{"from":"A","to":"B"},{"from":"B","to":"C"},{"from":"C","to":"D"},{"from":"D","to":"E"},{"from":"E","to":"A"},{"from":"A","to":"C","dashed":true}],"polygons":[["A","B","C","D","E"]]}]
البرهان_والخطوات: قياس كل زاوية داخلة للخماسي المنتظم = \\\\(\\frac{(5 - 2) \\times 180^\\circ}{5} = \\frac{540^\\circ}{5} = 108^\\circ\\\\).

=== [QUESTION: 14] | الفكرة: 2 | النوع: مقالي | الدرجة: 2 ===
النص: قارن بالبرهان الهندسي والخواص بين عدد محاور التماثل لكل من المستطيل والمعين والمربع، موضحاً بالرسم الوصفي سبب زيادة عدد محاور تماثل المربع عنهما مع أنهما جميعاً حالات خاصة لمتوازي الأضلاع. | الرسم: لا يوجد
البرهان_والخطوات: المربع له 4 محاور تماثل.
`;

describe("notebooklm-polygons-real-reply-regression", () => {
  it("parses prompts without truncating at بالبرهان/بالرسم or trailing pipes, slices multiple tables, and preserves geometry", () => {
    const items = parseNotebookLMWorksheetResponse({
      rawText: REAL_POLYGONS_REPLY,
      branchId: "plane_geometry",
      branchNameAr: "الهندسة المستوية والبرهان",
      lessonTitleArabic: "الوحدة 3 (الوحدة الثالثة: الهندسة والقياس) [دروس: المضلعات]",
    });

    expect(items).toHaveLength(5);
    expect(items[0].ideaBannerTitleAr).toBe("ورقة عمل: المضلعات");

    // Q11, Q13, Q14 must NOT truncate at بالبرهان or بالرسم, and no trailing "|"
    expect(items[1].promptAr).toContain("احسب بالبرهان قياس كل من");
    expect(items[2].promptAr).not.toMatch(/\|\s*$/);
    expect(items[3].promptAr).toContain("أثبت بالبرهان أن المثلث");
    expect(items[4].promptAr).toContain("موضحاً بالرسم الوصفي");
    expect(items[4].promptAr).not.toMatch(/\|\s*$/);

    // Table slicing separates LAWS_TABLE 1 and LAWS_TABLE 2 for independent page packing
    const anchors = expandCapsuleIntoFlowReadyAnchors(items[0], true);
    expect(anchors).toHaveLength(2);
    expect(anchors[0].ideaBannerTitleAr).toBe("ورقة عمل: المضلعات");
    expect(anchors[1].ideaBannerTitleAr).toBeUndefined();
    expect(anchors[1].worksheetLawsTables?.[0].titleAr).toContain("محاور التماثل");

    // Pentagon Q11 must have balanced side lengths (no collapsed vertices C/D)
    const q11Fig = items[1].geometryFigure;
    const q11PolyIds = q11Fig?.polygons?.[0];
    expect(q11PolyIds).toBeDefined();
    expect(q11PolyIds!.length).toBe(5);
    const posById = new Map(q11Fig!.vertices.map((v) => [v.id, v.position]));
    const pts = q11PolyIds!.map((id) => posById.get(id)!);
    const sides = pts.map((p, i) => {
      const q = pts[(i + 1) % pts.length];
      return Math.hypot(q.x - p.x, q.y - p.y);
    });
    expect(Math.min(...sides) / Math.max(...sides)).toBeGreaterThanOrEqual(0.35);

    // Pentagon Q13 must have diagonal AC drawn
    const q13Fig = items[3].geometryFigure;
    const labelById = new Map((q13Fig?.vertices ?? []).map((v) => [v.id, v.label]));
    const q13Segs = q13Fig?.segments ?? [];
    expect(
      q13Segs.some((s) => {
        const a = labelById.get(s.fromVertexId) ?? s.fromVertexId;
        const b = labelById.get(s.toVertexId) ?? s.toVertexId;
        return (a === "A" && b === "C") || (a === "C" && b === "A");
      })
    ).toBe(true);
  });

  it("derives clean standard document title without falling back to Unit 6 Factors", () => {
    const title = buildStandardDocumentTitleSSOT({
      gradeId: "prep-1",
      lessonTitleInput: "الوحدة 3 (الوحدة الثالثة: الهندسة والقياس) [دروس: المضلعات]",
      rawReplyText: REAL_POLYGONS_REPLY,
    });
    expect(title).toContain("الهندسة والقياس");
    expect(title).toContain("المضلعات");
    expect(title).not.toContain("العوامل والمضاعفات");
  });

  it("canonicalizes multi-relation solution chains without colliding Arabic prose with 84 cm or reversed =", () => {
    const q12Sol = canonicalizeMathText("\\(\\therefore \\text{محيط المضلع} = \\text{طول الضلع} \\times n = 7 \\times 12 = 84\\text{ سم}\\)");
    expect(q12Sol).toContain("$n$ : $7 \\times 12 = 84$");
    expect(q12Sol).not.toContain("× 84");

    const q13Sol = canonicalizeMathText("قياس كل زاوية داخلة للخماسي المنتظم = \\(\\frac{(5 - 2) \\times 180^\\circ}{5} = \\frac{540^\\circ}{5} = 108^\\circ\\)");
    expect(q13Sol).toContain("المنتظم: $\\frac{(5 - 2) \\times 180^\\circ}{5}");
  });
});
