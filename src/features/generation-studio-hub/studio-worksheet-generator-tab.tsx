"use client";

/**
 * @file studio-worksheet-generator-tab.tsx
 * @description تبويب ورقة العمل وبطاقة التعلم والتطبيق السريع المربوط بحقائق مستكشف المنهج،
 * مع كبسولة القوانين الذكية، والأمثلة المحلولة، وحرية كتابة أعداد الأسئلة، ومساحات الحل.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (< 260 سطراً).
 */

import { useEffect, useState } from "react";
import type { MathBranchId } from "@math-pdf-core/ssot/math-branches-ssot";
import { normalizeMathDifficultyLevelSSOT, type MathDifficultyLevel } from "@math-pdf-core/ssot/math-difficulty-level-ssot";
import type { MathNotationLanguage } from "@math-pdf-core/ssot/numeral-and-unit-ssot";
import {
  buildStandardDocumentTitleSSOT,
  loadActiveCurriculumUnitsSSOT,
  type CurriculumUnitNode,
} from "@math-pdf-core/ssot/curriculum-hierarchy-ssot";
import { buildWorksheetDrillNotebookLMPrompt } from "@math-pdf-core/prompts/worksheet-drill-prompt-builder";
import { parseNotebookLMWorksheetResponse } from "@math-pdf-core/ingestion/notebooklm-worksheet-parser";
import type { PrintableMathQuestionItem } from "@math-pdf-core/pdf-layout-engine/a4-vector-html-sheet-renderer";
import { copyPromptAndOpenGradeNotebookLmSSOT } from "@/core/ssot/teacher-identity-ssot";
import {
  loadStudioWorksheetSettingsSSOT,
  saveStudioWorksheetSettingsSSOT,
  loadStudioGlobalContextSSOT,
  saveStudioGlobalContextSSOT,
} from "@/core/ssot/studio-state-persistence-ssot";
import {
  loadPersistedPDFPrintSettingsSSOT,
  savePersistedPDFPrintSettingsSSOT,
} from "@math-pdf-core/ssot/pdf-print-settings-ssot";
import StudioCustomDirectivesCard from "./studio-custom-directives-card";
import StudioSingleStagePastePanel from "./studio-single-stage-paste-panel";
import StudioSavedFiguresLibraryDrawer from "./studio-saved-figures-library-drawer";
import StudioStickyPrimaryActionBar from "./studio-sticky-primary-action-bar";
import StudioWorksheetPageTargetControl from "./studio-worksheet-page-target-control";
import StudioWorksheetQuestionsCountCard from "./studio-worksheet-questions-count-card";
import StudioWorksheetPublishToStudentsBar from "./studio-worksheet-publish-to-students-bar";

export const MODULE_ID_STUDIO_WORKSHEET_GENERATOR_TAB =
  "studio_worksheet_generator_tab" as const;

export interface StudioWorksheetGeneratorTabProps {
  readonly gradeId?: string;
  readonly gradeNameAr?: string;
  readonly branchId?: MathBranchId;
  readonly branchNameAr?: string;
  readonly unitTitleAr?: string;
  readonly lessonTitle: string;
  readonly notationLanguage?: MathNotationLanguage;
  readonly selectedUnitIds?: readonly string[];
  readonly selectedLessonIds?: readonly string[];
  readonly targetedScopeText?: string;
  readonly essayAnswerLinesCount?: number;
  readonly onChangeEssayAnswerLinesCount?: (cnt: number) => void;
  readonly onApplyWorksheetTitleToSheet: (newTitle: string) => void;
  readonly onApplyParsedQuestionsToSheet?: (questions: readonly PrintableMathQuestionItem[]) => void;
}

