/**
 * The planning tools' shared types (decisions S7-11 and S7-17 in planning/sprint-7.md). A tool
 * is a pure function `(world, shipId, params) → ToolResult`; its nodes have no IDs, which
 * `game/actions.ts` assigns when it adds them.
 */

import type { LocalDv } from '../orbital/frames';

/** A node a tool proposes: a time, a Δv in the local orbital frame, and a name for the UI. */
export interface PlannedNode {
  t: number;
  dv: LocalDv;
  /** "Burn", "Departure", "Capture". */
  label: string;
}

/** When a burn happens, on the path after the plan (S7-12, S7-17). */
export type When =
  | 'next-pe'
  | 'next-ap'
  | 'next-an'
  | 'next-dn'
  /** The earlier of the next AN and DN. */
  | 'soonest-node'
  /** Seconds from the plan start. */
  | { after: number };

export type ToolParams =
  | { tool: 'change-pe'; altitude: number; when: When }
  | { tool: 'change-ap'; altitude: number; when: When }
  | { tool: 'circularise'; when: When }
  | { tool: 'change-inclination'; inclination: number; when: When }
  | { tool: 'change-lan'; lan: number }
  | { tool: 'match-planes'; at: 'soonest' | 'an' | 'dn' }
  | { tool: 'hohmann'; capture: boolean; periapsis: number }
  | { tool: 'bi-elliptic'; altitude: number; apoapsis: number; when: When; circularise: boolean }
  | { tool: 'return-from-moon'; periapsis: number; capture: boolean }
  | {
      tool: 'porkchop';
      depFrom: number;
      depTo: number;
      tofMin: number;
      tofMax: number;
      capture: boolean;
      periapsis: number;
      /** The chosen cell's times, or null before one is picked (S8-17). */
      pick: { tDep: number; tArr: number } | null;
    }
  | {
      tool: 'intercept';
      tDep: number;
      tArr: number;
      revs: number;
      branch: 'left' | 'right';
      capture: boolean;
      periapsis: number;
    }
  /** The rendezvous tools (S9-16 to S9-19 in planning/sprint-9.md). */
  | { tool: 'match-velocity'; approach: 'next' | 'closest'; lead: number }
  | { tool: 'fine-tune'; approach: 'next' | 'closest'; distance: number; when: When }
  | {
      tool: 'intercept-target';
      depWithin: number;
      tofMin: number;
      tofMax: number;
      capture: boolean;
    };
export type ToolId = ToolParams['tool'];

/**
 * What a readout's value is, for formatting. Values stay in internal units: `'m'` and `'m/s'` are
 * km and km/s shown in metres for the close-range readouts (S9-17), and `'check'` is 1 or 0,
 * shown as ✓ or ✗.
 */
export type ReadoutUnit =
  'km' | 'km/s' | 'm' | 'm/s' | 'km²/s²' | 'rad' | 's' | 'date' | 'count' | 'check';

export interface ToolInfo {
  /** Label → value, in internal units, with a unit tag for formatting. */
  readouts: { key: string; value: number; unit: ReadoutUnit }[];
  warnings: string[];
}

export type ToolResult =
  { ok: true; nodes: PlannedNode[]; info: ToolInfo } | { ok: false; error: string };

export const toolError = (error: string): ToolResult => ({ ok: false, error });
export const emptyInfo = (): ToolInfo => ({ readouts: [], warnings: [] });
