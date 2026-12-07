"use client";

/**
 * @file studio-geometry-constructions-visual-panel.tsx
 * @description لوحة ذرية متجاوبة باللمس لإضافة الإنشاءات الهندسية (منتصف، عمود 90°، امتداد شعاع،
 * تقاطع مستقيمين، مثلث متساوي الأضلاع، مماسان للدائرة) والأضلاع والزوايا والتظليل والشبكة بنقرة واحدة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

import { useState } from "react";
import type { CanonicalGeometryFigureIR } from "@math-pdf-core/ssot/geometry-archetype-ssot";
import {
  applyVisualConstructionToFigureIR,
  type VisualConstructionAction,
} from "@math-pdf-core/structured-figures/geometry-ir-visual-construction-mutator";

export const MODULE_ID_STUDIO_GEOMETRY_CONSTRUCTIONS_VISUAL_PANEL =
  "studio_geometry_constructions_visual_panel" as const;

export interface StudioGeometryConstructionsVisualPanelProps {
  readonly geometryFigure: CanonicalGeometryFigureIR;
  readonly isLocked?: boolean;
  readonly onApplyNextFigure: (nextFigure: CanonicalGeometryFigureIR) => void;
}

type OpKind = "midpoint" | "foot_perpendicular" | "extend_ray" | "intersect_lines" | "equilateral_apex" | "tangent_points";
type QuickAddKind = "segment" | "angle";

export default function StudioGeometryConstructionsVisualPanel({
  geometryFigure,
  isLocked = false,
  onApplyNextFigure,
}: StudioGeometryConstructionsVisualPanelProps) {
  const verts = geometryFigure.vertices;
  const pickAt = (idx: number) => verts[Math.min(idx, Math.max(0, verts.length - 1))]?.id ?? "";
  const resolveId = (chosen: string, fallbackIdx: number) =>
    verts.some((v) => v.id === chosen) ? chosen : pickAt(fallbackIdx);

  const [opKind, setOpKind] = useState<OpKind>("midpoint");
  const [pt1Raw, setPt1Raw] = useState<string>(() => pickAt(0));
  const [pt2Raw, setPt2Raw] = useState<string>(() => pickAt(1));
  const [pt3Raw, setPt3Raw] = useState<string>(() => pickAt(2));
  const [pt4Raw, setPt4Raw] = useState<string>(() => pickAt(3));
  const [connectMid, setConnectMid] = useState<boolean>(true);
  const [quickKind, setQuickKind] = useState<QuickAddKind>("segment");
  const [segLabel, setSegLabel] = useState("");
  const [segDashed, setSegDashed] = useState(false);
  const [angLabel, setAngLabel] = useState("");
  const [angRight, setAngRight] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const p1 = resolveId(pt1Raw, 0);
  const p2 = resolveId(pt2Raw, 1);
  const p3 = resolveId(pt3Raw, 2);
  const p4 = resolveId(pt4Raw, 3);
  const firstCircle = geometryFigure.circles?.[0];

  const runAction = (action: VisualConstructionAction) => {
    if (isLocked) return;
    const res = applyVisualConstructionToFigureIR(geometryFigure, action);
    if (res.errorAr) {
      setErrorMsg(res.errorAr);
      return;
    }
    setErrorMsg(null);
    if (res.figure) onApplyNextFigure(res.figure);
  };

  const applyConstruction = () => {
    if (opKind === "midpoint") {
      runAction({ kind: "midpoint", fromId: p2, toId: p3, connectFromId: connectMid ? p1 : undefined });
    } else if (opKind === "foot_perpendicular") {
      runAction({ kind: "foot_perpendicular", fromId: p1, lineAId: p2, lineBId: p3 });
    } else if (opKind === "extend_ray") {
      runAction({ kind: "extend_ray", fromId: p1, throughId: p2 });
    } else if (opKind === "intersect_lines") {
      runAction({ kind: "intersect_lines", a1Id: p1, a2Id: p3, b1Id: p2, b2Id: p4 });
    } else if (opKind === "equilateral_apex") {
      runAction({ kind: "equilateral_apex", baseAId: p1, baseBId: p2 });
    } else if (firstCircle) {
      runAction({ kind: "tangent_points", fromId: p1, centerId: firstCircle.centerVertexId, radius: firstCircle.radius });
    }
  };

  const renderSelect = (label: string, val: string, onChange: (v: string) => void) => (
    <label className="flex items-center gap-1 text-[11px] font-bold">
      <span className="text-slate-500">{label}:</span>
      <select
        disabled={isLocked}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[38px] px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-black text-xs disabled:opacity-50"
      >
        {verts.map((v) => (
          <option key={v.id} value={v.id}>{v.label || v.id}</option>
        ))}
      </select>
    </label>
  );

  const hasShading = Boolean(geometryFigure.shadedRegions && geometryFigure.shadedRegions.length > 0);
  const hasGrid = Boolean(geometryFigure.coordinateGrid?.enabled);

  return (
    <div className="space-y-2.5">
      {errorMsg && (
        <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-[11px] font-black text-red-700 dark:text-red-300">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* 1. الإنشاءات الهندسية المحسوبة تلقائياً */}
      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
        <div className="text-[11px] font-black text-[var(--brand-primary)]">✨ إنشاء هندسي دقيق بنقرة واحدة:</div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            disabled={isLocked}
            value={opKind}
            onChange={(e) => setOpKind(e.target.value as OpKind)}
            className="min-h-[38px] px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-black disabled:opacity-50"
          >
            <option value="midpoint">منتصف ضلع</option>
            <option value="foot_perpendicular">إسقاط عمود بزاوية 90°</option>
            <option value="extend_ray">امتداد شعاع</option>
            <option value="intersect_lines">تقاطع مستقيمين</option>
            <option value="equilateral_apex">مثلث متساوي الأضلاع على ضلع</option>
            {firstCircle && <option value="tangent_points">مماسان للدائرة من نقطة</option>}
          </select>

          {opKind === "midpoint" && (
            <>
              {renderSelect("الضلع من", p2, setPt2Raw)}
              {renderSelect("إلى", p3, setPt3Raw)}
              <label className="flex items-center gap-1 text-[11px] font-bold cursor-pointer">
                <input type="checkbox" checked={connectMid} onChange={(e) => setConnectMid(e.target.checked)} />
                <span>توصيل من</span>
              </label>
              {connectMid && renderSelect("الرأس", p1, setPt1Raw)}
            </>
          )}
          {opKind === "foot_perpendicular" && (
            <>
              {renderSelect("من النقطة", p1, setPt1Raw)}
              {renderSelect("عمودي على", p2, setPt2Raw)}
              {renderSelect("و", p3, setPt3Raw)}
            </>
          )}
          {opKind === "extend_ray" && (
            <>
              {renderSelect("يبدأ من", p1, setPt1Raw)}
              {renderSelect("ويمر بـ", p2, setPt2Raw)}
            </>
          )}
          {opKind === "intersect_lines" && (
            <>
              {renderSelect("م1 من", p1, setPt1Raw)}
              {renderSelect("إلى", p3, setPt3Raw)}
              {renderSelect("م2 من", p2, setPt2Raw)}
              {renderSelect("إلى", p4, setPt4Raw)}
            </>
          )}
          {opKind === "equilateral_apex" && (
            <>
              {renderSelect("القاعدة من", p1, setPt1Raw)}
              {renderSelect("إلى", p2, setPt2Raw)}
            </>
          )}
          {opKind === "tangent_points" && renderSelect("من النقطة الخارجية", p1, setPt1Raw)}

          <button
            type="button"
            disabled={isLocked || verts.length < 2}
            onClick={applyConstruction}
            className="min-h-[38px] px-3 rounded-lg bg-[var(--hero-bg)] hover:bg-[var(--hero-bg)] text-white text-[11px] font-black cursor-pointer disabled:opacity-45"
          >
            ➕ تطبيق الإنشاء
          </button>
        </div>
      </div>

      {/* 2. إضافة قطعة أو زاوية يدوياً */}
      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
        <div className="flex items-center gap-1.5">
          {([["segment", "➕ قطعة / شعاع"], ["angle", "➕ زاوية جديدة"]] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setQuickKind(k)}
              className={`min-h-[36px] px-3 rounded-lg text-[11px] font-black border cursor-pointer ${
                quickKind === k
                  ? "bg-[var(--brand-gold)] border-[var(--brand-gold)]/45 text-white"
                  : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {quickKind === "segment" ? (
          <div className="flex flex-wrap items-center gap-2">
            {renderSelect("من", p1, setPt1Raw)}
            {renderSelect("إلى", p2, setPt2Raw)}
            <input
              type="text"
              disabled={isLocked}
              value={segLabel}
              onChange={(e) => setSegLabel(e.target.value)}
              placeholder="الطول أو ؟"
              className="min-h-[38px] w-24 px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold"
            />
            <label className="flex items-center gap-1 text-[11px] font-bold cursor-pointer">
              <input type="checkbox" checked={segDashed} onChange={(e) => setSegDashed(e.target.checked)} />
              <span>متقطع</span>
            </label>
            <button
              type="button"
              disabled={isLocked || verts.length < 2}
              onClick={() => {
                runAction({ kind: "add_segment", fromId: p1, toId: p2, label: segLabel, dashed: segDashed });
                setSegLabel("");
              }}
              className="min-h-[38px] px-3 rounded-lg bg-[var(--brand-gold)] text-white text-[11px] font-black cursor-pointer disabled:opacity-45"
            >
              إضافة القطعة
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {renderSelect("الرأس", p2, setPt2Raw)}
            {renderSelect("ضلع 1", p1, setPt1Raw)}
            {renderSelect("ضلع 2", p3, setPt3Raw)}
            <input
              type="text"
              disabled={isLocked || angRight}
              value={angLabel}
              onChange={(e) => setAngLabel(e.target.value)}
              placeholder="القياس أو ؟"
              className="min-h-[38px] w-24 px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-bold disabled:opacity-45"
            />
            <label className="flex items-center gap-1 text-[11px] font-bold cursor-pointer">
              <input type="checkbox" checked={angRight} onChange={(e) => setAngRight(e.target.checked)} />
              <span>قائمة 90°</span>
            </label>
            <button
              type="button"
              disabled={isLocked || verts.length < 3}
              onClick={() => {
                runAction({ kind: "add_angle", vertexId: p2, arm1Id: p1, arm2Id: p3, label: angLabel, isRight: angRight });
                setAngLabel("");
              }}
              className="min-h-[38px] px-3 rounded-lg bg-[var(--brand-gold)] text-white text-[11px] font-black cursor-pointer disabled:opacity-45"
            >
              إضافة الزاوية
            </button>
          </div>
        )}
      </div>

      {/* 3. التظليل والشبكة الإحداثية */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => runAction({ kind: "toggle_shading" })}
          className={`min-h-[38px] px-3 rounded-xl text-[11px] font-black border cursor-pointer disabled:opacity-45 ${
            hasShading
              ? "bg-amber-600 border-amber-600 text-white"
              : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
          }`}
        >
          {hasShading ? "🎨 إزالة التظليل" : "🎨 تظليل المساحة"}
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => runAction({ kind: "toggle_grid" })}
          className={`min-h-[38px] px-3 rounded-xl text-[11px] font-black border cursor-pointer disabled:opacity-45 ${
            hasGrid
              ? "bg-[var(--hero-bg)] border-[var(--brand-gold)]/45 text-white"
              : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
          }`}
        >
          {hasGrid ? "⊞ إخفاء الشبكة الإحداثية" : "⊞ تشغيل الشبكة الإحداثية"}
        </button>
      </div>
    </div>
  );
}
