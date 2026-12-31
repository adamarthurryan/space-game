/**
 * The job that lists a generated world's surface features and where its deposits lie (S16d-4 in
 * planning/sprint-16d.md), for the developer view.
 */

import { sameWorld, type SurfaceInput } from '../../model/surface/input';
import { surfaceSurvey, type SurfaceSurvey } from '../../model/surface/sites';
import type { JobDef } from './jobProtocol';

export const surveyJob: JobDef<SurfaceInput, SurfaceSurvey, SurfaceSurvey> = {
  chunks: () => 1,
  chunk: (input) => surfaceSurvey(sameWorld(input)),
  merge: (_, parts) => parts[0]!,
};
