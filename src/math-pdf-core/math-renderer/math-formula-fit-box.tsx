"use client";

/**
 * @file math-formula-fit-box.tsx
 * @description صندوق ملاءمة المعادلة عالي الأداء:
 * (1) يتخطى القياس والمراقبة بالكامل للمعادلات والأرقام القصيرة (`rawLatexLength <= 14`) التي تتسع دائماً في السطر،
 * (2) يستخدم مراقب `ResizeObserver` مشتركاً واحداً على مستوى الوحدة مع `requestAnimationFrame` لمنع إنشاء مئات المراقبين،
 * (3) يصغّر الخط بدرجات ثم يسمح بكسر المعادلة الطويلة عند علامات العلاقة حتى لا تخرج عن العمود أبداً.
 */

import { useEffect, useLayoutEffect, useRef } from "react";

export const MODULE_ID_MATH_FORMULA_FIT_BOX = "math_formula_fit_box" as const;

const FIT_SCALE_STEPS_DESCENDING: readonly number[] = [0.92, 0.85, 0.78, 0.72, 0.66, 0.60, 0.55];
const SHORT_FORMULA_SKIP_LEN = 14;
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// مجمع مشترك لمراقب ResizeObserver واحد + استماع واحد لتحميل الخطوط لتفادي آلاف المراقبين داخل المعاينة
const observedTargets = new Map<Element, Set<() => void>>();
let sharedResizeObserver: ResizeObserver | null = null;
let pendingResizeCallbacks = new Set<() => void>();
let resizeRafId = 0;
let fontsHookAttached = false;
const fontReadyCallbacks = new Set<() => void>();

function scheduleResizeFlush(callbacks: Iterable<() => void>): void {
  for (const cb of callbacks) pendingResizeCallbacks.add(cb);
  if (resizeRafId || typeof window === "undefined") return;
  resizeRafId = window.requestAnimationFrame(() => {
    resizeRafId = 0;
    const batch = Array.from(pendingResizeCallbacks);
    pendingResizeCallbacks = new Set();
    for (const cb of batch) cb();
  });
}

function observeSharedResize(target: Element, callback: () => void): () => void {
  if (typeof ResizeObserver === "undefined") return () => {};
  if (!sharedResizeObserver) {
    sharedResizeObserver = new ResizeObserver((entries) => {
      const toRun: Array<() => void> = [];
      for (const entry of entries) {
        const set = observedTargets.get(entry.target);
        if (set) for (const cb of set) toRun.push(cb);
      }
      if (toRun.length > 0) scheduleResizeFlush(toRun);
    });
  }
  let set = observedTargets.get(target);
  if (!set) {
    set = new Set();
    observedTargets.set(target, set);
    sharedResizeObserver.observe(target);
  }
  set.add(callback);
  return () => {
    const existing = observedTargets.get(target);
    if (!existing) return;
    existing.delete(callback);
    if (existing.size === 0) {
      observedTargets.delete(target);
      sharedResizeObserver?.unobserve(target);
    }
  };
}

function subscribeSharedFontsReady(callback: () => void): () => void {
  if (typeof document === "undefined" || !document.fonts?.ready || document.fonts.status === "loaded") {
    return () => {};
  }
  fontReadyCallbacks.add(callback);
  if (!fontsHookAttached) {
    fontsHookAttached = true;
    document.fonts.ready
      .then(() => {
        const batch = Array.from(fontReadyCallbacks);
        fontReadyCallbacks.clear();
        scheduleResizeFlush(batch);
      })
      .catch(() => {
        fontReadyCallbacks.clear();
      });
  }
  return () => {
    fontReadyCallbacks.delete(callback);
  };
}

export interface MathFormulaFitBoxProps {
  readonly html: string;
  readonly isBlock?: boolean;
  readonly rawLatexLength?: number;
}

function fitFormulaIntoContainer(box: HTMLElement): void {
  const hadWrap = box.classList.contains("math-fit-wrap");
  const hadScale = box.style.fontSize !== "";
  if (hadWrap) box.classList.remove("math-fit-wrap");
  if (hadScale) box.style.fontSize = "";

  const containerEl =
    (box.closest("button, [data-math-fit-container='true'], div, p, li, td, th") as HTMLElement | null) ||
    box.parentElement;
  const availableWidth =
    containerEl && containerEl.clientWidth > 10 ? containerEl.clientWidth - 4 : box.clientWidth;
  if (availableWidth <= 0) return;

  if (box.scrollWidth <= availableWidth + 1) return;

  for (const scale of FIT_SCALE_STEPS_DESCENDING) {
    box.style.fontSize = `${scale}em`;
    if (box.scrollWidth <= availableWidth + 1) return;
  }
  if (box.closest('[data-no-math-wrap="true"]')) {
    return;
  }

  if (box.closest("td, th")) {
    box.style.fontSize = "0.55em";
    return;
  }
  box.style.fontSize = "0.82em";
  box.classList.add("math-fit-wrap");
}

export default function MathFormulaFitBox({
  html,
  isBlock = false,
  rawLatexLength,
}: MathFormulaFitBoxProps) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const skipFitCheck =
    !isBlock &&
    ((rawLatexLength !== undefined && rawLatexLength <= SHORT_FORMULA_SKIP_LEN) ||
      (rawLatexLength === undefined && html.length <= 260));

  useIsomorphicLayoutEffect(() => {
    if (skipFitCheck) return;
    const box = boxRef.current;
    if (!box) return;
    let cancelled = false;
    const isStaging = Boolean(box.closest('[data-flow-staging="true"]'));
    const refit = () => {
      if (!cancelled) fitFormulaIntoContainer(box);
    };
    refit();
    if (isStaging) return () => { cancelled = true; };

    const targetEl =
      (box.closest("button, [data-math-fit-container='true'], div, p, li, td, th") as HTMLElement | null) ||
      box.parentElement;
    const unobserve = targetEl ? observeSharedResize(targetEl, refit) : () => {};
    const unsubFonts = subscribeSharedFontsReady(refit);
    return () => {
      cancelled = true;
      unobserve();
      unsubFonts();
    };
  }, [html, skipFitCheck]);

  return (
    <bdi
      dir="ltr"
      style={{ direction: "ltr", unicodeBidi: "isolate" }}
      className={isBlock ? "block w-full" : "inline-block max-w-full align-middle mx-[0.14em]"}
    >
      <span
        ref={boxRef}
        dir="ltr"
        style={{ direction: "ltr", unicodeBidi: "isolate" }}
        className="math-fit-box inline-block max-w-full align-middle"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </bdi>
  );
}
