# Sunset Rush 4.0
Base 66e8577, branch feat/sunset-rush-v4-overhaul. Each checkpoint carries functional checks and a playable local build. Previous beta evidence is in docs/v3.

| Phase | Acceptance |
|---|---|
| 0 | Clone, inspect previous reviews, baseline build, unit suite, browser race, hardware adapter and screenshots |
| 1 | Inspect all garage inventory, rotate/zoom, explicit purchases, owned comparison and isolated test drives |
| 2 | Fixed-step powertrain and tire model with measurable differences between cars and surfaces |
| 3 | Original GT body and coastal reference scene, photographed from matched views |
| 4 | Fleet silhouettes, circuit identities and quality-specific rendering |
| 5 | Rival planning, load-sensitive audio and new camera views |
| 6 | Practice and career events, bilingual UI and durable progression |
| 7 | Real-GPU profiling, regressions, production ZIP and Windows launch |

## Engine decision
Keep Three.js r128 and cannon-es for this branch. They already ship offline, run on phones and preserve the save format, PBR pipeline, contacts and CPU race tests. The limiting factor in 3.0 handling is the game's scalar speed update. Switching the contact library alone would preserve that limitation.

| Candidate | What a prototype would need to establish | Migration and cost |
|---|---|---|
| [Three.js WebGPU](https://threejs.org/docs/pages/WebGPURenderer.html) | GPU time on Windows and mobile, water/sky shader parity and WebGL2 fallback | Keep JS game logic, port custom shader hooks and cross many Three releases. Open source |
| [Babylon.js](https://www.babylonjs.com/specifications/) | Scene graph, PBR and physics on WebGL/WebGPU targets | Rebuild renderer, batching, UI integration and regression evidence. Open source engine |
| [Rapier](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) | Compare tire-contact stability and deterministic trajectories on the same track | Keep rendering, replace collision integration, add async WASM and offline packaging. Open source |
| [Unreal](https://www.unrealengine.com/license) | Native high-end lighting and vehicle authoring on PC, separate mobile scalability budget | Rebuild game, controls, saves and distribution. Game royalty terms apply above the product revenue threshold |
| [Unity](https://unity.com/products/unity-personal) | PC/mobile rendering and vehicle rigs, build size and frame pacing on Web | Port gameplay to C# and rebuild UI and saves. Personal eligibility and paid tiers affect cost |

Performance on alternate engines is unmeasured. A migration would need owner approval.

## RC1 scope and remaining work
Phases 0–7 have playable checkpoints. The car and paid-item flows, deterministic driving model, fleet, race calendar, save migration and offline package have regression coverage. Results and capture links are in PROGRESS.md and VISUAL_COMPARISON.md.

The driving surface is planar. Road grades and wheel contact on varying terrain require changes to collision geometry and lap tests. Screen-space reflections, a weather transition system, cosmetic damage, independent wheel force feedback and physical phone validation are outside this checkpoint. Full-frame post-processing needs a measured mobile budget before introducing more render passes.

## تقييم المراحل في 29 نوفمبر 2026

النسب تقدير هندسي لنطاق الطلب الأصلي. المرحلة التي اجتازت اختبارات الإصدار قد تظل بحاجة إلى محتوى أو اختبار ميداني.

| المرحلة | التقدير | ما يمكن تجربته أو التحقق منه | العمل المتبقي |
|---|---:|---|---|
| 0 · خط البداية | 100% | حفظ النسخة الأصلية، فحص Git، بناء خط المقارنة وتصويره والتحقق من المحوّل الرسومي | اكتملت معايير هذه المرحلة |
| 1 · المرآب | 100% | معاينة السيارتين المقفلتين والطلاءات والترقيات بكل الأرصدة، مقارنة وتدوير وتكبير، تجربة منعزلة وشراء صريح. اختُبر الحفظ وإعادة الفتح | اكتملت تغطية المخزون الحالي |
| 2 · القيادة | 75% | أربعة إطارات، نقل أحمال، انزلاق، تروس ومساعدات وفرملة المحرك. تطابق نموذج القيادة عند خمسة معدلات عرض | تماس رأسي مستقل مع تضاريس متغيرة، الرجوع للخلف ومعايرة بعجلة قيادة |
| 3 · السيارة والساحل | 85% | GT منحوتة في Blender، زجاج وطلاء وإضاءة HDR، أجهزة قياس متحركة، ساحل وجسر وخط انطلاق مفصل | طريق مرجعي بتضاريس قيادة رأسية وتفاصيل مقصورة خاصة بالموديل |
| 4 · الأسطول والحلبات | 65% | ثماني سيارات بنسب وتجهيزات مختلفة، إحدى عشرة حلبة قابلة للقيادة، إعدادات جودة قابلة للتغيير | مزيد من الهياكل المستقلة ومواقع مصممة لكل حلبة، وانتقالات الطقس والوقت أثناء اللعب |
| 5 · المنافسون والصوت والكاميرات | 80% | توقع المنعطفات، صوت المحرك والمنافس الأقرب، خلاط، خمس كاميرات وإعادة عرض لآخر 30 ثانية | توسيع حالات دفاع المنافسين وتقييم المزيج سمعيًا على أجهزة متعددة |
| 6 · المحتوى والتقدم | 80% | كأس من ثلاث جولات، ضد الساعة، تحدي انجراف، قيادة حرة، سباقات سريعة، تقدم محفوظ ومكافآت يومية | مسيرة متعددة البطولات وضبط الأسعار وفق جلسات لعب بشرية |
| 7 · الأداء والتسليم | 85% | تشغيل أوفلاين، حزمة Windows وتحقق من سلامتها، اختبارات متصفح، قياسات البطاقة الفعلية ولقطات من اللعبة | اختبار هاتف فعلي وجلسة حرارية ممتدة وتجربة عجلة قيادة |

## 4.1 engineering checkpoints

The first expansion build renders circuit elevations and samples the same analytical road under each wheel. The Simcade chassis integrates heave, pitch and roll, and grade changes wheel acceleration. Rival contact boxes follow their road heights. Switch between drive and reverse with V below 1 m/s. The seven non-GT shells now have individual Blender station profiles. The cabin and exterior trim still share construction tools. Cinematic uses a time-sliced environment probe for paint, extra water detail, longer vehicle LOD distance and a 4096-pixel shadow map.

In the second checkpoint, phases 1/2 gained mechanical loaner setup, independent pedal calibration, switchable aids and tire thermal/wear state. Phases 3/4 gained fitted greenhouse and light geometry, detailed rims and asphalt. Phases 5/6 gained load-sensitive sound, showroom and paused-race photography and three linked cups. Hardware wheel feel, bespoke interiors, track-by-track scenery and sustained performance remain open. The phase percentages above refer to RC1.