export default function StudioWorksheetGeneratorTab({
  gradeId = "prep-3",
  gradeNameAr = "الصف الثالث الإعدادي",
  branchId = "plane_geometry",
  branchNameAr = "الرياضيات",
  unitTitleAr = "",
  lessonTitle,
  notationLanguage = "english",
  selectedUnitIds = [],
  selectedLessonIds = [],
  targetedScopeText,
  essayAnswerLinesCount,
  onChangeEssayAnswerLinesCount,
  onApplyWorksheetTitleToSheet,
  onApplyParsedQuestionsToSheet,
}: StudioWorksheetGeneratorTabProps) {
  const [initial] = useState(() => loadStudioWorksheetSettingsSSOT());

  const [mcqCount, setMcqCount] = useState(initial.mcqCount ?? 10);
  const [mcqEnabled, setMcqEnabled] = useState(initial.mcqEnabled ?? true);
  const [essayCount, setEssayCount] = useState(initial.essayCount ?? 5);
  const [essayEnabled, setEssayEnabled] = useState(initial.essayEnabled ?? true);
  const [durationMinutes, setDurationMinutes] = useState(initial.durationMinutes ?? 25);
  const [targetPagesCount, setTargetPagesCount] = useState(initial.targetPagesCount ?? 6);
  const [includeAnswerLines, setIncludeAnswerLines] = useState(initial.includeAnswerLines ?? true);
  const [difficulty, setDifficulty] = useState<MathDifficultyLevel>(() => normalizeMathDifficultyLevelSSOT(initial.difficulty));
  const [localLines, setLocalLines] = useState<number>(() => loadStudioGlobalContextSSOT().essayAnswerLinesCount ?? 3);
  const [includeMcqExplanations, setIncludeMcqExplanations] = useState<boolean>(
    () => loadStudioGlobalContextSSOT().includeMcqExplanations ?? false
  );
  const essayAnswerLines = essayAnswerLinesCount ?? localLines;
  const [customDirectives, setCustomDirectives] = useState(initial.customDirectives || "");

  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState(initial.savedReply || "");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastParsedQuestions, setLastParsedQuestions] = useState<readonly PrintableMathQuestionItem[]>([]);

  const persist = (p: Partial<ReturnType<typeof loadStudioWorksheetSettingsSSOT>>) =>
    saveStudioWorksheetSettingsSSOT(p);

  const handleEssayLinesChange = (cnt: number) => {
    setLocalLines(cnt);
    onChangeEssayAnswerLinesCount?.(cnt);
    saveStudioGlobalContextSSOT({ essayAnswerLinesCount: cnt });
  };

  const activeScopeDisplay = targetedScopeText?.trim() || lessonTitle;

  const effectiveMcq = mcqEnabled ? mcqCount : 0;
  const effectiveEssay = essayEnabled ? essayCount : 0;

  useEffect(() => {
    setPrompt(
      buildWorksheetDrillNotebookLMPrompt({
        gradeId,
        gradeNameArabic: gradeNameAr,
        branchId,
        units: loadActiveCurriculumUnitsSSOT(gradeId),
        selectedUnitIds,
        selectedLessonIds,
        lessonTitleArabic: lessonTitle,
        targetedScopeArabic: targetedScopeText,
        quickMcqCount: effectiveMcq,
        quickEssayCount: effectiveEssay,
        durationMinutes,
        targetPagesCount,
        includeAnswerLines,
        includeMcqExplanations,
        difficultyLevel: difficulty,
        notationLanguage,
        customDirectivesArabic: customDirectives,
      })
    );
  }, [gradeId, gradeNameAr, branchId, selectedUnitIds, selectedLessonIds, lessonTitle, targetedScopeText, effectiveMcq, effectiveEssay, durationMinutes, targetPagesCount, includeAnswerLines, includeMcqExplanations, difficulty, notationLanguage, customDirectives]);

  const handleRender = () => {
    const parsed = parseNotebookLMWorksheetResponse({
      rawText: reply,
      branchId,
      branchNameAr,
      lessonTitleArabic: activeScopeDisplay,
      includeAnswerLines,
      gradeId,
    });

    if (parsed.length === 0) {
      setNotice("⚠️ لم يُتعرف على بنية الرد. تأكد أنه رد ورقة العمل كاملاً (العلامات === [...] === أو جدول وأسئلة اختر).");
      return;
    }

    setNotice(null);
    const withLines = parsed.map((item) => {
      const isMcq = item.kind === "mcq" || (item.mcqChoicesAr && item.mcqChoicesAr.length > 0);
      return {
        ...item,
        answerLinesCount: isMcq ? 0 : (includeAnswerLines ? essayAnswerLines : 0),
      };
    });
    const allUnits = loadActiveCurriculumUnitsSSOT(gradeId);
    const selectedUnitsList = allUnits.filter((u) => selectedUnitIds.includes(u.id));
    let derivedUnitTitle = unitTitleAr;
    if (selectedUnitsList.length > 1) {
      const uNums = selectedUnitsList
        .map((u) => u.orderIndex || u.titleArabic.match(/\d+/)?.[0])
        .filter(Boolean);
      derivedUnitTitle = uNums.length > 0 ? `الوحدات (${uNums.join("، ")})` : "الوحدات المختارة";
    } else if (selectedUnitsList.length === 1) {
      derivedUnitTitle = selectedUnitsList[0].titleArabic;
    }

    onApplyWorksheetTitleToSheet(
      buildStandardDocumentTitleSSOT({
        gradeId,
        unitTitleInput: derivedUnitTitle,
        lessonTitleInput: activeScopeDisplay,
        promptText: prompt,
        rawReplyText: reply,
      })
    );
    onApplyParsedQuestionsToSheet?.(withLines);
    setLastParsedQuestions(withLines);

    // مزامنة نمط مساحات الحل للمعاينة مع الحفاظ على القالب المختار
    const currentPrint = loadPersistedPDFPrintSettingsSSOT();
    savePersistedPDFPrintSettingsSSOT({
      ...currentPrint,
      answerSpaceStyle: includeAnswerLines ? "dotted" : "hidden",
      essayAnswerLinesCount: essayAnswerLines,
    });
  };

  return (
    <div className="space-y-3">
      {/* أعداد الأسئلة وزمن الحل كتابة حرة ومساحات الإجابة */}
      <StudioWorksheetQuestionsCountCard
        mcqCount={mcqCount}
        mcqEnabled={mcqEnabled}
        essayCount={essayCount}
        essayEnabled={essayEnabled}
        durationMinutes={durationMinutes}
        includeAnswerLines={includeAnswerLines}
        includeMcqExplanations={includeMcqExplanations}
        essayAnswerLinesCount={essayAnswerLines}
        difficulty={difficulty}
        onChangeDifficulty={(d) => { setDifficulty(d); persist({ difficulty: d }); }}
        onChangeEssayAnswerLinesCount={handleEssayLinesChange}
        onToggleMcqExplanations={(checked) => {
          setIncludeMcqExplanations(checked);
          saveStudioGlobalContextSSOT({ includeMcqExplanations: checked });
        }}
        onToggleMcq={(v) => {
          setMcqEnabled(v);
          persist({ mcqEnabled: v });
        }}
        onChangeMcqCount={(v) => {
          setMcqCount(v);
          persist({ mcqCount: v });
        }}
        onToggleEssay={(v) => {
          setEssayEnabled(v);
          persist({ essayEnabled: v });
        }}
        onChangeEssayCount={(v) => {
          setEssayCount(v);
          persist({ essayCount: v });
        }}
        onChangeDuration={(v) => {
          setDurationMinutes(v);
          persist({ durationMinutes: v });
        }}
        onToggleAnswerLines={(v) => {
          setIncludeAnswerLines(v);
          persist({ includeAnswerLines: v });
          const cur = loadPersistedPDFPrintSettingsSSOT();
          savePersistedPDFPrintSettingsSSOT({
            ...cur,
            answerSpaceStyle: v ? "dotted" : "hidden",
          });
        }}
      />

      <StudioWorksheetPageTargetControl
        targetPagesCount={targetPagesCount}
        onChangeTargetPagesCount={(v) => {
          setTargetPagesCount(v);
          persist({ targetPagesCount: v });
        }}
      />

      <StudioCustomDirectivesCard
        customDirectives={customDirectives}
        totalPromptLength={prompt.length}
        onChangeDirectives={(v) => {
          setCustomDirectives(v);
          persist({ customDirectives: v });
        }}
      />

      <StudioSingleStagePastePanel
        stageTitleAr={`ورقة عمل وبطاقة تعلم — ${activeScopeDisplay}`}
        stageHintAr="حصر الأفكار ← جدول قوانين موحد ← أسئلة متتالية مرقمة بالفكرة."
        promptText={prompt}
        onChangePrompt={setPrompt}
        onCopyPromptAndOpenNotebook={() => {
          copyPromptAndOpenGradeNotebookLmSSOT(prompt, gradeId);
          setCopied(true);
          setTimeout(() => setCopied(false), 3000);
        }}
        isPromptCopied={copied}
        replyValue={reply}
        onChangeReply={(v) => {
          setNotice(null);
          setReply(v);
          persist({ savedReply: v });
        }}
        replyPlaceholderAr="الصق رد ورقة العمل هنا..."
      />

      <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
        <StudioSavedFiguresLibraryDrawer
          insertButtonLabelAr="➕ إدراج في ورقة العمل"
          numeralMode={notationLanguage === "arabic" ? "eastern" : "western"}
          notationLanguage={notationLanguage}
          onInsertFigure={(rec) => {
            if (rec.rawCardTag) {
              const nextReply = reply.trim() ? `${reply.trimEnd()}\n${rec.rawCardTag}` : rec.rawCardTag;
              setReply(nextReply);
              persist({ savedReply: nextReply });
              setNotice("✓ تم إدراج بطاقة الرسم في نص ورقة العمل — ويمكنك تعديل رسم أي سؤال بعد التصيير.");
            } else {
              setNotice("💡 هذا الرسم قديم بدون بطاقة نصية؛ صيّر ورقة العمل ثم افتح «تعديل الأسئلة» لإدراجه مباشرةً في أي سؤال.");
            }
          }}
        />
      </div>

      <StudioWorksheetPublishToStudentsBar gradeId={gradeId} gradeNameAr={gradeNameAr} branchNameAr={branchNameAr} lessonsScopeAr={activeScopeDisplay} parsedQuestions={lastParsedQuestions} />

      <StudioStickyPrimaryActionBar
        primaryLabelAr="⚡ تصيير ورقة العمل ومعاينتها"
        onPrimary={handleRender}
        noticeAr={notice}
      />
    </div>
  );
}
