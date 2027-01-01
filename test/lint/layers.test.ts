// Proves that the layer and determinism lint rules fire (planning/archive/sprint-0.md, "Lint rules").
// The code is linted in memory with lintText, so the bad files never exist on disk.
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const eslint = new ESLint({ cwd: root });

const LAYER = 'boundaries/dependencies';
const UNKNOWN_FILE = 'boundaries/no-unknown-files';
const RESTRICTED_IMPORT = 'no-restricted-imports';
const RESTRICTED_PROPERTY = 'no-restricted-properties';
const RESTRICTED_SYNTAX = 'no-restricted-syntax';

async function ruleIds(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(root, filePath) });
  if (!result) throw new Error('ESLint returned no result');
  return result.messages.map((m) => m.ruleId ?? `(fatal) ${m.message}`).sort();
}

/**
 * Boundaries ignores imports it can't resolve, so a case whose target doesn't exist would pass
 * without testing anything. Each relative import target must exist.
 */
function expectTargetExists(fromFile: string, specifier: string): void {
  const base = resolve(root, dirname(fromFile), specifier);
  const found = ['.ts', '.tsx'].some((ext) => existsSync(base + ext));
  expect(found, `import target ${specifier} from ${fromFile} must exist`).toBe(true);
}

interface Case {
  file: string;
  code: string;
  expected: string[];
  /** The relative import in `code`, if any, whose target must exist. */
  target?: string;
}

