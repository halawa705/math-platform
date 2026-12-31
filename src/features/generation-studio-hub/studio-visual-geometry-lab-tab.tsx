"use client";

/**
 * @file studio-visual-geometry-lab-tab.tsx
 * @description معمل الأشكال والنماذج التفاعلي المربوط بالكامل بمحرك البطاقات المهيكلة (`[شكل: {...}]`):
 * يشمل 18 قالباً للمرحلة الابتدائية + 8 للهندسة والمجسمات + 7 للإحصاء، مع التعديل الفوري والحفظ بالمكتبة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 250 سطراً).
 */

import { useMemo, useState } from "react";
import { resolveStructuredFigureFromInput } from "@math-pdf-core/structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "@math-pdf-core/geometry-engine/vector-svg-figure-projector";
import { projectCartesianGraphToSVGMarkup } from "@math-pdf-core/geometry-engine/graph-compositor/graph-svg-projector";
import { enhanceQuestionFigureSvgForPrint } from "@math-pdf-core/pdf-layout-engine/svg-monochrome-and-primary-print-enhancer";
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import StudioGeometryLabPrintPreviewToggles from "./studio-geometry-lab-print-preview-toggles";
import StudioGeometryVisualQuickEditor from "./studio-geometry-visual-quick-editor";
import StudioSavedFiguresLibraryDrawer from "./studio-saved-figures-library-drawer";
import {
  LAB_TEMPLATE_CATEGORIES,
  STRUCTURED_LAB_TEMPLATES_CATALOG,
  type LabTemplateCategoryId,
} from "./studio-geometry-lab-templates-catalog";

export const MODULE_ID_STUDIO_VISUAL_GEOMETRY_LAB_TAB = "studio_visual_geometry_lab_tab" as const;

export interface StudioVisualGeometryLabTabProps {
  readonly gradeId: string;
  readonly branchId: MathBranchId;
}

