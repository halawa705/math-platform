"use client";

/**
 * @file studio-visual-geometry-lab-tab.tsx
 * @description معمل الأشكال الهندسية التفاعلي المربوط بالكامل بمحرك البطاقات المهيكلة (`[شكل: {...}]`):
 * يبني الأشكال البسيطة والمركبة والمجسمات ثلاثية الأبعاد، ويتيح تعديلها بصرياً وحفظها في مكتبة الرسومات.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

import { useMemo, useState } from "react";
import { resolveStructuredFigureFromInput } from "@/core/structured-figures/structured-figure-registry-orchestrator";
import { projectGeometryFigureToSVGMarkup } from "@/core/geometry-engine/vector-svg-figure-projector";
import { enhanceQuestionFigureSvgForPrint } from "@/core/pdf-layout-engine/svg-monochrome-and-primary-print-enhancer";
import type { CanonicalGeometryFigureIR } from "@/core/ssot/geometry-archetype-ssot";
import type { MathNotationLanguage } from "@/core/ssot/numeral-and-unit-ssot";
import type { MathBranchId } from "@/core/ssot/math-branches-ssot";
import StudioGeometryLabPrintPreviewToggles from "./studio-geometry-lab-print-preview-toggles";
import StudioGeometryVisualQuickEditor from "./studio-geometry-visual-quick-editor";
import StudioSavedFiguresLibraryDrawer from "./studio-saved-figures-library-drawer";

export const MODULE_ID_STUDIO_VISUAL_GEOMETRY_LAB_TAB = "studio_visual_geometry_lab_tab" as const;

interface LabCardSample {
  readonly id: string;
  readonly labelAr: string;
  readonly cardText: string;
}

const STRUCTURED_LAB_SAMPLES: readonly LabCardSample[] = [
  {
    id: "right_tri",
    labelAr: "مثلث قائم",
    cardText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"asked":"AC"}]`,
  },
  {
    id: "composite_thales",
    labelAr: "مركب (طاليس)",
    cardText: `[شكل: {"template":"geometry_scene","points":{"A":[3,6],"B":[0,0],"C":[6,0]},"constructions":[{"op":"midpoint","id":"D","from":"A","to":"B"},{"op":"midpoint","id":"E","from":"A","to":"C"}],"segments":[{"from":"A","to":"B"},{"from":"B","to":"C","label":"12","parallel":1},{"from":"A","to":"C"},{"from":"D","to":"E","label":"؟","parallel":1}],"polygons":[["A","B","C"]]}]`,
  },
  {
    id: "circle_tangents",
    labelAr: "دائرة ومماسان",
    cardText: `[شكل: {"template":"geometry_scene","points":{"M":[0,0],"P":[8,0]},"constructions":[{"op":"tangent_points","ids":["A","B"],"from":"P","center":"M","radius":4}],"circles":[{"center":"M","radius":4}],"segments":[{"from":"P","to":"A","label":"؟"},{"from":"P","to":"B","label":"8"},{"from":"M","to":"A"}],"angles":[{"vertex":"A","arm1":"M","arm2":"P","right":true}]}]`,
  },
  {
    id: "parallel",
    labelAr: "توازٍ وقاطع",
    cardText: `[شكل: {"template":"parallel_transversal","givenAngleDeg":65}]`,
  },
  {
    id: "grid_poly",
    labelAr: "شبكة إحداثية",
    cardText: `[شكل: {"template":"geometry_scene","points":{"A":[1,1],"B":[4,1],"C":[2,4]},"grid":true,"polygons":[["A","B","C"]]}]`,
  },
  {
    id: "solid_3d",
    labelAr: "مجسم 3D",
    cardText: `[شكل: {"template":"solid_3d","solid":"cuboid","dimensions":{"length":"8 سم","width":"4 سم","height":"5 سم"}}]`,
  },
];

export interface StudioVisualGeometryLabTabProps {
  readonly gradeId: string;
  readonly branchId: MathBranchId;
}

export default function StudioVisualGeometryLabTab({ gradeId }: StudioVisualGeometryLabTabProps) {
  const [cardText, setCardText] = useState<string>(STRUCTURED_LAB_SAMPLES[0].cardText);
  const [editedFigure, setEditedFigure] = useState<CanonicalGeometryFigureIR | undefined>(undefined);
  const [notation, setNotation] = useState<MathNotationLanguage>("english");
  const [monochromePrintSafe, setMonochromePrintSafe] = useState(false);
  const [primaryStrokeBoost, setPrimaryStrokeBoost] = useState(() => gradeId.startsWith("prim_"));
  const [copied, setCopied] = useState(false);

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
  const rawSvg = activeFigure
    ? activeFigure.rawSvgMarkup ||
      projectGeometryFigureToSVGMarkup(activeFigure, {
        widthPx: 380,
        heightPx: 220,
        strokeColorHex: monochromePrintSafe ? "#0F172A" : "#1E1B4B",
        accentColorHex: monochromePrintSafe ? "#334155" : "#0D9488",
        numeralMode: notation === "arabic" ? "eastern" : "western",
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
    <div className="space-y-3.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">
          معمل بطاقة هوية الشكل الهندسي (SVG حتمي مباشر)
        </span>
        <span className="text-xs font-black text-indigo-700 dark:text-indigo-400">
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

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-1">
        {STRUCTURED_LAB_SAMPLES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setEditedFigure(undefined);
              setCardText(s.cardText);
            }}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-black shrink-0 cursor-pointer transition ${
              cardText.trim() === s.cardText
                ? "bg-indigo-900 border-indigo-900 text-white"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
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
              className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-black cursor-pointer"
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
              className="min-h-[34px] px-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 text-[11px] font-black text-indigo-900 dark:text-teal-300 cursor-pointer"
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
          className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono leading-relaxed"
        />
      </div>

      {activeFigure && activeFigure.vertices.length > 0 && !activeFigure.rawSvgMarkup && (
        <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <StudioGeometryVisualQuickEditor
            geometryFigure={activeFigure}
            numeralMode={notation === "arabic" ? "eastern" : "western"}
            notationLanguage={notation}
            onChangeFigure={(next) => setEditedFigure(next)}
          />
        </div>
      )}

      <StudioSavedFiguresLibraryDrawer
        currentFigurePayload={{ geometryFigure: activeFigure, rawSvgMarkup: svgMarkup || undefined, defaultTitleAr: activeFigure?.titleArabic }}
        numeralMode={notation === "arabic" ? "eastern" : "western"}
        notationLanguage={notation}
        onInsertFigure={(rec) => {
          setEditedFigure(rec.geometryFigure);
        }}
      />
    </div>
  );
}
