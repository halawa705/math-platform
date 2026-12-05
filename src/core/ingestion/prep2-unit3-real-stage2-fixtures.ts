/**
 * @file prep2-unit3-real-stage2-fixtures.ts
 * @description نصوص المرحلة ٢ الكاملة (70 مسألة مقالية وبرهان) من رد NotebookLM للوحدة الثالثة للصف الثاني الإعدادي.
 */

export const PREP2_UNIT3_STAGE2_RAW = String.raw`### مراجعة مقرر الشهر (المرحلة ٢: المقالي والبرهان بلا حلول) — الهندسة المستوية والبرهان | الصف الثاني الإعدادي

#### أولاً: الدرس الأول — التطابق

#1 إذا كانت \\(\overline{XY} \cong \overline{ZN}\\) وكان \\(XY = 7\\) سم، فأوجد قيمة \\(ZN + XY\\). وإذا كانت \\(\angle A \cong \angle B\\) وكانت \\(\angle A\\) تتمم \\(\angle B\\)، فأوجد بالخطوات \\(m(\angle A)\\).

#2 في الشكل المقابل: \\(AB = AC = 8\\) سم، \\(BD = CD = 6\\) سم.
(١) برهن أن: \\(\triangle ABD \cong \triangle ACD\\)
(٢) أوجد محيط المضلع \\(ABDC\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,4","B":"-3,0","C":"3,0","D":"0,-2"},"segments":[["A","B"],["A","C"],["B","D"],["C","D"],["A","D"]],"labels":{"AB":"8 سم","AC":"8 سم","BD":"6 سم","CD":"6 سم"},"unknown":"برهان التطابق + محيط ABDC = ؟"}]

#3 في الشكل المقابل: \\(m(\angle ADB) = m(\angle CBD) = 90^\circ\\)، \\(AB = CD = 13\\) سم، \\(AD = 5\\) سم.
(١) أثبت أن: \\(\triangle ADB \cong \triangle CBD\\)
(٢) أوجد بالبرهان طول \\(\overline{CB}\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,3","D":"0,0","B":"4,0","C":"4,-3"},"segments":[["A","D"],["D","B"],["A","B"],["B","C"],["C","D"]],"right_angles":["D","B"],"labels":{"AB":"13 سم","CD":"13 سم","AD":"5 سم"},"unknown":"برهان التطابق + CB = ؟"}]

#4 في الشكل المقابل: \\(E\\) نقطة منتصف كل من \\(\overline{AB}\\) و \\(\overline{CD}\\).
برهن أن:
(١) \\(\triangle AEC \cong \triangle BED\\)
(٢) \\(\overline{AC} // \overline{DB}\\).
[شكل: {"template":"geometry_scene","points":{"A":"-3,2","B":"3,-2","C":"-3,-2","D":"3,2","E":"0,0"},"segments":[["A","B"],["C","D"],["A","C"],["B","D"]],"equal_segments":[["AE","EB"],["CE","ED"]],"unknown":"برهان التطابق والتوازي"}]

#5 في الشكل المقابل: \\(\overline{BA} // \overline{FD}\\)، \\(\overline{AC} // \overline{DE}\\)، \\(\overline{BF} \cong \overline{EC}\\) حيث \\(B, F, C, E\\) على استقامة واحدة.
برهن أن: \\(\triangle ABC \cong \triangle DFE\\).
[شكل: {"template":"geometry_scene","points":{"B":"0,0","F":"2,0","C":"5,0","E":"7,0","A":"3,3","D":"4,-3"},"segments":[["B","E"],["B","A"],["A","C"],["F","D"],["D","E"]],"parallel":[["B","A"],["F","D"],["A","C"],["D","E"]],"equal_segments":[["BF","EC"]],"unknown":"برهان تطابق المثلثين"}]

#6 في الشكل المقابل: \\(\overline{AD} \cong \overline{CB}\\)، \\(\overline{AD} // \overline{BC}\\).
برهن أن: \\(\triangle ABD \cong \triangle CDB\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["BD"],"parallel":[["A","D"],["B","C"]],"equal_segments":[["AD","CB"]],"unknown":"برهان أن ΔABD ≅ ΔCDB"}]

#7 في الشكل المقابل: \\(ABCD\\) متوازي أضلاع، \\(EC = AF\\) حيث \\(E, F \in \overline{AC}\\)، \\(\overline{BE} \perp \overline{AC}\\)، \\(\overline{DF} \perp \overline{AC}\\).
برهن أن: \\(BE = DF\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"points_on_diagonals":{"AC":["F","E"]},"segments":[["B","E"],["D","F"]],"right_angles":["E","F"],"equal_segments":[["EC","AF"]],"unknown":"برهان أن BE = DF"}]

#8 في الشكل المقابل: \\(MN = MG = 8\\) سم، \\(NL = GL = 11\\) سم، \\(m(\angle N) = 100^\circ\\)، \\(m(\angle G) = (3y - 10)^\circ\\)، \\(m(\angle NML) = 30^\circ\\)، \\(m(\angle GML) = x^\circ\\).
أوجد مع البرهان قيمتي \\(x, y\\).
[شكل: {"template":"geometry_scene","points":{"M":"0,4","N":"-3,1","G":"3,1","L":"0,-3"},"segments":[["M","N"],["M","G"],["N","L"],["G","L"],["M","L"]],"labels":{"MN":"8 سم","MG":"8 سم","NL":"11 سم","GL":"11 سم","∠N":"100°","∠G":"(3y-10)°","∠NML":"30°","∠GML":"x°"},"unknown":"x = ؟ ، y = ؟"}]

#9 في الشكل المقابل: \\(AB = AD = 5\\) سم، \\(CD = 4\\) سم، \\(\overrightarrow{AC}\\) ينصف \\(\angle BAD\\).
(١) برهن أن: \\(\triangle ACB \cong \triangle ACD\\)
(٢) أوجد محيط المضلع \\(ABCD\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"labels":{"AB":"5 سم","CD":"4 سم"},"equal_angles":["∠BAC","∠DAC"],"unknown":"برهان التطابق + محيط ABCD = ؟"}]

#10 في الشكل المقابل: لإنشاء جسر \\(\overline{AB}\\) فوق نهر، حُددت النقاط \\(E, C, A\\) على استقامة واحدة والنقاط \\(D, C, B\\) على استقامة واحدة بحيث \\(CE = CA\\)، و \\(m(\angle E) = m(\angle A) = 90^\circ\\)، فإذا كان \\(DE = 600\\) م، فأثبت تطابق المثلثين ثم أوجد المسافة من \\(A\\) إلى \\(B\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,3","C":"0,0","E":"0,-3","B":"4,3","D":"-4,-3"},"segments":[["A","E"],["B","D"],["A","B"],["E","D"]],"right_angles":["A","E"],"equal_segments":[["CA","CE"]],"labels":{"DE":"600 م"},"unknown":"AB = ؟"}]

#### ثانياً: الدرس الثاني — نظرية فيثاغورس وعكسها

#11 حديقة مستطيلة الشكل \\(ABCD\\) أبعادها \\(5\\) م، \\(12\\) م. تحرك عمر من النقطة \\(A\\) إلى النقطة \\(C\\) قطرياً عبر الحديقة. أوجد بالبرهان المسافة التي تحركها عمر.
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"right_angles":["A","B","C","D"],"labels":{"AB":"5 م","BC":"12 م"},"unknown":"AC = ؟"}]

#12 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(\overline{AD} \perp \overline{BC}\\)، \\(AD = 12\\) سم، \\(BD = 9\\) سم، \\(DC = 16\\) سم.
أوجد بالبرهان طول كل من \\(\overline{AB}\\) و \\(\overline{AC}\\)، ثم أوجد مساحة \\(\triangle ABC\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"altitude":{"from":"A","to":"D","on":"BC"},"right_angle":"D","labels":{"AD":"12 سم","BD":"9 سم","DC":"16 سم"},"unknown":"AB = ؟ ، AC = ؟ ، المساحة = ؟"}]

#13 حدد نوع كل مثلث بالنسبة لزواياه إذا كانت أطوال أضلاعه كالتالي:
(١) \\(5\\) سم، \\(3\\) سم، \\(7\\) سم
(٢) \\(7\\) سم، \\(25\\) سم، \\(24\\) سم
(٣) \\(9\\) سم، \\(8\\) سم، \\(11\\) سم.

#14 في الشكل المقابل: \\(ABCD\\) شكل رباعي فيه \\(m(\angle B) = 90^\circ\\)، \\(AB = 7\\) سم، \\(BC = 24\\) سم، \\(CD = 20\\) سم، \\(AD = 15\\) سم.
أثبت أن: \\(\overline{AD} \perp \overline{CD}\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"right_angles":["B"],"labels":{"AB":"7 سم","BC":"24 سم","CD":"20 سم","AD":"15 سم"},"unknown":"إثبات أن AD ⊥ CD"}]

#15 في الشكل المقابل: \\(ABCD\\) شكل رباعي فيه \\(m(\angle A) = 90^\circ\\)، \\(AB = 9\\) سم، \\(AD = 12\\) سم، \\(BC = 8\\) سم، \\(CD = 17\\) سم.
أثبت أن: \\(m(\angle CBD) = 90^\circ\\)، ثم أوجد مساحة الشكل \\(ABCD\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["BD"],"right_angles":["A"],"labels":{"AB":"9 سم","AD":"12 سم","BC":"8 سم","CD":"17 سم"},"unknown":"إثبات أن m(∠CBD)=90° + المساحة = ؟"}]

#16 في الشكل المقابل: \\(m(\angle Y) = 90^\circ\\)، \\(XY = 3\\) سم، \\(YZ = 4\\) سم، \\(CX = 6\\) سم، \\(XD = DZ = 6.5\\) سم.
(١) أوجد طول \\(\overline{XZ}\\)
(٢) أثبت أن: \\(m(\angle CXD) = 90^\circ\\) (في الشكل المعطى: \\(CD = 2.5\\) سم، \\(CX = 6\\) سم، \\(XD = 6.5\\) سم).
[شكل: {"template":"geometry_scene","points":{"Y":"0,0","X":"0,3","Z":"4,0","C":"-4,3","D":"-4,0"},"segments":[["X","Y"],["Y","Z"],["X","Z"],["C","X"],["X","D"],["C","D"]],"right_angles":["Y"],"labels":{"XY":"3 سم","YZ":"4 سم","CX":"6 سم","XD":"6.5 سم","CD":"2.5 سم"},"unknown":"XZ = ؟ + إثبات أن m(∠CXD) = 90°"}]

#17 في الشكل المقابل: \\(ABCD\\) شكل رباعي فيه \\(m(\angle B) = 90^\circ\\)، \\(AB = 32\\) سم، \\(BC = 24\\) سم، \\(AD = 45\\) سم، \\(CD = 9\\) سم.
أثبت أن: المثلث \\(ACD\\) منفرج الزاوية.
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"right_angles":["B"],"labels":{"AB":"32 سم","BC":"24 سم","AD":"45 سم","CD":"9 سم"},"unknown":"إثبات أن ΔACD منفرج الزاوية"}]

#18 \\(ABCD\\) متوازي أضلاع فيه \\(AB = 8\\) سم، \\(AC = 20\\) سم، \\(BD = 12\\) سم.
أثبت أن: \\(m(\angle ABD) = 90^\circ\\)، ثم أوجد مساحة متوازي الأضلاع \\(ABCD\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC","BD"],"labels":{"AB":"8 سم","AC":"20 سم","BD":"12 سم"},"unknown":"إثبات أن m(∠ABD)=90° + المساحة = ؟"}]

#19 في الشكل المقابل: ثلاثة مربعات \\((1), (2), (3)\\) تحيط بمثلث قائم الزاوية، فإذا كانت مساحة المربع \\((1) = 16\\) سم\\(^2\\)، ومساحة المربع \\((2) = 48\\) سم\\(^2\\)، فأوجد مع البرهان طول ضلع المربع \\((3)\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"0,0","C":"4,0"},"segments":[["A","B"],["B","C"],["A","C"]],"right_angles":["B"],"labels":{"مربع_1 على AB":"16 سم²","مربع_2 على BC":"48 سم²","مربع_3 على AC":"؟"},"unknown":"طول ضلع المربع (3) = ؟"}]

#20 وضع رسام سلماً للوصول إلى أسفل نافذة على ارتفاع \\(24\\) قدماً عن الأرض، فكانت قاعدة السلم تبعد \\(7\\) أقدام عن حائط المنزل. أثناء خلطه للطلاء انزلق السلم، مما أدى إلى ابتعاد قاعدته \\(8\\) أقدام أخرى عن حائط المنزل. أوجد بالبرهان الارتفاع الذي يصل إليه السلم حينئذ.

#### ثالثاً: الدرس الثالث — تطبيقات التوازي

#21 في الشكل المقابل: \\(\overleftrightarrow{AZ} // \overline{YD} // \overline{XH} // \overline{CB}\\)، و \\(AY = YX = XC\\)، \\(AB = 15\\) سم.
أوجد بالبرهان طول \\(\overline{BD}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"points_on_sides":{"AC":["Y","X"],"AB":["D","H"]},"parallel":[["Y","D"],["X","H"],["C","B"]],"equal_segments":["AY","YX","XC"],"labels":{"AB":"15 سم"},"unknown":"BD = ؟"}]

#22 في الشكل المقابل: \\(l_1 // l_2 // l_3 // l_4\\)، والمستقيمان \\(t_1, t_2\\) قاطعان لهما حيث \\(AB = BC = CD\\)، \\(MN = (2x - 1)\\) سم، \\(NO = 9\\) سم، \\(OP = y^2\\) سم.
احسب بالبرهان قيمة \\(xy\\) (حيث \\(y > 0\\)).
[شكل: {"template":"parallel_transversal","lines":["l1","l2","l3","l4"],"transversals":{"t1":["A","B","C","D"],"t2":["M","N","O","P"]},"equal_segments":["AB","BC","CD"],"labels":{"MN":"(2x-1) سم","NO":"9 سم","OP":"y² سم"},"unknown":"xy = ؟"}]

#23 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(X, Y, Z\\) منتصفات \\(\overline{AB}, \overline{BC}, \overline{AC}\\) على الترتيب، فإذا كان \\(XY = 5\\) سم، \\(YZ = 3\\) سم، \\(XZ = 6\\) سم، فأوجد بالبرهان محيط \\(\triangle ABC\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"midpoints":{"AB":"X","BC":"Y","AC":"Z"},"inner_triangle":["X","Y","Z"],"labels":{"XY":"5 سم","YZ":"3 سم","XZ":"6 سم"},"unknown":"محيط ΔABC = ؟"}]

#24 في الشكل المقابل: \\(ABCD\\) متوازي أضلاع تقاطع قطراه في \\(M\\)، رُسم \\(\overrightarrow{MH} // \overline{AB}\\) ويقطع \\(\overline{BC}\\) في \\(H\\).
أثبت أن: \\(H\\) منتصف \\(\overline{BC}\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC","BD"],"intersection":"M","segments":[["M","H"]],"points_on_sides":{"BC":["H"]},"parallel":[["M","H"],["A","B"]],"unknown":"إثبات أن H منتصف BC"}]

#25 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(D\\) منتصف \\(\overline{AB}\\)، \\(E\\) منتصف \\(\overline{AC}\\)، النقطة \\(F\\) تقع خارج \\(\triangle ABC\\) بحيث \\(G\\) منتصف \\(\overline{DF}\\)، \\(H\\) منتصف \\(\overline{EF}\\)، وطول \\(\overline{BC} = 12\\) سم.
أوجد بالبرهان طول \\(\overline{HG}\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,5","B":"-3,1","C":"3,1","D":"-1.5,3","E":"1.5,3","F":"0,-2","G":"-0.75,0.5","H":"0.75,0.5"},"segments":[["A","B"],["B","C"],["A","C"],["D","E"],["D","F"],["E","F"],["G","H"]],"labels":{"BC":"12 سم"},"unknown":"HG = ؟"}]

#26 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(m(\angle B) = 90^\circ\\)، \\(AB = BC = 16\\) سم، \\(F\\) منتصف \\(\overline{AC}\\)، \\(\overline{DF} // \overline{BC}\\) وتقطع \\(\overline{AB}\\) في \\(D\\)، \\(G \in \overline{BC}\\) بحيث \\(GB = 2\\) سم.
أوجد بالبرهان طول \\(\overline{GF}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"B","midpoints":{"AC":"F"},"points_on_sides":{"AB":"D","BC":"G"},"segments":[["D","F"],["G","F"]],"parallel":[["D","F"],["B","C"]],"labels":{"AB":"16 سم","BC":"16 سم","GB":"2 سم"},"unknown":"GF = ؟"}]

#27 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(D, E\\) منتصفا \\(\overline{AB}, \overline{AC}\\) على الترتيب، \\(F \in \overline{CB}\\) بحيث \\(BF = \frac{1}{2} CB\\).
أثبت أن: الشكل \\(BFDE\\) متوازي أضلاع.
[شكل: {"template":"triangle","vertices":["A","B","C"],"midpoints":{"AB":"D","AC":"E","BC":"F"},"segments":[["D","E"],["E","F"]],"unknown":"إثبات أن الشكل BFDE متوازي أضلاع"}]

#28 في الشكل المقابل: \\(ABCD\\) متوازي أضلاع، \\(H \in \overrightarrow{BA}\\) بحيث \\(AB = AH\\)، رُسم \\(\overline{HC}\\) فقطع \\(\overline{AD}\\) في \\(Y\\).
أثبت أن: \\(CY = HY\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,0","B":"3,0","C":"4,2","D":"1,2","H":"-3,0","Y":"0.5,1"},"segments":[["A","B"],["B","C"],["C","D"],["D","A"],["A","H"],["H","C"]],"equal_segments":[["AB","AH"]],"unknown":"إثبات أن CY = HY"}]

#29 في الشكل المقابل: \\(K, L, S, T\\) منتصفات أضلاع الشكل الرباعي \\(ABCD\\) على الترتيب.
أثبت أن: الشكل \\(KLST\\) متوازي أضلاع.
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"midpoints":{"AB":"K","BC":"L","CD":"S","DA":"T"},"inner_quad":["K","L","S","T"],"unknown":"إثبات أن الشكل KLST متوازي أضلاع"}]

#30 في الشكل المقابل: \\(ABCD\\) شبه منحرف فيه \\(\overline{AB} // \overline{DC}\\)، \\(Y\\) منتصف \\(\overline{BC}\\)، \\(\overline{XH} // \overline{AB} // \overline{DC}\\) يمر بالنقطة \\(Y\\) ويقطع \\(\overline{AD}\\) في \\(X\\) و \\(\overline{BD}\\) في \\(H\\).
أثبت أن: \\(X\\) منتصف \\(\overline{AD}\\)، وأن \\(H\\) منتصف القطر \\(\overline{BD}\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["BD"],"parallel":[["A","B"],["D","C"],["X","H"]],"midpoints":{"BC":"Y"},"segments":[["X","Y"]],"unknown":"إثبات تنصيف الأضلاع والقطر"}]

#### رابعاً: الدرس الرابع — متوسطات المثلث

#31 في الشكل المقابل: \\(G\\) نقطة تقاطع متوسطات \\(\triangle ABC\\)، وكانت \\(AG = 8\\) سم، \\(GE = 3.5\\) سم، \\(CF = 7.5\\) سم (حيث \\(\overline{AD}, \overline{BE}, \overline{CF}\\) متوسطات المثلث).
أوجد بالبرهان طول كل من \\(\overline{AD}\\) و \\(\overline{BE}\\) و \\(\overline{CG}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"medians":[["A","D"],["B","E"],["C","F"]],"centroid":"G","labels":{"AG":"8 سم","GE":"3.5 سم","CF":"7.5 سم"},"unknown":"AD = ؟ ، BE = ؟ ، CG = ؟"}]

#32 في الشكل المقابل: \\(F, E\\) منتصفا \\(\overline{AC}, \overline{AB}\\) على الترتيب في \\(\triangle ABC\\)، وتقاطع \\(\overline{BF}, \overline{CE}\\) في \\(G\\)، فإذا كان \\(BC = 12\\) سم، \\(GC = 10\\) سم، \\(GB = 6\\) سم، فأوجد بالبرهان محيط \\(\triangle EFG\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"midpoints":{"AB":"E","AC":"F"},"medians":[["B","F"],["C","E"]],"centroid":"G","segments":[["E","F"]],"labels":{"BC":"12 سم","GC":"10 سم","GB":"6 سم"},"unknown":"محيط ΔEFG = ؟"}]

#33 في الشكل المقابل: \\(\overline{AF}\\) متوسط في \\(\triangle ABC\\) القائم الزاوية في \\(A\\)، فإذا كان \\(BF = (3x + 12)\\) سم، \\(FC = (4x + 7)\\) سم، فأوجد بالبرهان طول \\(\overline{AF}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"A","median":{"from":"A","to":"F","midpoint_of":"BC"},"labels":{"BF":"(3x+12) سم","FC":"(4x+7) سم"},"unknown":"AF = ؟"}]

#34 في الشكل المقابل: \\(\overline{BD}\\) متوسط في \\(\triangle ABC\\)، \\(AB = 6\\) سم، \\(AC = 10\\) سم، \\(AD = BD\\).
أثبت أن: \\(\triangle ABC\\) قائم الزاوية، ثم أوجد مساحة \\(\triangle ABC\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"median":{"from":"B","to":"D","midpoint_of":"AC"},"equal_segments":[["AD","BD"]],"labels":{"AB":"6 سم","AC":"10 سم"},"unknown":"إثبات أن ΔABC قائم + المساحة = ؟"}]

#35 في الشكل المقابل: \\(\overline{AD}\\) متوسط في \\(\triangle ABC\\)، \\(m(\angle A) = 90^\circ\\)، \\(m(\angle C) = 60^\circ\\).
أثبت أن: \\(\triangle ADC\\) متساوي الأضلاع.
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"A","median":{"from":"A","to":"D","midpoint_of":"BC"},"angles":{"C":"60°"},"unknown":"إثبات أن ΔADC متساوي الأضلاع"}]

#36 في الشكل المقابل: \\(\triangle ABC\\) قائم الزاوية في \\(B\\)، \\(\overline{BD}, \overline{CE}\\) متوسطان فيه، \\(F\\) منتصف \\(\overline{AD}\\)، \\(\overline{EF} // \overline{BD}\\)، \\(EF = 5\\) سم.
أوجد بالبرهان طول \\(\overline{AC}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"B","medians":[["B","D"],["C","E"]],"points_on_sides":{"AD":"F"},"segments":[["E","F"]],"parallel":[["E","F"],["B","D"]],"labels":{"EF":"5 سم"},"unknown":"AC = ؟"}]

#37 في الشكل المقابل: \\(\overline{BD}\\) متوسط في \\(\triangle ABC\\) القائم الزاوية في \\(B\\)، \\(G\\) نقطة تقاطع متوسطاته، \\(E, F\\) منتصفا \\(\overline{GA}, \overline{GC}\\) على الترتيب، \\(AC = 16\\) سم.
أوجد بالبرهان طول كل من \\(\overline{BD}\\) و \\(\overline{EF}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"B","median":{"from":"B","to":"D","midpoint_of":"AC"},"centroid":"G","segments":[["G","A"],["G","C"],["E","F"]],"labels":{"AC":"16 سم"},"unknown":"BD = ؟ ، EF = ؟"}]

#38 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(m(\angle B) = 90^\circ\\)، \\(AB = 8\\) سم، \\(BC = 6\\) سم، \\(D\\) منتصف \\(\overline{AC}\\)، \\(E\\) منتصف \\(\overline{BC}\\).
أوجد بالبرهان محيط \\(\triangle DEB\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"B","midpoints":{"AC":"D","BC":"E"},"segments":[["B","D"],["D","E"]],"labels":{"AB":"8 سم","BC":"6 سم"},"unknown":"محيط ΔDEB = ؟"}]

#39 في الشكل المقابل: \\(ABCD\\) متوازي أضلاع تقاطع قطراه في \\(M\\)، \\(N \in \overline{BM}\\) بحيث \\(BN = 2 NM\\)، رُسم \\(\overrightarrow{CN}\\) فقطع \\(\overline{AB}\\) في \\(E\\).
أثبت أن: \\(E\\) منتصف \\(\overline{AB}\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC","BD"],"intersection":"M","points_on_segments":{"BM":"N","AB":"E"},"segments":[["C","E"]],"labels":{"BN":"2 NM"},"unknown":"إثبات أن E منتصف AB"}]

#40 في الشكل المقابل: \\(M\\) نقطة تلاقي متوسطات \\(\triangle ABC\\)، \\(m(\angle AMC) = 90^\circ\\)، \\(AM = 6\\) سم، \\(BM = 10\\) سم.
أوجد مع البرهان:
(١) طول \\(\overline{MC}\\)
(٢) طول \\(\overline{AC}\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"centroid":"M","segments":[["A","M"],["B","M"],["C","M"]],"right_angles":["∠AMC"],"labels":{"AM":"6 سم","BM":"10 سم"},"unknown":"MC = ؟ ، AC = ؟"}]

#### خامساً: الدرس الخامس — المثلث المتساوي الساقين

#41 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(AB = AC\\)، \\(AB = (3x + 5)\\) سم، \\(AC = 29\\) سم، \\(m(\angle A) = 100^\circ\\)، \\(m(\angle B) = (2y)^\circ\\).
أوجد بالبرهان قيمتي \\(x, y\\).
[شكل: {"template":"triangle","vertices":["A","B","C"],"equal_sides":[["AB","AC"]],"labels":{"AB":"(3x+5) سم","AC":"29 سم","∠A":"100°","∠B":"(2y)°"},"unknown":"x = ؟ ، y = ؟"}]

#42 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(AB = AC\\)، \\(m(\angle A) = 40^\circ\\)، \\(D \in \overrightarrow{BC}\\) بحيث \\(m(\angle D) = 35^\circ\\).
أثبت أن: \\(\triangle ACD\\) متساوي الساقين.
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"-2,0","C":"2,0","D":"5,0"},"segments":[["A","B"],["A","C"],["B","D"],["A","D"]],"equal_segments":[["AB","AC"]],"labels":{"∠BAC":"40°","∠D":"35°"},"unknown":"إثبات أن ΔACD متساوي الساقين"}]

#43 في الشكل المقابل: \\(\triangle ABC\\) متساوي الأضلاع، \\(B, C, D\\) على استقامة واحدة بحيث \\(BC = CD\\).
أثبت أن: \\(\overline{BA} \perp \overline{AD}\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"-2,0","C":"2,0","D":"6,0"},"segments":[["A","B"],["A","C"],["B","D"],["A","D"]],"equal_segments":[["AB","BC"],["BC","AC"],["BC","CD"]],"unknown":"إثبات أن BA ⊥ AD"}]

#44 في الشكل المقابل: \\(\overline{DA} // \overline{CB}\\)، \\(AB = AD\\)، \\(m(\angle A) = 120^\circ\\)، \\(m(\angle BDC) = 65^\circ\\).
أوجد بالبرهان:
(١) \\(m(\angle ADB)\\)
(٢) \\(m(\angle C)\\).
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["BD"],"parallel":[["D","A"],["C","B"]],"equal_sides":[["AB","AD"]],"labels":{"∠A":"120°","∠BDC":"65°"},"unknown":"m(∠ADB) = ؟ ، m(∠C) = ؟"}]

#45 في الشكل المقابل: \\(\triangle ABC\\) متساوي الأضلاع، \\(B \in \overline{CD}\\)، \\(EB = ED\\)، \\(m(\angle E) = 110^\circ\\).
أوجد بالبرهان: \\(m(\angle EBC)\\).
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"-2,0","C":"2,0","D":"-5,0","E":"-3.5,-2"},"segments":[["A","B"],["A","C"],["D","C"],["E","B"],["E","D"]],"equal_segments":[["AB","BC"],["BC","AC"],["EB","ED"]],"labels":{"∠E":"110°"},"unknown":"m(∠EBC) = ؟"}]

#46 في الشكل المقابل: \\(\triangle ABC\\) فيه \\(AB = AC\\)، \\(A \in \overleftrightarrow{BD}\\)، \\(\overrightarrow{AE} // \overline{BC}\\).
أثبت أن: \\(\overrightarrow{AE}\\) ينصف \\(\angle DAC\\).
[شكل: {"template":"geometry_scene","points":{"B":"-2,0","C":"2,0","A":"0,3","D":"1.5,5.25","E":"4,3"},"segments":[["A","B"],["A","C"],["B","C"],["A","D"],["A","E"]],"parallel":[["A","E"],["B","C"]],"equal_segments":[["AB","AC"]],"unknown":"إثبات أن AE ينصف ∠DAC"}]

#47 في الشكل المقابل: $\triangle ABC$ فيه \\(AB = AC\\)، \\(m(\angle A) = 72^\circ\\)، \\(\overrightarrow{BD}\\) ينصف \\(\angle ABC\\)، \\(\overrightarrow{CD}\\) ينصف \\(\angle ACB\\).
أثبت أن: \\(\triangle DBC\\) متساوي الساقين.
[شكل: {"template":"triangle","vertices":["A","B","C"],"inner_point":"D","segments":[["B","D"],["C","D"]],"equal_sides":[["AB","AC"]],"labels":{"∠A":"72°"},"unknown":"إثبات أن ΔDBC متساوي الساقين"}]

#48 في الشكل المقابل: $D \in \overrightarrow{CB}$ بحيث $BE = BD$ (حيث $E \in \overline{AB}$)، $m(\angle DEB) = 35^\circ$، $m(\angle A) = 40^\circ$.
أثبت أن: $AB = AC$.
[شكل: {"template":"geometry_scene","points":{"A":"0,4","B":"-2,0","C":"2,0","D":"-4,0","E":"-1,2"},"segments":[["A","B"],["A","C"],["D","C"],["E","D"]],"equal_segments":[["BE","BD"]],"labels":{"∠DEB":"35°","∠A":"40°"},"unknown":"إثبات أن AB = AC"}]

#49 في الشكل المقابل: $ABCD$ شكل رباعي فيه $AB = AD$، $m(\angle ABC) = m(\angle ADC)$.
برهن أن: $BC = DC$.
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"equal_sides":[["AB","AD"]],"equal_angles":["∠ABC","∠ADC"],"unknown":"برهان أن BC = DC"}]

#50 في الشكل المقابل: $\triangle ABC$ فيه $D \in \overline{BC}$ بحيث $AB = AD$ و $BD = DC$ (أو $D \in \overrightarrow{CB}$ بحيث $BD = AB$ و $AD = AC$؛ في المعاصر: $AB = AD$، $BD = DC$).
أثبت أن: $m(\angle ABC) = 3 m(\angle C)$ (في المعاصر: لا، لنلتزم بالمعطى الرياضي الدقيق: أما مسألة امتحان المنوفية فهي: $RN = MN$، $RP = RM$). لنستخدم مسألة امتحان المنوفية الدقيقة!
في الشكل المقابل: $R \in \overline{PN}$، $M$ نقطة بحيث $RN = MN$، $RP = RM$.
أثبت أن: $m(\angle PMN) = 3 m(\angle P)$.
[شكل: {"template":"geometry_scene","points":{"P":"0,0","R":"3,0","N":"6,0","M":"4.5,2.5"},"segments":[["P","N"],["P","M"],["R","M"],["M","N"]],"equal_segments":[["RN","MN"],["RP","RM"]],"unknown":"إثبات أن m(∠PMN) = 3 m(∠P)"}]

#### سادساً: الدرس السادس — تابع المثلث المتساوي الساقين

#51 في الشكل المقابل: $\triangle ABC$ فيه $AB = AC$، $\overrightarrow{AD}$ ينصف $\angle A$ ويقطع $\overline{BC}$ في $D$، $m(\angle C) = 50^\circ$، $BD = 14$ سم، $DC = (x + 4)$ سم.
أوجد مع البرهان:
(١) $m(\angle CAD)$
(٢) قيمة $x$.
[شكل: {"template":"triangle","vertices":["A","B","C"],"bisector":{"from":"A","to":"D","on":"BC"},"equal_sides":[["AB","AC"]],"labels":{"∠C":"50°","BD":"14 سم","DC":"(x+4) سم"},"unknown":"m(∠CAD) = ؟ ، x = ؟"}]

#52 في الشكل المقابل: $\triangle ABC$ فيه $AB = AC$، $\overline{AD} \perp \overline{BC}$، $m(\angle B) = 70^\circ$، $BC = 6$ سم.
أوجد بالبرهان:
(١) طول $\overline{BD}$
(٢) $m(\angle DAC)$.
[شكل: {"template":"triangle","vertices":["A","B","C"],"altitude":{"from":"A","to":"D","on":"BC"},"right_angle":"D","equal_sides":[["AB","AC"]],"labels":{"∠B":"70°","BC":"6 سم"},"unknown":"BD = ؟ ، m(∠DAC) = ؟"}]

#53 في الشكل المقابل: $\triangle ABC$ قائم الزاوية في $C$ ومتساوي الساقين، $\overline{CD} \perp \overline{AB}$، وطول $\overline{AC} = 20$ سم (أو $CD = 20$ سم؛ في المعاصر: $AC = 20$ سم). لنكتب بالمعطى الدقيق من التقييمات: $\triangle ABC$ قائم الزاوية في $C$ ومتساوي الساقين، $\overline{CD} \perp \overline{AB}$، وطول $CD = 20$ سم.
أوجد بالبرهان طول $\overline{AB}$ و $m(\angle DCB)$، ثم استنتج أن $\triangle CDB$ متساوي الساقين.
[شكل: {"template":"triangle","vertices":["C","A","B"],"right_angle":"C","altitude":{"from":"C","to":"D","on":"AB"},"equal_sides":[["CA","CB"]],"labels":{"CD":"20 سم"},"unknown":"AB = ؟ ، m(∠DCB) = ؟"}]

#54 في الشكل المقابل: $\triangle ABC$ متساوي الأضلاع، $AC = 18$ سم، $E \in \overline{AB}$، $D \in \overline{BC}$ بحيث $BE = CD$، و $\overline{ED} \perp \overline{BC}$.
أوجد مع البرهان طول $\overline{BD}$.
[شكل: {"template":"triangle","vertices":["A","B","C"],"points_on_sides":{"AB":"E","BC":"D"},"segments":[["E","D"]],"right_angles":["D"],"equal_segments":[["BE","CD"]],"labels":{"AC":"18 سم"},"unknown":"BD = ؟"}]

#55 في الشكل المقابل: $ABCD$ شكل رباعي فيه $m(\angle B) = 90^\circ$، $m(\angle CAB) = 30^\circ$، $E, F$ منتصفا $\overline{DC}, \overline{DA}$ على الترتيب، $FE = (x + 10)$ سم، $BC = (3x - 2)$ سم.
أوجد مع البرهان طول $\overline{AC}$.
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"diagonals":["AC"],"right_angles":["B"],"midpoints":{"DC":"E","DA":"F"},"segments":[["E","F"]],"labels":{"∠CAB":"30°","FE":"(x+10) سم","BC":"(3x-2) سم"},"unknown":"AC = ؟"}]

#56 في الشكل المقابل: $\triangle ABC$ قائم الزاوية في $B$، $\overline{AD}, \overline{BE}$ متوسطان متقاطعان في $G$، $m(\angle C) = 30^\circ$، $AC = 12$ سم.
أوجد بالبرهان طول كل من $\overline{AB}$ و $\overline{EG}$.
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"B","medians":[["A","D"],["B","E"]],"centroid":"G","angles":{"C":"30°"},"labels":{"AC":"12 سم"},"unknown":"AB = ؟ ، EG = ؟"}]

#57 في الشكل المقابل: $\triangle ABC$ فيه $m(\angle ABC) = 90^\circ$، $m(\angle C) = 30^\circ$، $D, E, F$ منتصفات $\overline{AB}, \overline{BC}, \overline{DE}$ على الترتيب، $AB = 6$ سم.
أوجد بالبرهان طول كل من $\overline{AC}$ و $\overline{ED}$ و $\overline{BF}$.
[شكل: {"template":"triangle","vertices":["A","B","C"],"right_angle":"B","angles":{"C":"30°"},"midpoints":{"AB":"D","BC":"E","DE":"F"},"segments":[["D","E"],["B","F"]],"labels":{"AB":"6 سم"},"unknown":"AC = ؟ ، ED = ؟ ، BF = ؟"}]

#58 في الشكل المقابل: $E \in \overline{BD}$، $AB = BC = 15$ سم، $AD = CD = 13$ سم، $EA = (2n - 1)$ سم، $EC = (n + 5)$ سم.
أوجد بالبرهان قيمة $n$.
[شكل: {"template":"geometry_scene","points":{"B":"0,4","D":"0,-3","A":"-3,0","C":"3,0","E":"0,1"},"segments":[["B","A"],["B","C"],["D","A"],["D","C"],["B","D"],["E","A"],["E","C"]],"labels":{"AB":"15 سم","BC":"15 سم","AD":"13 سم","CD":"13 سم","EA":"(2n-1) سم","EC":"(n+5) سم"},"unknown":"n = ؟"}]

#59 في الشكل المقابل: $ABCD$ مربع، $E \in \overline{BC}$، $\overline{DF} \perp \overline{AE}$ حيث $F \in \overline{AE}$، $AF = 4$ سم، $m(\angle BAE) = 30^\circ$.
أوجد بالبرهان مساحة المربع $ABCD$.
[شكل: {"template":"quadrilateral","vertices":["A","B","C","D"],"points_on_sides":{"BC":"E"},"segments":[["A","E"],["D","F"]],"right_angles":["A","B","C","D","F"],"labels":{"AF":"4 سم","∠BAE":"30°"},"unknown":"مساحة المربع ABCD = ؟"}]

#60 في الشكل المقابل: $\triangle SRT$ متساوي الأضلاع طول ضلعه $12$ سم، $M \in \overline{SR}$، $N \in \overline{ST}$ بحيث $MR = SN$ و $\overline{NM} \perp \overline{SR}$.
أوجد مع البرهان طول $\overline{NM}$.
[شكل: {"template":"triangle","vertices":["S","R","T"],"points_on_sides":{"SR":"M","ST":"N"},"segments":[["N","M"]],"right_angles":["M"],"equal_sides":[["SR","RT"],["RT","ST"]],"equal_segments":[["MR","SN"]],"labels":{"SR":"12 سم"},"unknown":"NM = ؟"}]

#### سابعاً: الدرس السابع — الزوايا الداخلة والخارجة للمضلعات

#61 أوجد بالخطوات عدد أضلاع المضلع المحدب الذي مجموع قياسات زواياه الداخلة:
(١) $540^\circ$
(٢) $2340^\circ$.

#62 أوجد بالخطوات عدد أضلاع المضلع المنتظم الذي:
(١) قياس إحدى زواياه الداخلة $= 144^\circ$
(٢) قياس إحدى زواياه الخارجة $= 24^\circ$.

#63 أوجد بالخطوات عدد أضلاع مضلع محدب عدد أقطاره $20$ قطراً، ثم أوجد محيطه إذا كان مضلعاً منتظماً وطول ضلعه $5$ سم.

#64 في الشكل المقابل: مثلث قياسات زواياه الخارجة عند رؤوسه الثلاثة هي $x^\circ$، $(x + 4)^\circ$، $(x + 8)^\circ$.
احسب بالبرهان قيمة $x$ بالدرجات.
[شكل: {"template":"triangle","vertices":["A","B","C"],"exterior_angles":{"A":"x°","B":"(x+4)°","C":"(x+8)°"},"unknown":"x = ؟"}]

#65 في الشكل المقابل: مضلع سداسي محدب $ABCDEF$ قياسات زواياه الداخلة هي $(5x)^\circ, (4x)^\circ, (9x)^\circ, (9x)^\circ, (6x)^\circ, (3x)^\circ$ عند الرؤوس $A, B, C, D, E, F$ على الترتيب.
أوجد بالبرهان: $m(\angle BCD)$.
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"0,0","C":"3,-1","D":"5,1","E":"4,4","F":"1,4"},"polygons":[["A","B","C","D","E","F"]],"interior_angles":{"A":"5x°","B":"4x°","C":"9x°","D":"9x°","E":"6x°","F":"3x°"},"unknown":"m(∠BCD) = ؟"}]

#66 في الشكل المقابل: مضلع سداسي محدب $ABCDEF$ قياسات زواياه الخارجة عند رؤوسه $A, B, C, D, E, F$ هي $2a^\circ, 4a^\circ, 3a^\circ, 2a^\circ, 2a^\circ, 5a^\circ$ على الترتيب.
أوجد بالبرهان:
(١) قيمة $a$
(٢) $m(\angle BCD)$.
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"0,0","C":"3,-1","D":"5,1","E":"4,4","F":"1,4"},"polygons":[["A","B","C","D","E","F"]],"exterior_angles":{"A":"2a°","B":"4a°","C":"3a°","D":"2a°","E":"2a°","F":"5a°"},"unknown":"a = ؟ ، m(∠BCD) = ؟"}]

#67 في الشكل المقابل: مضلع خماسي محدب $ABCDE$ فيه $m(\angle A) = m(\angle B) = 110^\circ$، $m(\angle C) = 100^\circ$، وقياس الزاوية الخارجة عند الرأس $E$ يساوي $80^\circ$، و $m(\angle D) = x^\circ$.
أوجد بالبرهان قيمة $x$.
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"0,0","C":"3,0","D":"4,2","E":"2,4"},"polygons":[["A","B","C","D","E"]],"interior_angles":{"A":"110°","B":"110°","C":"100°","D":"x°"},"exterior_angles":{"E":"80°"},"unknown":"x = ؟"}]

#68 في الشكل المقابل: $ABCDEF$ سداسي منتظم، $C \in \overline{HD}$، $m(\angle GBC) = 135^\circ$، $m(\angle H) = 110^\circ$.
أوجد بالبرهان: $m(\angle G)$.
[شكل: {"template":"geometry_scene","points":{"A":"-1,3","B":"1,3","C":"2,1.5","D":"1,0","E":"-1,0","F":"-2,1.5","G":"4,2.5","H":"4,-1"},"polygons":[["A","B","C","D","E","F"]],"segments":[["B","G"],["G","H"],["H","D"]],"labels":{"∠GBC":"135°","∠H":"110°"},"unknown":"m(∠G) = ؟"}]

#69 في الشكل المقابل: $ABCDG$ خماسي منتظم، $GDEF$ معين، $D \in \overline{CE}$ (بحيث $\overline{FE} // \overline{GD}$).
أوجد بالبرهان: $m(\angle FAG)$.
[شكل: {"template":"geometry_scene","points":{"A":"0,3","B":"-2,1","C":"-1,-1","D":"1,-1","G":"2,1","E":"3,-1","F":"4,1"},"polygons":[["A","B","C","D","G"],["G","D","E","F"]],"segments":[["A","F"]],"unknown":"m(∠FAG) = ؟"}]

#70 إذا زاد عدد أضلاع مضلع منتظم ضلعين آخرين، فإن قياس الزاوية الخارجة يقل بمقدار $9^\circ$. أوجد بالبرهان عدد أضلاع المضلع الأصلي.`;
