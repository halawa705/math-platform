"use client";

/**
 * @file studio-quality-gate-repair-panel.tsx
 * @description لوحة الإصلاح الذكي الموجَّه داخل بطاقة بوابة الجودة فقط (تختفي تلقائياً عندما تكون المذكرة سليمة):
 * توفر زر «نسخ برومبت إصلاح الأخطاء فقط» وصندوق لصق ذكي لتطبيق الإصلاح الذاتي على الأسئلة المعيبة فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 145 سطراً).
 */

import { useState } from "react";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import type { MathNotationLanguage, NumeralDisplayMode } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";
import type { SheetQualityGateReport } from "@math-pdf-core/validation/printable-sheet-quality-gate-auditor";
import { buildQualityGateTargetedRepairPrompt } from "@math-pdf-core/prompts/quality-gate-repair-prompt-builder";
import { applyTargetedQualityGateRepairReply } from "@math-pdf-core/ingestion/quality-gate-targeted-patcher";

export const MODULE_ID_STUDIO_QUALITY_GATE_REPAIR_PANEL =
  "studio_quality_gate_repair_panel" as const;

export interface QualityGateRepairContext {
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
  readonly branchId?: MathBranchId;
  readonly gradeId?: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly numeralMode?: NumeralDisplayMode;
  readonly onApplyRepairedSheet: (next: {
    readonly questions?: readonly PrintableMathQuestionItem[];
    readonly forms?: readonly PrintableExamFormGroup[];
  }) => void;
}

export default function StudioQualityGateRepairPanel({
  report,
  repairContext,
}: {
  readonly report: SheetQualityGateReport;
  readonly repairContext: QualityGateRepairContext;
}) {
  const [pasteOpen, setPasteOpen] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [repairInput, setRepairInput] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const flaggedTotal = report.flaggedItems.length;
  if (flaggedTotal === 0) return null;

  const handleCopyRepairPrompt = async () => {
    const { promptText } = buildQualityGateTargetedRepairPrompt({
      report,
      questions: repairContext.questions,
      forms: repairContext.forms,
      includeYellowWarnings: true,
      notationLanguage: repairContext.notationLanguage ?? "english",
    });
    if (!promptText) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(promptText);
    }
    setCopiedPrompt(true);
    setPasteOpen(true);
    setStatusMessage(null);
    setTimeout(() => setCopiedPrompt(false), 4000);
  };

  const handleApplyRepair = () => {
    const result = applyTargetedQualityGateRepairReply({
      rawRepairReply: repairInput,
      report,
      questions: repairContext.questions,
      forms: repairContext.forms,
      branchId: repairContext.branchId ?? "plane_geometry",
      gradeId: repairContext.gradeId,
      notationLanguage: repairContext.notationLanguage,
      numeralMode: repairContext.numeralMode,
    });
    setStatusMessage(result.summaryAr);
    if (result.matchedCount > 0) {
      repairContext.onApplyRepairedSheet({
        questions: result.updatedQuestions,
        forms: result.updatedForms,
      });
      if (result.unresolvedCount === 0) {
        setRepairInput("");
        setPasteOpen(false);
      }
    }
  };

  return (
    <div className="pt-2 border-t border-current/15 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleCopyRepairPrompt()}
          className="min-h-[44px] px-3.5 rounded-xl bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-xs font-black cursor-pointer shadow-xs"
        >
          {copiedPrompt
            ? "✓ تم نسخ برومبت الإصلاح — الصقه في NotebookLM"
            : `📋 نسخ برومبت إصلاح الأخطاء فقط (${flaggedTotal})`}
        </button>

        <button
          type="button"
          onClick={() => setPasteOpen((v) => !v)}
          className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-current/25 text-xs font-black cursor-pointer"
        >
          {pasteOpen ? "إخفاء مربع لصق الإصلاح" : "🪄 لصق رد الإصلاح الذكي"}
        </button>
      </div>

      {statusMessage && (
        <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-current/20 text-[11px] font-black">
          {statusMessage}
        </div>
      )}

      {pasteOpen && (
        <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-[var(--brand-gold)]/45 space-y-2">
          <textarea
            value={repairInput}
            onChange={(e) => setRepairInput(e.target.value)}
            rows={4}
            placeholder="الصق رد الإصلاح من NotebookLM هنا... سيطابق النظام الأسئلة المعيبة فقط ويصلحها ذاتياً دون لمس الأسئلة السليمة."
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-bold leading-relaxed"
          />
          <button
            type="button"
            disabled={!repairInput.trim()}
            onClick={handleApplyRepair}
            className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-black cursor-pointer"
          >
            ✨ تطبيق الإصلاح التلقائي على الأخطاء فقط
          </button>
        </div>
      )}
    </div>
  );
}
