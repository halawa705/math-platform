/**
 * @file studio-geometry-lab-templates-catalog.ts
 * @description كتالوج القوالب الجاهزة لمعمل الأشكال: 18 قالباً للمرحلة الابتدائية + 8 للهندسة والمجسمات + 7 للإحصاء وخط الأعداد.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 220 سطراً).
 */

export const MODULE_ID_STUDIO_GEOMETRY_LAB_TEMPLATES_CATALOG =
  "studio_geometry_lab_templates_catalog" as const;

export type LabTemplateCategoryId = "primary" | "geometry" | "stats";

export interface LabCardSample {
  readonly id: string;
  readonly category: LabTemplateCategoryId;
  readonly labelAr: string;
  readonly cardText: string;
}

export const LAB_TEMPLATE_CATEGORIES: ReadonlyArray<{
  readonly id: LabTemplateCategoryId;
  readonly labelAr: string;
}> = [
  { id: "primary", labelAr: "🎒 نماذج الابتدائية (18)" },
  { id: "geometry", labelAr: "📐 هندسة ودوائر ومجسمات (14)" },
  { id: "stats", labelAr: "📊 إحصاء وفترات وفن (9)" },
];

export const STRUCTURED_LAB_TEMPLATES_CATALOG: readonly LabCardSample[] = [
  // 1) نماذج المرحلة الابتدائية (18)
  {
    id: "bar_model", category: "primary", labelAr: "نموذج شريطي",
    cardText: `[شكل: {"template":"bar_model","whole":50,"parts":[20,"؟"],"title":"النموذج الشريطي"}]`,
  },
  {
    id: "balance_scale", category: "primary", labelAr: "ميزان كفتين",
    cardText: `[شكل: {"template":"balance_scale","left":{"varCount":2,"varSymbol":"x","unitSquares":3},"right":{"constant":11},"title":"ميزان الكفتين"}]`,
  },
  {
    id: "value_table", category: "primary", labelAr: "جدول القيم",
    cardText: `[شكل: {"template":"value_table","xLabel":"x","yLabel":"y","xValues":[1,2,3,4],"yValues":[5,7,"؟",11],"title":"جدول القيم"}]`,
  },
  {
    id: "fraction_model", category: "primary", labelAr: "نموذج الكسور",
    cardText: `[شكل: {"template":"fraction_model","shape":"circle","numerator":3,"denominator":5,"title":"نموذج الكسر"}]`,
  },
  {
    id: "decimal_grid", category: "primary", labelAr: "شبكة المائة",
    cardText: `[شكل: {"template":"decimal_grid","mode":"hundred_grid","decimalValue":0.45,"title":"شبكة المائة العشرية"}]`,
  },
  {
    id: "area_model", category: "primary", labelAr: "مساحة المستطيل",
    cardText: `[شكل: {"template":"area_model","operation":"multiplication","topParts":[30,4],"leftParts":[20,6],"title":"نموذج المساحة للضرب"}]`,
  },
  {
    id: "partial_quotients", category: "primary", labelAr: "قسمة بالتجزئة",
    cardText: `[شكل: {"template":"partial_quotients","dividend":486,"divisor":4,"steps":[{"partialQuotient":100,"subtracted":400,"remainderAfter":86},{"partialQuotient":20,"subtracted":80,"remainderAfter":6},{"partialQuotient":1,"subtracted":4,"remainderAfter":2}],"finalRemainder":2}]`,
  },
  {
    id: "factor_tree", category: "primary", labelAr: "شجرة العوامل",
    cardText: `[شكل: {"template":"factor_tree","number":36,"title":"شجرة العوامل الأولية"}]`,
  },
  {
    id: "number_sets_venn", category: "primary", labelAr: "مخطط فن",
    cardText: `[شكل: {"template":"number_sets_venn","leftLabel":"عوامل 12","rightLabel":"عوامل 18","leftOnly":[4,12],"both":[1,2,3,6],"rightOnly":[9,18]}]`,
  },
  {
    id: "place_value_table", category: "primary", labelAr: "القيمة المكانية",
    cardText: `[شكل: {"template":"place_value_table","number":"3456.78","title":"جدول القيمة المكانية"}]`,
  },
  {
    id: "dot_array", category: "primary", labelAr: "مصفوفة النقاط",
    cardText: `[شكل: {"template":"dot_array","rows":3,"cols":7,"splitCols":[5,2]}]`,
  },
  {
    id: "midpoint_rounding", category: "primary", labelAr: "نقطة المنتصف",
    cardText: `[شكل: {"template":"midpoint_rounding","lowerBound":4000,"targetValue":4700,"upperBound":5000}]`,
  },
  {
    id: "analog_clock", category: "primary", labelAr: "الساعة",
    cardText: `[شكل: {"template":"analog_clock","hour":3,"minute":25,"title":"الساعة التناظرية"}]`,
  },
  {
    id: "elapsed_time_line", category: "primary", labelAr: "الوقت المنقضي",
    cardText: `[شكل: {"template":"elapsed_time_line","startTime":"3:15","endTime":"5:45","startPeriodAr":"عصراً","endPeriodAr":"مساءً"}]`,
  },
  {
    id: "area_grid", category: "primary", labelAr: "شبكة المساحة",
    cardText: `[شكل: {"template":"area_grid","rows":4,"cols":6,"title":"الشبكة التربيعية"}]`,
  },
  {
    id: "protractor_angle", category: "primary", labelAr: "المنقلة والزوايا",
    cardText: `[شكل: {"template":"protractor_angle","angleDeg":65,"startDeg":0,"showMeasurement":false,"vertexLabel":"B","arm1Label":"A","arm2Label":"C"}]`,
  },
  {
    id: "ruler_measurement", category: "primary", labelAr: "المسطرة المدرجة",
    cardText: `[شكل: {"template":"ruler_measurement","maxCm":10,"startCm":1,"endCm":6.5,"showLengthLabel":false,"unit":"سم"}]`,
  },
  {
    id: "meter_tape_measure", category: "primary", labelAr: "مقياس المتر بالسهم",
    cardText: `[شكل: {"template":"meter_tape_measure","meters":7,"cm":98,"showAnswerLabel":false}]`,
  },
  {
    id: "stopwatch_timer", category: "primary", labelAr: "ساعة الإيقاف",
    cardText: `[شكل: {"template":"stopwatch_timer","mode":"analog","seconds":35}]`,
  },
  {
    id: "distance_route_map", category: "primary", labelAr: "خريطة المسافة",
    cardText: `[شكل: {"template":"distance_route_map","startLabel":"البيت","endLabel":"المدرسة","leg1Label":"470 م","leg2Label":"640 م","directLabel":"810 م"}]`,
  },
  {
    id: "tally_chart", category: "primary", labelAr: "جدول علامات العد",
    cardText: `[شكل: {"template":"tally_chart","rows":[{"label":"الرياضيات","count":7},{"label":"اللغة العربية","count":4},{"label":"اكتشف","count":3}],"includeEmptyCountTable":true}]`,
  },
  {
    id: "blank_bar_chart_grid", category: "primary", labelAr: "شبكة أعمدة فارغة",
    cardText: `[شكل: {"template":"blank_bar_chart_grid","categories":["دجاج","بيتزا","أسماك","أخرى"],"maxScale":10}]`,
  },
  {
    id: "large_number_line_arrows", category: "primary", labelAr: "خط الأعداد الكبيرة",
    cardText: `[شكل: {"template":"large_number_line_arrows","start":20000,"end":40000,"ticksCount":20,"pointers":[{"label":"(أ)","tickIndex":2},{"label":"(ب)","tickIndex":9}]}]`,
  },
  {
    id: "solid_net", category: "primary", labelAr: "شبكة مجسم",
    cardText: `[شكل: {"template":"solid_net","solid":"cuboid","length":6,"width":4,"height":3,"unit":"سم"}]`,
  },

  // 2) الهندسة المستوية والمركبة والمجسمات (8)
  {
    id: "right_tri", category: "geometry", labelAr: "مثلث قائم",
    cardText: `[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"asked":"AC"}]`,
  },
  {
    id: "composite_thales", category: "geometry", labelAr: "مركب (طاليس)",
    cardText: `[شكل: {"template":"geometry_scene","points":{"A":[3,6],"B":[0,0],"C":[6,0]},"constructions":[{"op":"midpoint","id":"D","from":"A","to":"B"},{"op":"midpoint","id":"E","from":"A","to":"C"}],"segments":[{"from":"A","to":"B"},{"from":"B","to":"C","label":"12","parallel":1},{"from":"A","to":"C"},{"from":"D","to":"E","label":"؟","parallel":1}],"polygons":[["A","B","C"]]}]`,
  },
  {
    id: "quad_trapezoid", category: "geometry", labelAr: "شبه منحرف",
    cardText: `[شكل: {"template":"geometry_scene","points":{"A":[3,4],"D":[7,4],"B":[0,0],"C":[10,0]},"segments":[{"from":"A","to":"D","label":"4 سم"},{"from":"A","to":"B","label":"5 سم"},{"from":"D","to":"C","label":"5 سم"},{"from":"B","to":"C","label":"10 سم"}],"polygons":[["A","D","C","B"]]}]`,
  },
  {
    id: "circle_tangents", category: "geometry", labelAr: "دائرة ومماسان",
    cardText: `[شكل: {"template":"geometry_scene","points":{"M":[0,0],"P":[8,0]},"constructions":[{"op":"tangent_points","ids":["A","B"],"from":"P","center":"M","radius":4}],"circles":[{"center":"M","radius":4}],"segments":[{"from":"P","to":"A","label":"؟"},{"from":"P","to":"B","label":"8"},{"from":"M","to":"A"}],"angles":[{"vertex":"A","arm1":"M","arm2":"P","right":true}]}]`,
  },
  {
    id: "parallel", category: "geometry", labelAr: "توازٍ وقاطع",
    cardText: `[شكل: {"template":"parallel_transversal","givenAngleDeg":65}]`,
  },
  {
    id: "poly_reg", category: "geometry", labelAr: "مضلع منتظم",
    cardText: `[شكل: {"template":"polygon_regular","sidesCount":5,"vertices":["A","B","C","D","E"],"sideLength":"6 سم"}]`,
  },
  {
    id: "grid_poly", category: "geometry", labelAr: "شبكة إحداثية",
    cardText: `[شكل: {"template":"geometry_scene","points":{"A":[1,1],"B":[4,1],"C":[2,4]},"grid":true,"polygons":[["A","B","C"]]}]`,
  },
  {
    id: "solid_3d", category: "geometry", labelAr: "مجسم 3D",
    cardText: `[شكل: {"template":"solid_3d","solid":"cuboid","dimensions":{"length":"8 سم","width":"4 سم","height":"5 سم"}}]`,
  },
  {
    id: "two_circles_intersecting", category: "geometry", labelAr: "دائرتان متقاطعتان",
    cardText: `[شكل: {"template":"two_circles","relation":"intersecting","center1":"M","center2":"N","drawCommonChord":true,"chordMidpointLabel":"C","intersectionPoints":["A","B"]}]`,
  },
  {
    id: "circle_ext_tangents", category: "geometry", labelAr: "دائرة ومماسان (قالب)",
    cardText: `[شكل: {"template":"circle","center":"M","externalTangents":{"point":"P","touchPoints":["A","B"],"tangentLengthLabel":"12 سم","drawRadii":true}}]`,
  },
  {
    id: "paired_congruent", category: "geometry", labelAr: "تطابق وتشابه",
    cardText: `[شكل: {"template":"paired_polygons","mode":"similar","shape":"triangle","leftVertices":["A","B","C"],"rightVertices":["D","E","F"],"rightAtLeft":"B","rightAtRight":"E","scaleRatio":0.5,"leftSides":{"AB":"6 سم","BC":"8 سم"},"rightSides":{"DE":"3 سم","EF":"؟"}}]`,
  },
  {
    id: "dilation_center", category: "geometry", labelAr: "تمدد هندسي",
    cardText: `[شكل: {"template":"dilation_figure","center":"C","scaleFactor":2,"originalVertices":["A","B","D"],"originalSides":{"AB":"4 سم"},"imageSides":{"A'B'":"؟"}}]`,
  },
  {
    id: "parallel_zigzag", category: "geometry", labelAr: "توازي M متعرج",
    cardText: `[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"42°","bottomAngle":"38°","middleAngle":"؟","drawMiddleParallel":true}]`,
  },
  {
    id: "pythagoras_squares", category: "geometry", labelAr: "مربعات فيثاغورس",
    cardText: `[شكل: {"template":"pythagoras_squares","vertices":["A","B","C"],"areaLabels":{"AB":"9 سم²","BC":"16 سم²","AC":"؟"}}]`,
  },

  // 3) الإحصاء وخط الأعداد وأشكال فن (9)
  {
    id: "bar_chart", category: "stats", labelAr: "أعمدة بيانية",
    cardText: `[شكل: {"template":"bar_chart","categories":["السبت","الأحد","الاثنين","الثلاثاء"],"values":[12,18,15,20],"title":"المبيعات اليومية"}]`,
  },
  {
    id: "histogram", category: "stats", labelAr: "مدرج تكراري",
    cardText: `[شكل: {"template":"histogram","bins":[{"label":"10-","frequency":4},{"label":"20-","frequency":9},{"label":"30-","frequency":6},{"label":"40-","frequency":3}],"title":"المدرج التكراري"}]`,
  },
  {
    id: "box_plot", category: "stats", labelAr: "مخطط الصندوق",
    cardText: `[شكل: {"template":"box_plot","min":10,"q1":18,"median":25,"q3":32,"max":42,"title":"مخطط الصندوق"}]`,
  },
  {
    id: "dot_plot", category: "stats", labelAr: "تمثيل بالنقاط",
    cardText: `[شكل: {"template":"dot_plot","counts":{"2":3,"3":5,"4":2,"5":4},"title":"التمثيل بالنقاط"}]`,
  },
  {
    id: "pie_chart", category: "stats", labelAr: "قطاعات دائرية",
    cardText: `[شكل: {"template":"pie_chart","slices":[{"label":"رياضيات","value":40},{"label":"علوم","value":25},{"label":"عربي","value":35}],"title":"توزيع الدرجات"}]`,
  },
  {
    id: "stem_and_leaf", category: "stats", labelAr: "الساق والأوراق",
    cardText: `[شكل: {"template":"stem_and_leaf","rows":[{"stem":1,"leaves":[2,5,8]},{"stem":2,"leaves":[0,4,4,9]},{"stem":3,"leaves":[1,6]}],"key":"2|4 = 24","title":"الساق والأوراق"}]`,
  },
  {
    id: "number_line", category: "stats", labelAr: "فترتان وخط أعداد",
    cardText: `[شكل: {"template":"number_line","min":-4,"max":6,"step":1,"intervals":[{"from":-2,"to":3,"fromClosed":true,"toClosed":false},{"from":1,"to":5,"fromClosed":true,"toClosed":true}],"title":"العمليات على الفترات"}]`,
  },
  {
    id: "venn_diagram", category: "stats", labelAr: "مخطط فن",
    cardText: `[شكل: {"template":"venn_diagram","setsCount":2,"relation":"intersecting","setLabels":["X","Y"],"shade":"intersection","regions":{"leftOnly":"1, 3","both":"2, 4","rightOnly":"5, 7"}}]`,
  },
  {
    id: "ogive_asc", category: "stats", labelAr: "منحنى متجمع صاعد",
    cardText: `[شكل: {"template":"frequency_polygon","mode":"ogive_asc","medianLookup":true,"labels":"10-,20-,30-,40-","values":"4,10,16,10","title":"المنحنى المتجمع الصاعد"}]`,
  },
];