export default function StudioVisualGeometryLabTab({ gradeId }: StudioVisualGeometryLabTabProps) {
  const defaultCat: LabTemplateCategoryId = /^prim/i.test(gradeId) ? "primary" : "geometry";
  const [activeCategory, setActiveCategory] = useState<LabTemplateCategoryId>(defaultCat);
  const [cardText, setCardText] = useState<string>(() => {
    const first = STRUCTURED_LAB_TEMPLATES_CATALOG.find((s) => s.category === defaultCat);
    return first?.cardText ?? STRUCTURED_LAB_TEMPLATES_CATALOG[0].cardText;
  });
  const [editedFigure, setEditedFigure] = useState<CanonicalGeometryFigureIR | undefined>(undefined);
  const [notation, setNotation] = useState<MathNotationLanguage>("english");
  const [monochromePrintSafe, setMonochromePrintSafe] = useState(false);
  const [primaryStrokeBoost, setPrimaryStrokeBoost] = useState(() => /^prim/i.test(gradeId));
  const [copied, setCopied] = useState(false);

  const visibleSamples = useMemo(
    () => STRUCTURED_LAB_TEMPLATES_CATALOG.filter((s) => s.category === activeCategory),
    [activeCategory]
  );

  const resolved = useMemo(
    () =>
      resolveStructuredFigureFromInput({
        rawText: cardText,
        figureId: "lab_struct_live",
        notationLanguage: notation,
        numeralMode: notation === "arabic" ? "eastern" : "western",
      }),
    [cardText, notation]
  );

  const activeFigure = editedFigure ?? resolved.figure;
  const numeralMode = notation === "arabic" ? "eastern" : "western";
  const rawSvg = activeFigure
    ? activeFigure.rawSvgMarkup ||
      projectGeometryFigureToSVGMarkup(activeFigure, {
        widthPx: 380,
        heightPx: 220,
        strokeColorHex: monochromePrintSafe ? "#0F172A" : "#1E1B4B",
        accentColorHex: monochromePrintSafe ? "#334155" : "#0D9488",
        numeralMode,
        notationLanguage: notation,
      })
    : resolved.graphSpec
      ? projectCartesianGraphToSVGMarkup(resolved.graphSpec, {
          widthPx: 380,
          heightPx: 220,
          numeralMode,
          notationLanguage: notation,
        })
      : resolved.rawSvgMarkup || "";

  const svgMarkup =
    rawSvg && (monochromePrintSafe || primaryStrokeBoost)
      ? enhanceQuestionFigureSvgForPrint(rawSvg, {
          monochromePrintSafe,
          strokeWidthMultiplier: primaryStrokeBoost ? 1.35 : 1,
        })
      : rawSvg;

  const hasError = !svgMarkup || Boolean(resolved.diagnosticsAr?.length);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">
          معمل القوالب والرسوم التعليمية (SVG حتمي مباشر)
        </span>
        <span className="text-xs font-black text-[var(--brand-primary)]">
          {!svgMarkup ? "🔴 بانتظار بطاقة [شكل: {...}] صالحة" : hasError ? "🟡 تم الرسم مع تنبيه" : "🟢 شكل مطابق 100%"}
        </span>
      </div>

      <div className="p-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shadow-xs [&_svg]:max-w-full [&_svg]:h-auto min-h-[210px]">
        {svgMarkup ? (
          <div className="w-full flex justify-center" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
        ) : (
          <p className="text-xs font-bold text-slate-400">اختر نموذجاً جاهزاً أو الصق بطاقة [شكل: {"{...}"}] بالأسفل</p>
        )}
      </div>

      {resolved.diagnosticsAr && resolved.diagnosticsAr.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
          ⚠️ {resolved.diagnosticsAr[0]}
        </div>
      )}

      <StudioGeometryLabPrintPreviewToggles
        monochromePrintSafe={monochromePrintSafe}
        primaryStrokeBoost={primaryStrokeBoost}
        onToggleMonochrome={() => setMonochromePrintSafe((v) => !v)}
        onTogglePrimaryStroke={() => setPrimaryStrokeBoost((v) => !v)}
      />

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
        {LAB_TEMPLATE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.id)}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-black shrink-0 cursor-pointer transition ${
              activeCategory === cat.id
                ? "bg-[var(--brand-gold)] border-[var(--brand-gold)]/45 text-[var(--brand-gold-fg)]"
                : "bg-[var(--bg-surface-muted)] border-[var(--border-hairline)] text-slate-700 dark:text-slate-200"
            }`}
          >
            {cat.labelAr}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-1">
        {visibleSamples.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setEditedFigure(undefined);
              setCardText(s.cardText);
            }}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-black shrink-0 cursor-pointer transition ${
              cardText.trim() === s.cardText
                ? "bg-[var(--hero-bg)] border-[var(--brand-gold)]/45 text-white"
                : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-slate-700 dark:text-slate-200"
            }`}
          >
            {s.labelAr}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">بطاقة الشكل [شكل: {"{...}"}]:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditedFigure(undefined);
                setNotation((n) => (n === "english" ? "arabic" : "english"));
              }}
              className="min-h-[34px] px-2.5 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-strong)] text-[11px] font-black cursor-pointer"
            >
              الرموز: {notation === "english" ? "A, B, C" : "أ، ب، جـ"}
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(cardText.trim());
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }}
              className="min-h-[34px] px-2.5 rounded-lg bg-[var(--bg-surface-muted)] dark:bg-[var(--hero-bg)] border border-[var(--brand-gold)]/45 text-[11px] font-black text-[var(--brand-primary)] cursor-pointer"
            >
              {copied ? "✓ تم النسخ" : "📋 نسخ البطاقة"}
            </button>
          </div>
        </div>
        <textarea
          rows={3}
          dir="ltr"
          value={cardText}
          onChange={(e) => {
            setEditedFigure(undefined);
            setCardText(e.target.value);
          }}
          className="w-full p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-mono leading-relaxed"
        />
      </div>

      {activeFigure && activeFigure.vertices.length > 0 && !activeFigure.rawSvgMarkup && (
        <div className="p-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <StudioGeometryVisualQuickEditor
            geometryFigure={activeFigure}
            numeralMode={notation === "arabic" ? "eastern" : "western"}
            notationLanguage={notation}
            onChangeFigure={(next) => setEditedFigure(next)}
          />
        </div>
      )}

      <StudioSavedFiguresLibraryDrawer
        currentFigurePayload={{
          geometryFigure: activeFigure,
          graphSpec: resolved.graphSpec,
          rawSvgMarkup: svgMarkup || undefined,
          rawCardTag: cardText.trim(),
          defaultTitleAr: activeFigure?.titleArabic,
        }}
        numeralMode={numeralMode}
        notationLanguage={notation}
        onInsertFigure={(rec) => {
          if (rec.rawCardTag) {
            setCardText(rec.rawCardTag);
            setEditedFigure(undefined);
          } else if (rec.graphSpec) {
            setEditedFigure(undefined);
            setCardText(`[شكل: ${JSON.stringify({ template: "cartesian_graph", ...rec.graphSpec })}]`);
          } else {
            setEditedFigure(rec.geometryFigure);
          }
        }}
      />
    </div>
  );
}
