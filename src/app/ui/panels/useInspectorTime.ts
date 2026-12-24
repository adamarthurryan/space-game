import { useView } from '../../store/useView';

/** The inspector's time: the preview time while previewing, else now (S7-9). */
export function useInspectorTime(now: number): { t: number; previewing: boolean } {
  const preview = useView((s) => s.preview);
  return preview && preview.t !== now
    ? { t: preview.t, previewing: true }
    : { t: now, previewing: false };
}
