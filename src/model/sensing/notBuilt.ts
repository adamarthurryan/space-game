/** Stands in for a function of this layer until step 9 of sprint 16e builds it, and goes with the last of them. */
export const notBuilt = (name: string) => (): never => {
  throw new Error(`${name} is not built yet: sprint 16e, step 9`);
};
