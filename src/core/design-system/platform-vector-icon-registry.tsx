"use client";

/**
 * @file platform-vector-icon-registry.tsx
 * @description السجل الموحد للأيقونات الخطية الاحترافية (SSOT) عبر `lucide-react`.
 * يدعم الأسماء الدلالية الموحدة ويحوّل تلقائياً الرموز التعبيرية القديمة إلى أيقونات نظيفة متسقة السماكة.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import {
  AlertTriangle,
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Compass,
  Crown,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Moon,
  Palette,
  PenTool,
  Pin,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Video,
  Zap,
  type LucideProps,
} from "lucide-react";

export const MODULE_ID_PLATFORM_VECTOR_ICON_REGISTRY =
  "platform_vector_icon_registry" as const;

export type PlatformVectorIconName =
  | "dashboard"
  | "studio"
  | "library"
  | "assessments"
  | "settings"
  | "student"
  | "logout"
  | "sun"
  | "moon"
  | "crown"
  | "users"
  | "check"
  | "clock"
  | "printer"
  | "target"
  | "book"
  | "video"
  | "file"
  | "layers"
  | "award"
  | "zap"
  | "compass"
  | "download"
  | "cloud"
  | "shield"
  | "user"
  | "key"
  | "user-plus"
  | "sparkles"
  | "trending"
  | "plus"
  | "chevron-down"
  | "chevron-left"
  | "chevron-right"
  | "pen"
  | "palette"
  | "brain"
  | "alert"
  | "pin";

const LEGACY_EMOJI_TO_ICON_MAP: Record<string, PlatformVectorIconName> = {
  "📊": "dashboard",
  "⚡": "zap",
  "📐": "pen",
  "🎯": "target",
  "⚙️": "settings",
  "🎓": "student",
  "🚪": "logout",
  "👑": "crown",
  "🔑": "key",
  "📝": "pen",
  "📘": "book",
  "🎬": "video",
  "📄": "file",
  "📑": "layers",
  "🏆": "award",
  "🧭": "compass",
  "📥": "download",
  "☁️": "cloud",
  "🛡️": "shield",
  "👤": "user",
  "📈": "trending",
  "✨": "sparkles",
  "🎉": "sparkles",
  "🔐": "shield",
  "🎨": "palette",
  "🧠": "brain",
  "⚠️": "alert",
  "📌": "pin",
  "✅": "check",
};

const ICON_COMPONENTS: Record<PlatformVectorIconName, React.ComponentType<LucideProps>> = {
  dashboard: LayoutDashboard,
  studio: PenTool,
  library: BookOpen,
  assessments: Target,
  settings: Settings,
  student: GraduationCap,
  logout: LogOut,
  sun: Sun,
  moon: Moon,
  crown: Crown,
  users: Users,
  check: CheckCircle2,
  clock: Clock,
  printer: Printer,
  target: Target,
  book: BookOpen,
  video: Video,
  file: FileText,
  layers: FileSpreadsheet,
  award: Award,
  zap: Zap,
  compass: Compass,
  download: Download,
  cloud: Cloud,
  shield: ShieldCheck,
  user: User,
  key: KeyRound,
  "user-plus": UserPlus,
  sparkles: Sparkles,
  trending: TrendingUp,
  plus: Plus,
  "chevron-down": ChevronDown,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  pen: PenTool,
  palette: Palette,
  brain: Brain,
  alert: AlertTriangle,
  pin: Pin,
};

export interface PlatformVectorIconProps {
  readonly name: string;
  readonly className?: string;
  readonly strokeWidth?: number;
}

export default function PlatformVectorIcon({
  name,
  className = "w-4 h-4",
  strokeWidth = 2,
}: PlatformVectorIconProps) {
  const normalizedKey = (LEGACY_EMOJI_TO_ICON_MAP[name.trim()] ?? name.trim()) as PlatformVectorIconName;
  const IconComp = ICON_COMPONENTS[normalizedKey];

  if (!IconComp) {
    return <span className="leading-none inline-flex items-center justify-center">{name}</span>;
  }

  return <IconComp className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
