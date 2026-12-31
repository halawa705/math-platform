/**
 * @file notebooklm-figure-schema-reference-generator.ts
 * @description مولّد ملف «مرجع صيغ الرسوم الهندسية والبيانية فقط» القابل للرفع كمصدر ثابت داخل NotebookLM:
 * يحتوي على تعليمات حظر صارمة تمنع اقتباس أي مسألة أو رقم منه، ويقدم الصيغة المضمونة لكل قالب وإنشاء هندسي.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 240 سطراً).
 */

export const MODULE_ID_NOTEBOOKLM_FIGURE_SCHEMA_REFERENCE_GENERATOR =
  "notebooklm_figure_schema_reference_generator" as const;

export const NOTEBOOKLM_SCHEMA_REFERENCE_FILENAME =
  "مرجع-صيغ-الرسوم-الهندسية-والبيانية-فقط-لا-تقتبس-منه-مسائل.md" as const;

export function buildNotebookLMFigureSchemaReferenceMarkdown(): string {
  return `# مرجع صيغ بطاقات الرسوم الهندسية والبيانية لمنصة الرياضيات
> ⚠️ **تعليمات إلزامية صارمة (SYSTEM TECHNICAL DICTIONARY ONLY — ZERO CONTENT QUOTING):**
> 1. **هذا الملف مرجع تقني لصيغ كتابة بطاقات \`[شكل: {...}]\` فقط، وليس مصدر منهج أو مسائل.**
> 2. **يُمنع منعاً باتاً اقتباس أي مسألة أو رقم أو مثال أو اسم مضلع من هذا الملف**؛ يجب أخذ كل المسائل والأفكار والأرقام حصراً من مصادر المنهج الأخرى المرفوعة في الدفتر.
> 3. استبدل القيم والأسماء في القالب بما يطابق مسألة كتاب المنهج فقط.
> 4. **قواعد ذهبية لعدم تلف البيانات أثناء النسخ:**
>    - للرسوم الإحصائية: استخدم الصيغة النصية المحمية \`"labels":"أ،ب","values":"10,20"\` و\`"stems":"1|2,5;2|0,4"\` و\`"counts":"2:3,4:5"\`.
>    - لـ \`geometry_scene\` والأشكال الهندسية المركّبة: **لا تكتب أو تخمّن إحداثيات \`points\` نهائياً** (إلا في أسئلة المستوى الإحداثي \`cartesian_graph\` أو \`grid:true\`)! اكتب فقط \`"base"\` (مثل \`"triangle"\` أو \`"square"\` أو \`"circle"\`) أو \`"polygons"\` مع \`"constructions"\` والقطع (\`segments\`) والتساوي (\`equal_sides\`) والتوازي (\`parallel\`) والزوايا (\`angles\`)، والمنصة تحسب الإحداثيات تلقائياً وفق المعطيات المذكورة دون اختراع أبعاد أو زوايا ناقصة.
>    - **ممنوع اختراع معطى رقمي:** إذا لم تذكر المسألة قياس زاوية أو طول ضلع، لا تكتب له رقماً افتراضياً في البطاقة؛ اتركه غير معطى أو بعلامة \`؟\`.
>    - **إلزامية اكتمال الشكل:** إذا احتوى المثلث أو الرباعي أو المضلع المنتظم على نقاط أو قطع أو أعمدة أو منصفات أو أشكال ملحقة إضافية (مثل عمود داخل مربع، منصفات زوايا متقاطعة، أو شكل ملحق بسداسي/خماسي)، **يُمنع** استخدام قالب فارغ (\`triangle\` / \`quadrilateral\` / \`polygon_regular\`)؛ يجب استخدام \`geometry_scene\` مع ذكر جميع النقاط والقطع (\`segments\`) والتساوي (\`equal_sides\`) والتوازي (\`parallel\`) والزوايا المعطاة.
>    - للدوائر (\`circle\` و\`two_circles\`): التزم بالرموز الإنجليزية (\`M, N, A, B, C, D, P\`).
>    - ممنوع كتابة \`[شكل: null]\` بسبب صعوبة الإحداثيات؛ لا يُكتب إلا إذا كان الشكل خارج جميع القوالب التالية تماماً.
>    - لخط الأعداد (\`number_line\`) في الفترات غير المنتهية ($\\infty$ أو $-\\infty$): **احذف** \`"to"\` عند $+\\infty$ واحذف \`"from"\` عند $-\\infty$ (أو ضع القيمة \`null\`) ليرسم المحرك سهماً ممتداً للما لا نهاية بدلاً من دائرة مغلقة.
>    - في أسئلة المتوسطات والتطابق: لا تكتب تصحيحات ذاتية أو عبارة «؟ لا، بل...» داخل نص السؤال، ولا تضع \`[شكل: {...}]\` داخل \`خطوات الحل\` إلا عند طلب تمثيل بياني أو جدول تكراري في الحل.
>    - **حظر التناقض الهندسي:** يُمنع وضع نقاط على استقامة واحدة (مثل \`D, A, E, C\`) مع إعلان توازي ضلع يمر بإحداها (\`AB // DE\`) لأن ذلك ينهي المثلث.
>    - **حظر التكرار بين الاختر والمقالي:** يُمنع تماماً تكرار نفس المسألة أو المعادلة أو الرسم بين قسم «اختر» وقسم «المقالي».

---

## 1. الهندسة المستوية الأساسية والمتوسطات وفيثاغورس وإقليدس
- **مثلث قائم / فيثاغورس / نسب مثلثية (\`triangle\`):**
  \`[شكل: {"template":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"},"angles":{"C":"35°"},"asked":"AC"}]\`
- **مثلث متساوي الساقين / متوسطات / نقطة تقاطع المتوسطات / عمود / منصف (\`triangle\`):**
  \`[شكل: {"template":"triangle","vertices":["A","B","C"],"equalSides":["AB","AC"],"medians":[["B","E"],["C","F"]],"centroid":"M","midpoints":{"BC":"D"},"asked":"AM"}]\`
- **تشابه طاليس داخل مثلث بضلعين متوازيين (\`triangle\`):**
  \`[شكل: {"template":"triangle","vertices":["A","B","C"],"parallelCut":["D","E"],"sides":{"AD":"4 سم","DB":"2 سم","DE":"6 سم"},"asked":"BC"}]\`
- **مربعات فيثاغورس على أضلاع المثلث القائم (\`pythagoras_squares\`):**
  \`[شكل: {"template":"pythagoras_squares","vertices":["A","B","C"],"areaLabels":{"AB":"9 سم²","BC":"16 سم²","AC":"؟"}}]\`
- **رباعي بأنواعه (\`quadrilateral\`: \`rectangle\` | \`square\` | \`rhombus\` | \`parallelogram\` | \`trapezoid\` | \`general\`):**
  \`[شكل: {"template":"quadrilateral","subtype":"parallelogram","vertices":["A","B","C","D"],"diagonals":true,"intersection":"M","angles":{"A":"70°"},"sides":{"AB":"5 سم"},"asked":"∠C"}]\`
  لشبه المنحرف القائم حدّد القاعدتين المتوازيتين والزاوية القائمة: \`[شكل: {"template":"quadrilateral","subtype":"trapezoid","vertices":["A","B","C","D"],"parallel":[["AD","BC"]],"sides":{"AB":"3 سم","AD":"6 سم","BC":"10 سم"},"angles":{"B":"90°"}}]\`

## 2. التوازي والتطابق والتشابه والتمدد والمضلعات
- **مستقيمان متوازيان وقاطع أو 3–4 متوازيات وقاطعان (\`parallel_transversal\`):**
  \`[شكل: {"template":"parallel_transversal","lines":["AB","CD"],"transversal":"EF","givenAngleDeg":65,"angleLabels":{"1":"65°","2":"؟"}}]\`
  \`[شكل: {"template":"parallel_transversal","lines":["AB","CD","EF","XY"],"transversals":{"t1":["A","C","E","X"],"t2":["B","D","F","Y"]},"equal_segments":[["AC","CE","EX"]],"labels":{"BD":"5 سم","DF":"؟"}}]\`
- **التوازي المتعرج حرف M أو W بين متوازيين (\`parallel_zigzag\`):**
  \`[شكل: {"template":"parallel_zigzag","topLabels":["A","B"],"bottomLabels":["C","D"],"middleVertex":"E","topAngle":"40°","bottomAngle":"35°","middleAngle":"؟","drawMiddleParallel":true}]\`
- **شكلان متطابقان أو متشابهان جنباً إلى جنب (\`paired_polygons\`):**
  \`[شكل: {"template":"paired_polygons","mode":"congruent","shape":"triangle","leftVertices":["A","B","C"],"rightVertices":["D","E","F"],"matchingSideTicks":[["AB","DE"],["BC","EF"]],"leftAngles":{"B":"50°"},"rightAngles":{"E":"؟"}}]\`
  \`[شكل: {"template":"paired_polygons","mode":"similar","shape":"quadrilateral","quadSubtype":"trapezoid","leftVertices":["A","B","C","D"],"rightVertices":["E","F","G","H"],"leftSides":{"AB":"6 سم","BC":"12 سم"},"rightSides":{"EF":"4 سم","FG":"؟"}}]\`
- **التمدد الهندسي من مركز (\`dilation_figure\`):**
  \`[شكل: {"template":"dilation_figure","center":"C","centerMode":"external","scaleFactor":2,"originalVertices":["A","B","D"],"originalSides":{"AB":"4 سم"},"imageSides":{"A'B'":"؟"},"rayLabels":{"CA":"3 سم","CA'":"6 سم"}}]\`
  (إذا كان مركز التمدد أحد رؤوس المضلع نفسه، اجعل \`"centerMode":"shared_vertex"\` وأدرج المركز داخل \`originalVertices\` و\`imageVertices\` مثل \`["C","D","A","B"]\` و\`["C","D'","A'","B'"]\`).
- **مضلع منتظم وزواياه أو امتداداته (\`polygon_regular\`):**
  \`[شكل: {"template":"polygon_regular","sidesCount":6,"vertices":["A","B","C","D","E","F"],"sideLength":"5 سم","asked":"قياس الزاوية الداخلة"}]\`

## 3. الدائرة الواحدة والدائرتان (بالرموز الإنجليزية M, N, A, B, C, D, P)
- **دائرة واحدة — عمود من المركز على وتر، أقطار، مماسان من نقطة خارجية، قاطعان، رباعي دائري:**
  \`[شكل: {"template":"circle","center":"M","radius":"5 سم","chords":[["A","B","8 سم"]],"perpToChords":[{"chord":["A","B"],"foot":"D","lengthLabel":"3 سم","equalHalfTicks":true}],"asked":"AB"}]\`
  \`[شكل: {"template":"circle","center":"M","externalTangents":{"point":"P","touchPoints":["A","B"],"tangentLengthLabel":"12 سم","drawRadii":true,"drawCenterLine":true,"apexAngleLabel":"50°"}}]\`
  \`[شكل: {"template":"circle","center":"M","inscribedPolygon":{"vertices":["A","B","C","D"],"angles":{"A":"75°","C":"؟"},"diagonals":true,"exteriorRay":{"from":"A","through":"D","tip":"E","angleLabel":"105°"}}}]\`
  \`[شكل: {"template":"circle","center":"M","chords":[["A","B","8 سم"],["C","D","6 سم"]],"chordIntersectionLabel":"E"}]\`
  \`[شكل: {"template":"circle","center":"M","secants":[{"externalPoint":"P","nearPoint":"A","farPoint":"B","externalLength":"4 سم","chordLength":"5 سم"}],"tangents":[{"from":"P","to":"C","length":"؟"}]}]\`
- **القطاع الدائري والقطعة الدائرية والحلقة الدائرية (\`circular_sector\`: \`sector\` | \`segment\` | \`annulus\`):**
  \`[شكل: {"template":"circular_sector","mode":"sector","radius":7,"radiusLabel":"7 سم","angleDeg":120,"angleLabel":"120°","arcLabel":"؟"}]\`
  \`[شكل: {"template":"circular_sector","mode":"segment","radius":10,"angleDeg":90,"chordLabel":"AB"}]\`
  \`[شكل: {"template":"circular_sector","mode":"annulus","radius":10,"innerRadius":6,"radiusLabel":"10 سم","innerRadiusLabel":"6 سم"}]\`
- **دائرتان (\`two_circles\` — جميع الحالات الـ 6 + التماس والوتر المشترك والاتحاد والتقاطع):**
  - متباعدتان (\`disjoint_external\`): \`[شكل: {"template":"two_circles","relation":"disjoint_external","center1":"M","center2":"N","radius1":3,"radius2":2,"centersDistanceLabel":"8 سم"}]\`
  - متماستان من الخارج (\`tangent_external\`): \`[شكل: {"template":"two_circles","relation":"tangent_external","center1":"M","center2":"N","radius1":3.5,"radius2":2.5,"tangencyPoint":"A","commonTangents":[{"kind":"at_tangency"}]}]\`
  - متقاطعتان مع الوتر المشترك وخط المركزين (\`intersecting\`): \`[شكل: {"template":"two_circles","relation":"intersecting","center1":"M","center2":"N","intersectionPoints":["A","B"],"drawCommonChord":true,"chordMidpointLabel":"C","drawLineOfCenters":true}]\`
  - متماستان من الداخل (\`tangent_internal\`): \`[شكل: {"template":"two_circles","relation":"tangent_internal","center1":"M","center2":"N","radius1":4,"radius2":2,"tangencyPoint":"A"}]\`
  - متداخلتان (\`disjoint_internal\`): \`[شكل: {"template":"two_circles","relation":"disjoint_internal","center1":"M","center2":"N","radius1":4,"radius2":1.8}]\`
  - متحدتا المركز (\`concentric\`): \`[شكل: {"template":"two_circles","relation":"concentric","center1":"M","radius1":4,"radius2":2.2}]\`
  - تظليل التقاطع أو الاتحاد: أضف \`"shade":"intersection"\` أو \`"shade":"union"\` أو \`"shade":"circle1_only"\`.

## 4. الأشكال المركبة والمجسمات (\`geometry_scene\` بلا إحداثيات + \`constructions\` + \`solid_3d\`)
- **أشكال مركبة بالأساس الهندسي والإنشاءات الحتمية (\`base\` / \`polygons\` + \`constructions\` — بدون أي \`points\`):**
  الأوامر المعتمدة: \`midpoint\` | \`point_on_segment\` | \`foot_perpendicular\` | \`perp_offset\` | \`parallel_point\` (\`origin\`, \`vecFrom\`, \`vecTo\`, \`scale\`) | \`intersect_lines\` | \`tangent_points\` | \`bisector_point\` | \`extend_ray\` (\`from\`, \`through\`, \`scale\` أو \`distance\`).
  - مثال إقليدس (مثلث قائم مع مسقط عمود ومنتصف — بدون إحداثيات):
    \`[شكل: {"template":"geometry_scene","base":{"shape":"triangle","vertices":["A","B","C"],"rightAt":"B","sides":{"AB":"6 سم","BC":"8 سم"}},"constructions":[{"op":"foot_perpendicular","id":"D","from":"B","line":["A","C"]},{"op":"midpoint","id":"E","from":"B","to":"C"}],"segments":[{"from":"B","to":"D","label":"؟"}],"angles":[{"vertex":"D","arm1":"B","arm2":"C","right":true}]}]\`
  - مثال مثلثين متطابقين (مرادف \`geometry_points\` مقبول كاسم بديل لـ \`geometry_scene\`):
    \`[شكل: {"template":"geometry_scene","polygons":[["A","B","C"],["A","C","D"]],"equal_sides":[["AB","AD"],["BC","DC"]],"angles":[{"vertex":"B","arm1":"A","arm2":"C","label":"70°"}]}]\`
- **مجسم ثلاثي الأبعاد (\`solid_3d\`: \`cube\` | \`cuboid\` | \`cylinder\` | \`cone\` | \`pyramid\` | \`triangular_pyramid\` | \`prism\` | \`sphere\` | \`hemisphere\`):**
  \`[شكل: {"template":"solid_3d","solid":"cylinder","dimensions":{"radius":"7 سم","height":"10 سم"}}]\`
  \`[شكل: {"template":"solid_3d","solid":"hemisphere","dimensions":{"radius":"6 سم"}}]\`
- **الأشكال المستطيلة المركبة للابتدائي و1ع (\`composite_rectilinear\`: \`L\` | \`T\` | \`U\` | \`stepped\` | \`frame\`):**
  \`[شكل: {"template":"composite_rectilinear","shapeKind":"L","outerWidth":10,"outerHeight":8,"cutWidth":4,"cutHeight":3,"showCutLine":true}]\`
- **المتجهات والقطعة الموجهة لـ1ث (\`vector_diagram\`):**
  \`[شكل: {"template":"vector_diagram","showGrid":true,"vectors":[{"from":[0,0],"to":[3,4],"label":"A","color":"accent"}],"polarAngle":{"deg":53,"label":"θ"}}]\`
- **مناطق حل المتباينات والبرمجة الخطية لـ1ث (\`linear_programming_region\`):**
  \`[شكل: {"template":"linear_programming_region","nonNegativeOnly":true,"inequalities":[{"a":1,"b":1,"op":"<=","c":6,"label":"x+y≤6"},{"a":2,"b":1,"op":"<=","c":8,"label":"2x+y≤8"}]}]\`

## 5. الدوال، خط الأعداد والفترات، المجموعات (فن)، والإحصاء
- **المستوى الإحداثي والدوال وميل المستقيم وزاوية الميل (\`cartesian_graph\`):**
  \`[شكل: {"template":"cartesian_graph","xMin":-4,"xMax":4,"yMin":-4,"yMax":6,"functions":[{"kind":"quadratic","a":1,"b":-2,"c":-3,"label":"f(x)=x²-2x-3"}],"inclinationAngle":{"degrees":60,"label":"θ"},"projections":[{"point":[3,2],"label":"A","axis":"x","footLabel":"A'"}]}]\`
  \`[شكل: {"template":"cartesian_graph","xMin":0,"xMax":5,"yMin":0,"yMax":500,"xStep":1,"yStep":100,"xLabel":"t","yLabel":"d","functions":[{"kind":"linear","a":100,"b":0}]}]\`
- **خط الأعداد والعمليات على الفترات (\`number_line\`):**
  \`[شكل: {"template":"number_line","min":-4,"max":6,"step":1,"intervals":[{"from":-2,"to":4,"fromClosed":true,"toClosed":false},{"from":1,"fromClosed":false}]}]\`
- **مخطط فن للمجموعات (\`venn_diagram\`):**
  \`[شكل: {"template":"venn_diagram","setsCount":2,"relation":"intersecting","setLabels":["X","Y"],"shade":"intersection","regions":{"leftOnly":"1, 3","both":"2, 4","rightOnly":"5, 7"}}]\`
- **الرسوم الإحصائية المحمية من تلف النسخ (قوائم نصية مسطحة فقط):**
  - الأعمدة (\`bar_chart\`): \`[شكل: {"template":"bar_chart","labels":"السبت،الأحد،الاثنين","values":"12,18,15","title":"التكرار"}]\`
  - القطاعات الدائرية (\`pie_chart\`): \`[شكل: {"template":"pie_chart","labels":"رياضيات،علوم،عربي","values":"40,25,35"}]\`
  - المدرج التكراري وتقدير المنوال (\`histogram\`): \`[شكل: {"template":"histogram","labels":"10-,20-,30-,40-","values":"4,9,6,3","showModeCross":true}]\`
  - المضلع والمنحنى التكراري والمتجمع الصاعد (\`frequency_polygon\`): \`[شكل: {"template":"frequency_polygon","mode":"ogive_asc","medianLookup":true,"labels":"10-,20-,30-,40-","values":"4,10,16,10"}]\`
  - النقاط (\`dot_plot\`): \`[شكل: {"template":"dot_plot","counts":"10:2,11:4,12:1"}]\`
  - الساق والأوراق (\`stem_and_leaf\`): \`[شكل: {"template":"stem_and_leaf","stems":"1|2,5;2|0,4,4;3|1","key":"2|4 = 24"}]\`
  - الصندوق والطرفين (\`box_plot\`): \`[شكل: {"template":"box_plot","min":10,"q1":15,"median":25,"q3":32,"max":40}]\` (وللمجهول أضف \`"q3Label":"k"\`، ولمقارنة مجموعتين أضف \`"label":"العلوم","series2":{"label":"الرياضيات","min":4,"q1":8,"median":14,"q3":22,"max":28}\`)
  - الجدول التكراري (\`frequency_table\`): \`[شكل: {"template":"frequency_table","headers":["الفئة","التكرار"],"rows":[["10-",5],["20-",8]],"total":25}]\` (\`"total"\` اختيارية عند وجود تكرار مجهول مثل \`k\` أو \`a,b\`)

## 6. قوالب المرحلة الابتدائية (24 قالباً معتمداً)
- \`bar_model\` | \`balance_scale\` | \`value_table\` | \`fraction_model\` | \`decimal_grid\` | \`area_model\` | \`partial_quotients\` | \`factor_tree\` | \`number_sets_venn\` | \`place_value_table\` | \`dot_array\` | \`midpoint_rounding\` | \`analog_clock\` | \`stopwatch_timer\` | \`elapsed_time_line\` | \`area_grid\` | \`protractor_angle\` | \`ruler_measurement\` | \`meter_tape_measure\` | \`distance_route_map\` | \`tally_chart\` | \`blank_bar_chart_grid\` | \`large_number_line_arrows\` | \`solid_net\`.
- **شريط قياس المتر بالسهم (\`meter_tape_measure\`):** \`[شكل: {"template":"meter_tape_measure","meters":4,"cm":95}]\` (قبل \`5 م\`) أو \`{"meters":4,"cm":25}\` (بعد \`4 م\`).
- **ساعة الإيقاف (\`stopwatch_timer\`):** \`[شكل: {"template":"stopwatch_timer","mode":"analog","seconds":35}]\` أو \`{"mode":"digital","minutes":0,"seconds":55}\`.
- **خريطة المسافة وأقصر مسافة (\`distance_route_map\`):** \`[شكل: {"template":"distance_route_map","startLabel":"البيت","endLabel":"المدرسة","leg1Label":"470 م","leg2Label":"640 م","directLabel":"810 م"}]\`.
- **جدول علامات العدّ (\`tally_chart\`):** \`[شكل: {"template":"tally_chart","rows":[{"label":"الرياضيات","count":7},{"label":"العلوم","count":5}],"includeEmptyCountTable":true}]\`.
- **شبكة الأعمدة البيانية الفارغة (\`blank_bar_chart_grid\`):** \`[شكل: {"template":"blank_bar_chart_grid","categories":["دجاج","بيتزا","أسماك","أخرى"],"maxScale":10}]\`.
- **خط الأعداد الكبيرة بأسهم (\`large_number_line_arrows\`):** \`[شكل: {"template":"large_number_line_arrows","start":20000,"end":40000,"ticksCount":20,"pointers":[{"label":"(أ)","tickIndex":2},{"label":"(ب)","tickIndex":9}]}]\`.
`;
}
