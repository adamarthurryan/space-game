import type { ProfilerOnRenderCallback } from 'react';
import { mapPerf } from '../../render/perfStats';

/**
 * A profiled panel's React commits per frame, and the time spent rendering them (S10-18 in
 * planning/archive/sprint-10.md). Profiling runs in dev builds only.
 */
export const countCommit: ProfilerOnRenderCallback = (id, _phase, actualDuration) => {
  mapPerf.count(`react:${id}`, 1);
  mapPerf.push(`react:${id} ms`, actualDuration);
};
