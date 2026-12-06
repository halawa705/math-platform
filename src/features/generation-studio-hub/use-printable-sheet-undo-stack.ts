"use client";

/**
 * @file use-printable-sheet-undo-stack.ts
 * @description مكدس التراجع الفوري (Undo Stack) لمحرر الأسئلة البصري (حتى 15 خطوة سابقة).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 65 سطراً).
 */

import { useCallback, useState } from "react";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import type { PrintableExamFormGroup } from "@math-pdf-core/pdf-layout-engine/printable-exam-forms-model";

export const MODULE_ID_USE_PRINTABLE_SHEET_UNDO_STACK =
  "use_printable_sheet_undo_stack" as const;

export interface PrintableSheetSnapshot {
  readonly questions?: readonly PrintableMathQuestionItem[];
  readonly forms?: readonly PrintableExamFormGroup[];
}

const MAX_UNDO_STEPS = 15;

export function usePrintableSheetUndoStack() {
  const [history, setHistory] = useState<readonly PrintableSheetSnapshot[]>([]);

  const pushSnapshot = useCallback((snapshot: PrintableSheetSnapshot) => {
    setHistory((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), snapshot]);
  }, []);

  const popSnapshot = useCallback((): PrintableSheetSnapshot | null => {
    const latest = history[history.length - 1] ?? null;
    if (latest) {
      setHistory((prev) => prev.slice(0, -1));
    }
    return latest;
  }, [history]);

  const clearUndo = useCallback(() => {
    setHistory([]);
  }, []);

  return {
    canUndo: history.length > 0,
    undoCount: history.length,
    pushSnapshot,
    popSnapshot,
    clearUndo,
  };
}
