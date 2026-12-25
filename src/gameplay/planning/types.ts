/**
 * The planning tools' shared types (decisions S7-11 and S7-17 in planning/archive/sprint-7.md). A tool
 * is a pure function `(world, shipId, params) → ToolResult`; its nodes have no IDs, which
 * `game/actions.ts` assigns when it adds them.
 */

import type { LocalDv } from '../../foundation/orbital/frames';
import type { NodeId } from '../../model/sim/maneuver';
import type { Segment } from '../../model/sim/trajectory';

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
  /** The rendezvous tools (S9-16 to S9-19 in planning/archive/sprint-9.md). */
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

/** What the tool panel shows of each proposed node's burn (S11-22 in planning/archive/sprint-11.md). */
export interface PlannedBurn {
  tStart: number;
  tEnd: number;
  duration: number;
  /** km/s: |corrected Δv|, and |corrected| − |impulsive| (the finite correction). */
  dv: number;
  correction: number;
}

/**
 * What a tool promises of one of its nodes, measured on the finite path (S11-18, revised in step
 * 5): residuals the correction drives within their tolerances by changing the node's Δv.
 */
export interface BurnGoal {
  /**
   * The residuals on the path through the node as a finite burn (the ship's plan, the tool's
   * earlier nodes corrected, this node; not the tool's later ones), or null where they aren't
   * defined (no encounter).
   */
  residual: (path: readonly Segment[], nodeId: NodeId) => readonly number[] | null;
  /** Met when every |residual| is within its tolerance; also the residuals' scale. */
  tol: readonly number[];
  /** What is measured, for the refusal: "the Ap", "the encounter Pe". */
  name: string;
  /** The residuals' unit, for the refusal. */
  unit: 'km' | 'km/s' | 'rad' | '';
  /**
   * The time the path must reach for the residuals, s; by default just past the burn's end (an
   * orbit after the burn). An encounter or an approach needs the path up to it.
   */
  until?: number;
  /**
   * A coarser goal reached first when the finite burn loses this one (an encounter missed
   * altogether): the aim point, the far apsis.
   */
  fallback?: BurnGoal;
  /**
   * Whether the correction may move the node's time too: where Δv alone can't reach the goal
   * (an impulse turns the plane only about r̂, so a burn spread over an arc must move to turn it
   * about the other axis).
   */
  freeTime?: boolean;
  /**
   * For a node at a passage of the path before it (the encounter's periapsis, the next
   * apoapsis): its time on the path through the tool's earlier nodes, corrected; null keeps the
   * tool's time.
   */
  retime?: (path: readonly Segment[]) => number | null;
}

export type ToolFailure = { ok: false; error: string };

/**
 * What a tool's own solver returns (S11-20): its nodes as impulsive burns, and per node what the
 * finite burn must achieve (null: flown as solved, uncorrected).
 */
export type ToolSolution =
  { ok: true; nodes: PlannedNode[]; info: ToolInfo; goals: (BurnGoal | null)[] } | ToolFailure;

/**
 * `runTool`'s result (S11-20): the nodes corrected for finite burns, and their burns, parallel to
 * `nodes`.
 */
export type ToolResult =
  { ok: true; nodes: PlannedNode[]; info: ToolInfo; burns: PlannedBurn[] } | ToolFailure;

export const toolError = (error: string): ToolFailure => ({ ok: false, error });
export const emptyInfo = (): ToolInfo => ({ readouts: [], warnings: [] });
