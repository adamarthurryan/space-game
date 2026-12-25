/**
 * Frame statistics (decision S10-18 in planning/archive/sprint-10.md): ring buffers of the time each
 * frame stage took, and per-frame counters (events handled, trajectory recomputes, pair searches,
 * React commits…), over the last `frames` frames. `push` and `count` add to the current frame;
 * `endFrame` closes it. `summary` gives the median, p95 and max of each series over the frames
 * kept, a stage or counter missing from a frame counting as 0 in it.
 *
 * Plain numbers only, no wall clock: the caller measures. Used by `MapRenderer` and the dev-only
 * performance overlay (`ui/dev/PerfOverlay.tsx`), and exposed as the debug handle's `perf()`.
 */

export interface PerfSummary {
  median: number;
  p95: number;
  max: number;
}

export interface PerfStats {
  /** Adds `ms` to `stage` in the current frame. */
  push(stage: string, ms: number): void;
  /** Adds `n` to `counter` in the current frame. */
  count(counter: string, n: number): void;
  /** Closes the current frame into the ring buffers. */
  endFrame(): void;
  /** Median, p95 and max of each stage and counter over the frames kept. */
  summary(): Record<string, PerfSummary>;
  /** Frames kept (at most the buffer size). */
  frames(): number;
  /** Forgets every frame. */
  reset(): void;
}

/** Frames kept by default: 10 s at 60 fps (S10-18). */
export const PERF_FRAMES = 600;

/** The q-quantile (0..1) of sorted values, nearest rank; 0 for none. */
export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i]!;
}

/** Median (the mean of the middle two for an even count), p95 (nearest rank) and max. */
export function summarise(values: readonly number[]): PerfSummary {
  if (values.length === 0) return { median: 0, p95: 0, max: 0 };
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  const median = s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  return { median, p95: quantile(s, 0.95), max: s[s.length - 1]! };
}

export function createPerfStats(frames = PERF_FRAMES): PerfStats {
  const size = Math.max(1, Math.floor(frames));
  /** Per series, a ring of `size` values, written at `head`. */
  const series = new Map<string, Float64Array>();
  const current = new Map<string, number>();
  let head = 0;
  let filled = 0;

  const add = (key: string, v: number) => current.set(key, (current.get(key) ?? 0) + v);

  return {
    push: add,
    count: add,
    endFrame() {
      for (const key of current.keys()) {
        // A series first seen now was 0 in the frames before.
        if (!series.has(key)) series.set(key, new Float64Array(size));
      }
      for (const [key, ring] of series) ring[head] = current.get(key) ?? 0;
      current.clear();
      head = (head + 1) % size;
      filled = Math.min(size, filled + 1);
    },
    summary() {
      const out: Record<string, PerfSummary> = {};
      for (const [key, ring] of series) {
        const values: number[] = [];
        for (let k = 0; k < filled; k++) values.push(ring[(head - 1 - k + size) % size]!);
        out[key] = summarise(values);
      }
      return out;
    },
    frames: () => filled,
    reset() {
      series.clear();
      current.clear();
      head = 0;
      filled = 0;
    },
  };
}

/**
 * The map's frame statistics (S10-18): written by `MapRenderer` (stage times, sim counters) and
 * by the UI's `<Profiler>`s (React commits); read by the performance overlay and `perf()`.
 */
export const mapPerf: PerfStats = createPerfStats();
