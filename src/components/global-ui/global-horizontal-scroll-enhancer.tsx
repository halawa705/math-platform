"use client";

/**
 * @file global-horizontal-scroll-enhancer.tsx
 * @description محسن عالمي للتمرير الأفقي في كل أنحاء الموقع (الحالي والمستقبلي):
 * يتيح السحب بالماوس يميناً ويساراً وتمرير عجلة الماوس أفقياً تلقائياً لأي شريط أو قائمة تزيد عن عرض الشاشة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 سطراً).
 */

import { useEffect } from "react";

export const MODULE_ID_GLOBAL_HORIZONTAL_SCROLL_ENHANCER =
  "global_horizontal_scroll_enhancer" as const;

function findHorizontallyScrollableAncestor(target: EventTarget | null): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const ox = style.overflowX;
    if ((ox === "auto" || ox === "scroll") && node.scrollWidth > node.clientWidth + 2) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function isInteractiveInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "OPTION";
}

export default function GlobalHorizontalScrollEnhancer() {
  useEffect(() => {
    let activeContainer: HTMLElement | null = null;
    let startX = 0;
    let startScrollLeft = 0;
    let didDrag = false;
    let suppressClick = false;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isInteractiveInput(e.target)) return;
      const container = findHorizontallyScrollableAncestor(e.target);
      if (!container) return;
      activeContainer = container;
      startX = e.clientX;
      startScrollLeft = container.scrollLeft;
      didDrag = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!activeContainer) return;
      const dx = e.clientX - startX;
      if (!didDrag && Math.abs(dx) > 6) {
        didDrag = true;
        activeContainer.setAttribute("data-hscroll-grabbing", "1");
      }
      if (didDrag) {
        activeContainer.scrollLeft = startScrollLeft - dx;
      }
    };

    const onMouseUp = () => {
      if (!activeContainer) return;
      activeContainer.removeAttribute("data-hscroll-grabbing");
      if (didDrag) {
        suppressClick = true;
        window.setTimeout(() => {
          suppressClick = false;
        }, 60);
      }
      activeContainer = null;
      didDrag = false;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0 || e.deltaX !== 0) return;
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      if (!targetEl?.closest(".overflow-x-auto, .no-scrollbar")) return;
      const container = findHorizontallyScrollableAncestor(targetEl);
      if (!container) return;
      const style = window.getComputedStyle(container);
      const hasVerticalScroll =
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        container.scrollHeight > container.clientHeight + 2;
      if (hasVerticalScroll) return;
      container.scrollLeft += e.deltaY;
      e.preventDefault();
    };

    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("wheel", onWheel);
    };
  }, []);

  return null;
}
