/**
 * @file egyptian-math-pocket-formulas-ssot.ts
 * @description ورقة القوانين السريعة (Pocket Formula Sheet) لكل صف في المنهج المصري (الابتدائي والإعدادي والثانوي).
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 195 سطراً).
 */

export const MODULE_ID_EGYPTIAN_MATH_POCKET_FORMULAS_SSOT =
  "egyptian_math_pocket_formulas_ssot" as const;

export interface PocketFormulaItem {
  readonly titleAr: string;
  readonly formulaText: string;
}

const GENERAL_FALLBACK_FORMULAS: readonly PocketFormulaItem[] = [
  { titleAr: "محيط ومساحة المستطيل", formulaText: "المحيط $= 2 \\times (\\text{الطول} + \\text{العرض})$ ، المساحة $= \\text{الطول} \\times \\text{العرض}$" },
  { titleAr: "محيط ومساحة المربع", formulaText: "المحيط $= 4 \\times s$ ، المساحة $= s^2$" },
  { titleAr: "مساحة المثلث", formulaText: "المساحة $= \\frac{1}{2} \\times \\text{القاعدة} \\times \\text{الارتفاع}$" },
];

const FORMULAS_BY_GRADE: Readonly<Record<string, readonly PocketFormulaItem[]>> = {
  "prim-3": [
    { titleAr: "محيط المربع", formulaText: "محيط المربع $= \\text{طول الضلع} \\times 4$" },
    { titleAr: "محيط المستطيل", formulaText: "محيط المستطيل $= (\\text{الطول} + \\text{العرض}) \\times 2$" },
    { titleAr: "مساحة المستطيل", formulaText: "مساحة المستطيل $= \\text{الطول} \\times \\text{العرض}$" },
  ],
  "prim-4": [
    { titleAr: "محيط ومساحة المربع", formulaText: "$P = 4s$ ، $A = s \\times s$" },
    { titleAr: "محيط ومساحة المستطيل", formulaText: "$P = 2(l + w)$ ، $A = l \\times w$" },
    { titleAr: "التحويلات الهندسية الأساسية", formulaText: "$1\\text{ م} = 100\\text{ سم}$ ، $1\\text{ كجم} = 1000\\text{ جم}$" },
  ],
  "prim-5": [
    { titleAr: "العلاقة بين (ع.م.أ) و (م.م.أ)", formulaText: "$a \\times b = \\text{GCF}(a,b) \\times \\text{LCM}(a,b)$" },
    { titleAr: "قوانين المثلث ومتوازي الأضلاع", formulaText: "مساحة المثلث $= \\frac{1}{2} b h$ ، مساحة المتوازي $= b h$" },
    { titleAr: "حجم متوازي المستطيلات", formulaText: "$V = l \\times w \\times h$" },
  ],
  "prim-6": [
    { titleAr: "النسبة المئوية", formulaText: "النسبة المئوية $= \\frac{\\text{الجزء}}{\\text{الكل}} \\times 100\\%$" },
    { titleAr: "حجم المكعب ومتوازي المستطيلات", formulaText: "حجم المكعب $= s^3$ ، حجم متوازي المستطيلات $= l \\times w \\times h$" },
    { titleAr: "مقاييس التشتت والمركز", formulaText: "المدى $= \\text{أكبر قيمة} - \\text{أصغر قيمة}$ ، الوسط $= \\frac{\\text{مجموع القيم}}{\\text{عددها}}$" },
  ],
  "prep-1": [
    { titleAr: "القوى والأسس الصحيحة", formulaText: "$a^m \\times a^n = a^{m+n}$ ، $\\frac{a^m}{a^n} = a^{m-n}$ ($a \\neq 0$)" },
    { titleAr: "زوايا المضلع المنتظم", formulaText: "مجموع الزوايا $= (n - 2) \\times 180^\\circ$ ، الزاوية الواحدة $= \\frac{(n-2)\\times 180^\\circ}{n}$" },
    { titleAr: "الاحتمال الأساسي", formulaText: "$P(A) = \\frac{n(A)}{n(S)}$ حيث $0 \\le P(A) \\le 1$" },
  ],
  "prep-2": [
    { titleAr: "الجذر التكعيبي والفترات", formulaText: "$\\sqrt[3]{a^3} = a$ ، انتبه لتغير علامة التباين عند الضرب أو القسمة في عدد سالب" },
    { titleAr: "الفرق بين مربعين ومكعبين", formulaText: "$a^2 - b^2 = (a-b)(a+b)$ ، $a^3 \\pm b^3 = (a\\pm b)(a^2 \\mp ab + b^2)$" },
    { titleAr: "متوسطات المثلث", formulaText: "نقطة تقاطع المتوسطات تقسم كلاً منها بنسبة $1:2$ من جهة القاعدة" },
  ],
  "prep-3": [
    { titleAr: "القانون العام للمعادلة التربيعية", formulaText: "$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$" },
    { titleAr: "ميل الخط المستقيم والبعد", formulaText: "$m = \\frac{y_2 - y_1}{x_2 - x_1}$ ، $d = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}$" },
    { titleAr: "النسب المثلثية الأساسية", formulaText: "$\\sin^2\\theta + \\cos^2\\theta = 1$ ، $\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta}$" },
    { titleAr: "الانحراف المعياري", formulaText: "$\\sigma = \\sqrt{\\frac{\\sum (x - \\bar{x})^2}{n}}$" },
  ],
  "sec-1": [
    { titleAr: "قانون الجيب وجيب التمام", formulaText: "$\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R$" },
    { titleAr: "الأعداد المركبة", formulaText: "$i^2 = -1$ ، $i^4 = 1$" },
    { titleAr: "ضرب المصفوفات والمحدد", formulaText: "$\\det\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} = ad - bc$" },
  ],
  "sec-2": [
    { titleAr: "اللوغاريتمات", formulaText: "$\\log_a(xy) = \\log_a x + \\log_a y$ ، $\\log_a(x^k) = k\\log_a x$" },
    { titleAr: "النهايات والمشتقة الأولى", formulaText: "$\\lim_{x\\to a}\\frac{x^n - a^n}{x - a} = n a^{n-1}$" },
    { titleAr: "المتتابعات الحسابية والهندسية", formulaText: "$T_n = a + (n-1)d$ ، $T_n = a r^{n-1}$" },
  ],
  "sec-3": [
    { titleAr: "التباديل والتوافيق", formulaText: "$^nP_r = \\frac{n!}{(n-r)!}$ ، $^nC_r = \\frac{n!}{r!(n-r)!}$" },
    { titleAr: "التفاضل والتكامل الأساسي", formulaText: "$\\frac{d}{dx}(e^{ax}) = a e^{ax}$ ، $\\int x^n dx = \\frac{x^{n+1}}{n+1} + C$" },
    { titleAr: "معادلة المماس والعمودي", formulaText: "$y - y_1 = m(x - x_1)$ حيث $m_{\\perp} = -\\frac{1}{m}$" },
  ],
};

export function getPocketFormulasForGradeSSOT(
  gradeId?: string
): readonly PocketFormulaItem[] {
  if (!gradeId) return GENERAL_FALLBACK_FORMULAS;
  return FORMULAS_BY_GRADE[gradeId] ?? GENERAL_FALLBACK_FORMULAS;
}
