/**
 * For the parts of this layer whose types are agreed but whose code isn't written (step 1 of
 * planning/sprint-16d.md): throws, saying which step builds it. `args` are the stub's own, so that
 * its signature is the real one. Delete this file with its last caller.
 */
export function notBuilt(what: string, step: number, ...args: readonly unknown[]): never {
  void args;
  throw new Error(`${what} is not built yet (step ${step} of sprint 16d)`);
}
