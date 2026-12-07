/**
 * @file calm-labeled-input-field.tsx
 * @description حقل إدخال نصي هادئ موحد بالهوية الكريمية والذهبية (تسمية واضحة + حقل بارتفاع لمس 44px).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import { PLATFORM_UI_SSOT } from "@/core/design-system/velvet-cream-surface-classes-ssot";

export const MODULE_ID_CALM_LABELED_INPUT_FIELD = "calm_labeled_input_field" as const;

export interface CalmLabeledInputFieldProps {
  readonly labelAr: string;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly placeholder?: string;
  readonly isLtr?: boolean;
  readonly inputType?: "text" | "url";
}

export default function CalmLabeledInputField({
  labelAr,
  value,
  onChange,
  placeholder,
  isLtr = false,
  inputType = "text",
}: CalmLabeledInputFieldProps) {
  return (
    <label className="block">
      <span className="block text-[11px] font-bold text-[var(--text-secondary)] mb-1.5">
        {labelAr}
      </span>
      <input
        type={inputType}
        dir={isLtr ? "ltr" : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={PLATFORM_UI_SSOT.input}
      />
    </label>
  );
}
