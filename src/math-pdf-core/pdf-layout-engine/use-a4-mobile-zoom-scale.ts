"use client";

/**
 * @file use-a4-mobile-zoom-scale.ts
 * @description خطّاف معامل التحجيم التلقائي لورقة A4 (794px طولي أو 1123px عرضي) على الهاتف،
 * بحد أدنى 0.28 لضمان احتواء الورقة العرضية على شاشة 360px بلا قص أفقي.
 */

import { useEffect, useState } from "react";
import type React from "react";

export const MODULE_ID_USE_A4_MOBILE_ZOOM_SCALE = "use_a4_mobile_zoom_scale" as const;

export function useA4MobileZoomScale(
  viewportRef: React.RefObject<HTMLDivElement | null>,
  sheetWidthPx = 794
): number {
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    const update = () => {
      const width = viewportRef.current?.clientWidth || window.innerWidth;
      const threshold = Math.max(820, sheetWidthPx + 26);
      setScale(
        width < threshold
          ? Number(Math.max(0.28, Math.min(1, (width - 16) / sheetWidthPx)).toFixed(2))
          : 1
      );
    };
    update();
    window.addEventListener("resize", update);
    const el = viewportRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(() => update())
        : null;
    if (observer && el) observer.observe(el);
    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [viewportRef, sheetWidthPx]);

  return scale;
}
