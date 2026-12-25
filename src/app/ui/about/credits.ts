/**
 * The texture credits shown in About (S8b-1 in planning/archive/sprint-8b.md), the same as
 * public/textures/CREDITS.md.
 */
export interface Credit {
  source: string;
  url: string;
  licence: string;
  licenceUrl?: string;
  covers: string;
}

export const TEXTURE_CREDITS: readonly Credit[] = [
  {
    source: 'Solar System Scope',
    url: 'https://www.solarsystemscope.com/textures/',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    covers:
      "The Sun, the planets, the Moon, Earth's clouds and night lights, Saturn's rings, and the generic rocky, cratered, icy and giant surfaces (the others are made by the game's own script)",
  },
  {
    source: 'NASA 3D Resources',
    url: 'https://github.com/nasa/NASA-3D-Resources',
    licence: 'No copyright (NASA media guidelines)',
    covers: 'The moons of Mars, Jupiter, Saturn, Uranus and Neptune, Pluto and Charon',
  },
];
