# Asset provenance and runtime licenses

The original bridge, palms, island, road signs, water shader, skyline/window textures, fleet and UI artwork use the repository's MIT license. The GT coachwork and scanned surfaces listed below retain their own licenses. No assets from commercial games or paid asset stores are used. There are no remote model, texture, audio or font requests in the game.

Sunset Rush 3.0 Phase 2 also adds original periodic water normals, painted cloud bands, wind deformation, instanced seabirds/boats/bridge traffic, curved vehicle body rings, glass cabins, wheel spokes and a six-face sunset reflection map. These are generated locally by `environment.js`, `coast.js` and `car-visuals.js`, under the same MIT license. The shared reflection map is filtered once with Three.js PMREM; no downloaded HDRI or commercial vehicle mesh is used.

Three.js 0.128.0 and Cannon-es 0.20.0 are bundled locally. Their licenses follow. Vite/Rollup/esbuild and Playwright are development tools, not game runtime services; consult the pinned dependency packages for their notices.

## Three.js

The MIT License

Copyright © 2010-2021 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## Cannon-es / Cannon.js

/*
 * Copyright (c) 2015 cannon.js Authors
 *
 * Permission is hereby granted, free of charge, to any person
 * obtaining a copy of this software and associated documentation
 * files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use, copy,
 * modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

Aerial Grass Rock (Rob Tuytel) and Rock Boulder Dry (Dimitrios Savva and Rico Cilliers), distributed by Poly Haven under CC0. https://polyhaven.com/a/aerial_grass_rock and https://polyhaven.com/a/rock_boulder_dry and https://polyhaven.com/license

V4 includes Qwantani Dusk 2 (Pure Sky) by Greg Zaal and Jarod Guest / Poly Haven under CC0. https://polyhaven.com/a/qwantani_dusk_2_puresky and https://creativecommons.org/publicdomain/zero/1.0/

The GT vertical slice adapts Car Concept by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH. The source model credits Unity Fan for the original public-domain design. The body has been fitted to the existing chassis, regrouped, recoloured and compressed. The GT uses project wheels, a fitted grille and rear lights, and a new contact-shadow bake. The donor logo textures, branded steering emblem and licence plate are omitted. The adapted coachwork is CC BY 4.0. [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) · [Source licence](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/CarConcept/LICENSE.md) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Golden Coast uses Poly Haven's Coast Rocks 05 photogrammetry and Asphalt 04 (Sergej Majboroda and Jenelle van Heerden). The ledge was decimated with its UV atlas intact. Both use locally encoded 2K colour, tangent normal and packed surface maps. [Coast Rocks 05](https://polyhaven.com/a/coast_rocks_05) · [Asphalt 04](https://polyhaven.com/a/asphalt_04) · [CC0](https://polyhaven.com/license)