const cases: Case[] = [
  {
    file: 'src/foundation/math/bad.ts',
    code: "import { useView } from '../../app/store/useView';\nexport const x = useView;\n",
    target: '../../app/store/useView',
    expected: [LAYER],
  },
  {
    file: 'src/foundation/math/bad.ts',
    code: "import * as THREE from 'three';\nexport const x = THREE;\n",
    expected: [RESTRICTED_IMPORT],
  },
  {
    file: 'src/foundation/math/bad.ts',
    code: "import { useState } from 'react';\nexport const x = useState;\n",
    expected: [RESTRICTED_IMPORT],
  },
  {
    file: 'src/foundation/math/bad.ts',
    code: 'export const x = Math.random();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/foundation/math/bad.ts',
    code: 'export const x = Date.now();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/foundation/math/bad.ts',
    code: 'export const x = new Date();\n',
    expected: [RESTRICTED_SYNTAX],
  },
  {
    file: 'src/app/render/bad.tsx',
    code: "import { AppShell } from '../ui/layout/AppShell';\nexport const x = AppShell;\n",
    target: '../ui/layout/AppShell',
    expected: [LAYER],
  },
  {
    file: 'src/app/ui/ok.tsx',
    code: "import { Scene } from '../render/Scene';\nexport const x = Scene;\n",
    target: '../render/Scene',
    expected: [],
  },
  {
    file: 'src/app/render/ok.tsx',
    code: "import { useView } from '../store/useView';\nexport const x = useView;\n",
    target: '../store/useView',
    expected: [],
  },
  {
    file: 'src/app/render/ok.tsx',
    code: 'export const x = Math.random();\n',
    expected: [],
  },
  // Sprint 1: the layers below sim (planning/archive/sprint-1.md, "Lint rules").
  {
    file: 'src/foundation/orbital/bad.ts',
    code: "import { getBody } from '../../model/system/body';\nexport const x = getBody;\n",
    target: '../../model/system/body',
    expected: [LAYER],
  },
  {
    file: 'src/model/sim/bad.ts',
    code: "import { generateRealSystem } from '../../generation/scenarios/realSystem';\nexport const x = generateRealSystem;\n",
    target: '../../generation/scenarios/realSystem',
    expected: [LAYER],
  },
  {
    file: 'src/foundation/orbital/bad.ts',
    code: 'export const x = Math.random();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/model/sim/ok.ts',
    code: "import { propagate } from '../../foundation/orbital/propagate';\nexport const x = propagate;\n",
    target: '../../foundation/orbital/propagate',
    expected: [],
  },
  {
    file: 'src/generation/scenarios/ok.ts',
    code: "import { buildBodySystem } from '../../model/system/body';\nexport const x = buildBodySystem;\n",
    target: '../../model/system/body',
    expected: [],
  },
  {
    file: 'src/foundation/orbital/ok.ts',
    code: "import { brent } from '../math/roots';\nexport const x = brent;\n",
    target: '../math/roots',
    expected: [],
  },
  // Sprint 16d: surfaces are made from the system alone (planning/sprint-16d.md, S16d-18).
  {
    file: 'src/model/surface/bad.ts',
    code: "import { generateSystem } from '../../generation/systems/generate';\nexport const x = generateSystem;\n",
    target: '../../generation/systems/generate',
    expected: [LAYER],
  },
  {
    file: 'src/model/surface/bad.ts',
    code: "import { rebuildDerived } from '../sim/world';\nexport const x = rebuildDerived;\n",
    target: '../sim/world',
    expected: [LAYER],
  },
  {
    file: 'src/generation/systems/bad.ts',
    code: "import { surfaceFeatures } from '../../model/surface/features';\nexport const x = surfaceFeatures;\n",
    target: '../../model/surface/features',
    expected: [LAYER],
  },
  {
    file: 'src/model/surface/ok.ts',
    code: "import { getBody } from '../system/body';\nexport const x = getBody;\n",
    target: '../system/body',
    expected: [],
  },
  {
    file: 'src/app/store/ok.ts',
    code: "import { surfaceFeatures } from '../../model/surface/features';\nexport const x = surfaceFeatures;\n",
    target: '../../model/surface/features',
    expected: [],
  },
  // Sprint 16e: sensing sees worlds and their surfaces, never ships (planning/sprint-16e.md).
  {
    file: 'src/model/sensing/bad.ts',
    code: "import { createWorld } from '../sim/world';\nexport const x = createWorld;\n",
    target: '../sim/world',
    expected: [LAYER],
  },
  {
    file: 'src/model/sensing/bad.ts',
    code: "import { generateSystem } from '../../generation/systems/generate';\nexport const x = generateSystem;\n",
    target: '../../generation/systems/generate',
    expected: [LAYER],
  },
  {
    file: 'src/model/surface/bad.ts',
    code: "import { sharpness } from '../sensing/index';\nexport const x = sharpness;\n",
    target: '../sensing/index',
    expected: [LAYER],
  },
  {
    file: 'src/model/sensing/bad.ts',
    code: 'export const x = Math.random();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/model/sensing/ok.ts',
    code: "import { heatMap } from '../surface/heat';\nexport const x = heatMap;\n",
    target: '../surface/heat',
    expected: [],
  },
  {
    file: 'src/model/sensing/ok.ts',
    code: "import { TELESCOPES } from '../../foundation/content/telescopes';\nexport const x = TELESCOPES;\n",
    target: '../../foundation/content/telescopes',
    expected: [],
  },
  // Sprint 2 (planning/archive/sprint-2.md, "Lint rules").
  {
    file: 'src/model/sim/bad.ts',
    code: "import { useWorld } from '../../app/store/useWorld';\nexport const x = useWorld;\n",
    target: '../../app/store/useWorld',
    expected: [LAYER],
  },
  {
    file: 'src/model/sim/bad.ts',
    code: 'export const x = performance.now();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/app/store/ok.ts',
    code: "import { createSandboxWorld } from '../../generation/scenarios/scenario';\nexport const x = createSandboxWorld;\n",
    target: '../../generation/scenarios/scenario',
    expected: [],
  },
  {
    file: 'src/app/render/bad.ts',
    code: "import { formatDistance } from '../ui/format';\nexport const x = formatDistance;\n",
    target: '../ui/format',
    expected: [LAYER],
  },
  {
    file: 'src/app/render/ok.ts',
    code: "import { bodyOrder } from '../../model/system/body';\nexport const x = bodyOrder;\n",
    target: '../../model/system/body',
    expected: [],
  },
  {
    file: 'src/app/ui/ok.ts',
    code: "import { pick } from '../render/picking';\nexport const x = pick;\n",
    target: '../render/picking',
    expected: [],
  },
  // Sprint 3 (planning/archive/sprint-3.md, "Lint rules").
  {
    file: 'src/foundation/content/bad.ts',
    code: "import { G0 } from '../math/units';\nexport const x = G0;\n",
    target: '../math/units',
    expected: [LAYER],
  },
  {
    file: 'src/model/sim/bad.ts',
    code: "import { spawnShip } from '../../gameplay/game/actions';\nexport const x = spawnShip;\n",
    target: '../../gameplay/game/actions',
    expected: [LAYER],
  },
  {
    file: 'src/gameplay/game/bad.ts',
    code: "import { useWorld } from '../../app/store/useWorld';\nexport const x = useWorld;\n",
    target: '../../app/store/useWorld',
    expected: [LAYER],
  },
  {
    file: 'src/gameplay/game/bad.ts',
    code: 'export const x = Date.now();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/model/sim/ok.ts',
    code: "import { registry } from '../../foundation/content/registry';\nexport const x = registry;\n",
    target: '../../foundation/content/registry',
    expected: [],
  },
  {
    file: 'src/app/store/ok.ts',
    code: "import { spawnShip } from '../../gameplay/game/actions';\nexport const x = spawnShip;\n",
    target: '../../gameplay/game/actions',
    expected: [],
  },
  // Sprint 4 (planning/archive/sprint-4.md, "Lint rules").
  {
    file: 'src/foundation/orbital/bad.ts',
    code: "import { applyNode } from '../../model/sim/maneuver';\nexport const x = applyNode;\n",
    target: '../../model/sim/maneuver',
    expected: [LAYER],
  },
  {
    file: 'src/model/sim/bad.ts',
    code: "import { useView } from '../../app/store/useView';\nexport const x = useView;\n",
    target: '../../app/store/useView',
    expected: [LAYER],
  },
  {
    file: 'src/model/sim/bad.ts',
    code: "import { Raycaster } from 'three';\nexport const x = Raycaster;\n",
    expected: [RESTRICTED_IMPORT],
  },
  {
    file: 'src/gameplay/game/ok.ts',
    code: "import { planBudget } from '../../model/sim/maneuver';\nexport const x = planBudget;\n",
    target: '../../model/sim/maneuver',
    expected: [],
  },
  // Sprint 5: warp-to and upcoming events (S5-2 to S5-5).
  {
    file: 'src/model/sim/bad.ts',
    code: "import { warpToNode } from '../../gameplay/game/actions';\nexport const x = warpToNode;\n",
    target: '../../gameplay/game/actions',
    expected: [LAYER],
  },
  {
    file: 'src/gameplay/game/ok.ts',
    code: "import { nextWarpStop } from '../../model/sim/upcoming';\nexport const x = nextWarpStop;\n",
    target: '../../model/sim/upcoming',
    expected: [],
  },
  {
    file: 'src/app/ui/ok.ts',
    code: "import { upcomingEvents } from '../../model/sim/upcoming';\nexport const x = upcomingEvents;\n",
    target: '../../model/sim/upcoming',
    expected: [],
  },
  {
    file: 'src/app/render/ok.ts',
    code: "import { useWorld } from '../store/useWorld';\nexport const x = useWorld;\n",
    target: '../store/useWorld',
    expected: [],
  },
  // Sprint 5b: the apsides predicate is shared below the UI; the reference frame and the active
  // ship are view state, which must not reach game/ (S5b-1 to S5b-9, S5b-18, S5b-20).
  {
    file: 'src/app/render/ok.ts',
    code: "import { hasApsides } from '../../foundation/orbital/passages';\nexport const x = hasApsides;\n",
    target: '../../foundation/orbital/passages',
    expected: [],
  },
  {
    file: 'src/gameplay/game/ok.ts',
    code: "import { hasApsides } from '../../foundation/orbital/passages';\nexport const x = hasApsides;\n",
    target: '../../foundation/orbital/passages',
    expected: [],
  },
  {
    file: 'src/app/render/bad.ts',
    code: "import { formatDv } from '../ui/format';\nexport const x = formatDv;\n",
    target: '../ui/format',
    expected: [LAYER],
  },
  {
    file: 'src/gameplay/game/bad.ts',
    code: "import { useView } from '../../app/store/useView';\nexport const x = useView;\n",
    target: '../../app/store/useView',
    expected: [LAYER],
  },
  // Sprint 6: alarms are sim state, the filters are view state (planning/archive/sprint-6.md).
  {
    file: 'src/model/sim/bad.ts',
    code: "import { addAlarm } from '../../gameplay/game/actions';\nexport const x = addAlarm;\n",
    target: '../../gameplay/game/actions',
    expected: [LAYER],
  },
  {
    file: 'src/app/store/bad.ts',
    code: "import { SoiLayer } from '../render/layers/SoiLayer';\nexport const x = SoiLayer;\n",
    target: '../render/layers/SoiLayer',
    expected: [LAYER],
  },
  {
    file: 'src/app/render/ok.ts',
    code: "import { visibleSet } from '../store/mapFilters';\nexport const x = visibleSet;\n",
    target: '../store/mapFilters',
    expected: [],
  },
  {
    file: 'src/app/ui/ok.ts',
    code: "import { shipStatus } from '../../model/sim/shipStatus';\nexport const x = shipStatus;\n",
    target: '../../model/sim/shipStatus',
    expected: [],
  },
  // Sprint 7: the planning layer sits between sim and game (planning/archive/sprint-7.md).
  {
    file: 'src/gameplay/planning/ok.ts',
    code: "import { computeTrajectory } from '../../model/sim/trajectory';\nexport const x = computeTrajectory;\n",
    target: '../../model/sim/trajectory',
    expected: [],
  },
  {
    file: 'src/gameplay/planning/bad.ts',
    code: "import { addNode } from '../game/actions';\nexport const x = addNode;\n",
    target: '../game/actions',
    expected: [LAYER],
  },
  {
    file: 'src/gameplay/planning/bad.ts',
    code: "import { useView } from '../../app/store/useView';\nexport const x = useView;\n",
    target: '../../app/store/useView',
    expected: [LAYER],
  },
  {
    file: 'src/model/sim/bad.ts',
    code: "import { planStart } from '../../gameplay/planning/path';\nexport const x = planStart;\n",
    target: '../../gameplay/planning/path',
    expected: [LAYER],
  },
  {
    file: 'src/gameplay/game/ok.ts',
    code: "import { planStart } from '../planning/path';\nexport const x = planStart;\n",
    target: '../planning/path',
    expected: [],
  },
  {
    file: 'src/gameplay/planning/bad.ts',
    code: 'export const x = Math.random();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  // Sprint 8: Lambert in orbital, the job worker in store (planning/archive/sprint-8.md).
  {
    file: 'src/foundation/orbital/ok.ts',
    code: "import { lambert } from './lambert';\nexport const x = lambert;\n",
    target: './lambert',
    expected: [],
  },
  {
    file: 'src/app/store/jobWorker.ts',
    code: "import { lambertTransfer } from '../../gameplay/planning/lambertTransfer';\nexport const x = lambertTransfer;\n",
    target: '../../gameplay/planning/lambertTransfer',
    expected: [],
  },
  {
    file: 'src/gameplay/planning/bad.ts',
    code: "import { runJob } from '../../app/store/jobs';\nexport const x = runJob;\n",
    target: '../../app/store/jobs',
    expected: [LAYER],
  },
  {
    file: 'src/foundation/orbital/bad.ts',
    code: 'export const x = performance.now();\n',
    expected: [RESTRICTED_PROPERTY],
  },
  {
    file: 'src/misc/bad.ts',
    code: 'export const x = 1;\n',
    expected: [UNKNOWN_FILE],
  },
  // The solar system model is below the game state, and the system generator works without a game.
  {
    file: 'src/model/system/bad.ts',
    code: "import { createWorld } from '../sim/world';\nexport const x = createWorld;\n",
    target: '../sim/world',
    expected: [LAYER],
  },
  {
    file: 'src/generation/systems/bad.ts',
    code: "import { createWorld } from '../../model/sim/world';\nexport const x = createWorld;\n",
    target: '../../model/sim/world',
    expected: [LAYER],
  },
  {
    file: 'src/generation/systems/ok.ts',
    code: "import { buildBodySystem } from '../../model/system/body';\nexport const x = buildBodySystem;\n",
    target: '../../model/system/body',
    expected: [],
  },
  {
    file: 'src/generation/scenarios/bad.ts',
    code: "import { TOOLS } from '../../gameplay/planning/tools';\nexport const x = TOOLS;\n",
    target: '../../gameplay/planning/tools',
    expected: [LAYER],
  },
];

// The first case cold-starts ESLint, which can pass 5 s while the other test files run.
describe('layer and determinism lint rules', { timeout: 30_000 }, () => {
  for (const c of cases) {
    const firstLine = c.code.split('\n')[0];
    const verdict = c.expected.length ? c.expected.join(', ') : 'no errors';
    it(`${c.file}: ${firstLine} → ${verdict}`, async () => {
      if (c.target) expectTargetExists(c.file, c.target);
      expect(await ruleIds(c.file, c.code)).toEqual([...c.expected].sort());
    });
  }

  // Becomes active when sprint 0 step 3 adds math/vec3.ts.
  it.skipIf(!existsSync(resolve(root, 'src/foundation/math/vec3.ts')))(
    "src/app/store/ok.ts: import { vec3 } from '../foundation/math/vec3' → no errors",
    async () => {
      const code = "import { vec3 } from '../foundation/math/vec3';\nexport const x = vec3;\n";
      expect(await ruleIds('src/app/store/ok.ts', code)).toEqual([]);
    },
  );
});
