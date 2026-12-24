import { beforeEach, describe, expect, it } from 'vitest';
import { previewTool } from '../../gameplay/game/actions';
import type { ToolParams } from '../../gameplay/planning/types';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { computeDraft, DRAFT_REFRESH_S, refreshDraft, useToolDraft } from './toolDraft';
import { useView } from './useView';
import { useWorld } from './useWorld';

const initialView = useView.getState();

beforeEach(() => {
  useView.setState(initialView, true);
  useWorld.setState({ world: createSandboxWorld(), version: 0 });
  useToolDraft.setState({ preview: null });
});

const AP: ToolParams = { tool: 'change-ap', altitude: 2000, when: { after: 600 } };

describe('the tool draft (S7-19)', () => {
  it('opens, changes and closes; activating another ship closes it', () => {
    const v = useView.getState();
    v.activate('ship-1');
    v.openTool('ship-1', AP);
    expect(useView.getState().toolDraft).toEqual({ shipId: 'ship-1', params: AP });
    const AP2: ToolParams = { ...AP, altitude: 3000 };
    useView.getState().setToolParams(AP2);
    expect(useView.getState().toolDraft!.params).toBe(AP2);
    useView.getState().activate('ship-1');
    expect(useView.getState().toolDraft).not.toBeNull();
    useView.getState().activate('ship-2');
    expect(useView.getState().toolDraft).toBeNull();
    useView.getState().openTool('ship-2', AP);
    useView.getState().closeTool();
    expect(useView.getState().toolDraft).toBeNull();
  });

  it('computes the tool’s nodes and the path through them, leaving the world alone', () => {
    const w = useWorld.getState().world;
    const before = JSON.stringify(w);
    const d = computeDraft(w, { shipId: 'ship-1', params: AP });
    expect(JSON.stringify(w)).toBe(before);
    const r = previewTool(w, 'ship-1', AP);
    expect(d.result).toEqual(r);
    expect(d.nodes.map((n) => [n.id, n.t])).toEqual([['draft-0', r.ok ? r.nodes[0]!.t : 0]]);
    const segs = d.trajectory!.segments;
    expect(segs.some((s) => s.kind === 'thrust' && s.nodeId === 'draft-0')).toBe(true);
    expect(d.budget!.nodes.find((n) => n.nodeId === 'draft-0')!.dvApplied).toBeGreaterThan(0);
  });

  it('recomputes on a change at once, and at most every DRAFT_REFRESH_S while the clock moves', () => {
    useView.getState().activate('ship-1');
    useView.getState().openTool('ship-1', AP); // computed by the subscription
    const first = useToolDraft.getState().preview!;
    expect(first).not.toBeNull();
    refreshDraft(first.computedAt.wallMs + 10);
    expect(useToolDraft.getState().preview).toBe(first);
    useWorld.getState().world.clock.t += 5;
    refreshDraft(first.computedAt.wallMs + 10);
    expect(useToolDraft.getState().preview).toBe(first);
    refreshDraft(first.computedAt.wallMs + DRAFT_REFRESH_S * 1000 + 1);
    expect(useToolDraft.getState().preview).not.toBe(first);
    const second = useToolDraft.getState().preview!;
    useWorld.getState().addNode('ship-1', { t: 5e5 });
    refreshDraft(second.computedAt.wallMs + 1);
    expect(useToolDraft.getState().preview).not.toBe(second);
  });

  it('closes when its ship stops being active', () => {
    useView.getState().activate('ship-1');
    useView.getState().openTool('ship-1', AP);
    useWorld.getState().world.ships['ship-1']!.status = 'destroyed';
    refreshDraft(0);
    expect(useView.getState().toolDraft).toBeNull();
    refreshDraft(0);
    expect(useToolDraft.getState().preview).toBeNull();
  });
});
