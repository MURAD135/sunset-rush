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
