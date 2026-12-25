/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MAP_BACKGROUND } from '../render/bodyStyle';
import {
  FLEET_PALETTE,
  OTHER_SHIP_COLOR,
  PLAYER_SHIP_COLOR,
  WARNING_COLOR,
} from '../render/shipStyle';

/**
 * Test 21 of planning/archive/sprint-10.md (S10-26): every colour of the CSS comes from a meaning-named
 * variable in ui/theme.css, the shared meanings match render/'s, and the modules keep the
 * spacing scale and the one radius.
 */

/** Every CSS file under src/, as text, by path relative to src/ ("app/ui/theme.css"). */
const src = join(dirname(fileURLToPath(import.meta.url)), '../..');
function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? cssFiles(join(dir, e.name))
      : e.name.endsWith('.css')
        ? [join(dir, e.name)]
        : [],
  );
}
const files: Record<string, string> = Object.fromEntries(
  cssFiles(src).map((f) => [relative(src, f).split(sep).join('/'), readFileSync(f, 'utf8')]),
);
const THEME = 'app/ui/theme.css';
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const others = Object.keys(files).filter((f) => f !== THEME);
const read = (f: string) => withoutComments(files[f]!);

/** The custom properties declared in theme.css, lower-cased. */
function themeVars(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const m of read(THEME).matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    vars[m[1]!] = m[2]!.trim().toLowerCase();
  }
  return vars;
}

const COLOUR_LITERAL = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

describe('theme tokens (S10-26)', () => {
  it('finds the CSS files', () => {
    expect(others.length).toBeGreaterThan(20);
  });

  it('has no colour literal outside theme.css', () => {
    const found: string[] = [];
    for (const f of others) {
      read(f)
        .split('\n')
        .forEach((line, i) => {
          if (COLOUR_LITERAL.test(line)) found.push(`${f}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(found).toEqual([]);
  });

  it('uses only variables that theme.css declares', () => {
    const vars = themeVars();
    const local = new Set<string>();
    const unknown: string[] = [];
    for (const f of others) {
      const css = read(f);
      // Module-local properties (set inline or in the module itself) are fine.
      for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) local.add(m[1]!);
      for (const m of css.matchAll(/var\((--[\w-]+)/g)) {
        if (!(m[1]! in vars) && !local.has(m[1]!)) unknown.push(`${f}: ${m[1]}`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it("matches render/'s ship, warning and map colours", () => {
    const v = themeVars();
    expect(v['--color-ship-player']).toBe(PLAYER_SHIP_COLOR.toLowerCase());
    expect(v['--color-ship-other']).toBe(OTHER_SHIP_COLOR.toLowerCase());
    expect(FLEET_PALETTE.map((_, i) => v[`--color-fleet-${i}`])).toEqual(
      FLEET_PALETTE.map((c) => c.toLowerCase()),
    );
    expect(v[`--color-fleet-${FLEET_PALETTE.length}`]).toBeUndefined();
    expect(v['--color-warning']).toBe(WARNING_COLOR.toLowerCase());
    expect(v['--color-map-bg']).toBe(MAP_BACKGROUND.toLowerCase());
  });

  it('keeps padding, margins and gaps on the 4 px scale, and one radius', () => {
    const off: string[] = [];
    for (const f of others.filter((f) => f.startsWith('app/ui/'))) {
      const css = read(f);
      for (const m of css.matchAll(
        /^\s*((?:padding|margin|gap|row-gap|column-gap)[\w-]*):([^;]+);/gm,
      )) {
        for (const px of m[2]!.matchAll(/(?<![-\d.])(\d+(?:\.\d+)?)px/g)) {
          const n = Number(px[1]);
          if (n > 2 && n % 4 !== 0) off.push(`${f}: ${m[1]}:${m[2]}`);
        }
      }
      for (const m of css.matchAll(/border-radius:([^;]+);/g)) {
        const value = m[1]!.trim();
        // The one radius; dots (50 %), pills (999 px) and hairline marks (1 px) are shapes.
        if (!/^(var\(--radius\)|0|50%|999px|1px)$/.test(value)) off.push(`${f}: radius ${value}`);
      }
    }
    expect(off).toEqual([]);
  });

  it('draws lines 1 px wide, in the border colour unless they carry a meaning', () => {
    const off: string[] = [];
    for (const f of others.filter((f) => f.startsWith('app/ui/'))) {
      const css = read(f);
      for (const m of css.matchAll(/^\s*(border(?:-(?:top|right|bottom|left))?):([^;]+);/gm)) {
        const value = m[2]!.trim();
        if (value === '0' || value === 'none') continue;
        const width = /(\d+(?:\.\d+)?)px/.exec(value)?.[1];
        if (
          width !== undefined &&
          width !== '1' &&
          !/transparent|--color-(accent|preview)/.test(value)
        ) {
          off.push(`${f}: ${m[1]}: ${value}`);
        }
      }
    }
    expect(off).toEqual([]);
  });
});
