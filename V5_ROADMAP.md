# Sunset Rush 5.0 engineering checkpoints

Developer · Murad Adnan Khayoon

| Phase | Implemented in the playable build or isolated lab | Remaining acceptance work |
|---|---|---|
| A · Renderer | 4.1 workshop and photo regression recovery. Three r187 lab loads an explicit backend, forty Blender GT shells, PBR materials and 2048 px shadows. The shipping WebGL game uses an isolated dependency cache. | Full race parity and mobile WebGPU testing before an engine migration decision |
| B · Asset production | Blender builds eight body shells and high/low drilled brake rotors. The game switches rotor meshes with viewing distance. | Distinct production interiors, material baking and more authored structures |
| C · Reference car and track | Golden Coast, photographed sky, 4096 × 1024 asphalt, projected near-field puddle reflections, per-pixel water ripples, vertex-animated rain and a moving cockpit wiper | Night lighting study, matched dry/wet visuals over the rest of the lap and alternative lighting budgets |
| D · Dynamics | Four sprung contacts, lateral and longitudinal slip, tire temperature and wear, per-car drag/downforce, axle differential coupling and water film at the wheel position | Banked shoulders, richer collision impulses, hardware steering-wheel validation |
| E · Fleet and tracks | Eight cars and eleven graded circuits. Seven non-GT shells have independent body station profiles. | Individual cabins, better circuit-specific architecture and full-fleet visual review |
| F · AI, sound, damage | Lookahead braking, turbo, tunnel echoes, cockpit filtering, optional damage to steering, tires and torque, stationary repair | Denser grids, gradual weather transitions, damage deformation and calibration |
| G · Progression | Three linked championships, free drives, loaner setup, photography, local saves and replay | Expanded free driving area, elimination and multi-session pacing tests |
| H · Delivery | Offline Windows package with explicit developer credit. Private GPU telemetry is kept locally. | Sustained 5.0 race, multi-resolution GPU timing and real input-device trials |

## Engine decision

Keep the shipping WebGL renderer while comparing r187 backends in the isolated lab. PNG exports, custom material hooks, offline packaging and full race logic still need parity before a migration. The lab checks for an actual WebGPU backend. Source and runtime are separate. [Three.js renderer documentation](https://threejs.org/docs/pages/WebGPURenderer.html)

The UE5 native path offers Lumen and Nanite and would require rebuilding input, saves and distribution. Godot's web export uses WebAssembly and WebGL 2 and would require a scene and gameplay port. Unity would likewise require a gameplay port and a separate validation of its web graphics limits. These are engineering assessments. Only the two Three backends have been profiled here. [Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine) · [Godot](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) · [Unity](https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-graphics.html)

The game ships rasterized lighting, image-based PBR, shadow maps and local reflections. Hardware ray tracing, DLSS, frame generation and TrueForce remain unverified.
