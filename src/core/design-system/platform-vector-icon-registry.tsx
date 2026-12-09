"use client";

/**
 * @file platform-vector-icon-registry.tsx
 * @description السجل الموحد الحصري للأيقونات الخطية الاحترافية (SSOT) عبر `lucide-react`.
 * لا يضم أي خريطة إيموجي قديمة؛ تعتمد كافة التبويبات والبطاقات والأزرار على الأسماء الدلالية الموحدة فقط.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md).
 */

import {
  AlertTriangle,
  Archive,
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
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  Hash,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Monitor,
  Moon,
  Palette,
  PenTool,
  Pin,
  Plus,
  Printer,
  Rocket,
  School,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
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
  | "monitor"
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
  | "archive"
  | "folder"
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
  | "pin"
  | "hash"
  | "lightbulb"
  | "rocket"
  | "eye"
  | "tag"
  | "landmark"
  | "school"
  | "share";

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
  monitor: Monitor,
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
  archive: Archive,
  folder: FolderOpen,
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
  hash: Hash,
  lightbulb: Lightbulb,
  rocket: Rocket,
  eye: Eye,
  tag: Tag,
  landmark: Landmark,
  school: School,
  share: Share2,
};

export interface PlatformVectorIconProps {
  readonly name: PlatformVectorIconName | (string & {});
  readonly className?: string;
  readonly strokeWidth?: number;
}

export default function PlatformVectorIcon({
  name,
  className = "w-4 h-4",
  strokeWidth = 2,
}: PlatformVectorIconProps) {
  const normalizedKey = name.trim() as PlatformVectorIconName;
  const IconComp = ICON_COMPONENTS[normalizedKey];

  if (!IconComp) {
    return <span className="leading-none inline-flex items-center justify-center">{name}</span>;
  }

  return <IconComp className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
