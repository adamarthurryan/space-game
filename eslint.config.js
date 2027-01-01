// ESLint flat config. The layer and determinism rules here enforce the dependency rule in
// docs/architecture.md (decisions S0-1 and S0-4 in planning/archive/sprint-0.md).
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

/**
 * Layers by group, lowest first. A layer may import only the layers before it in this list, plus
 * `content` (S0-1), unless it has a stricter `only` list. `content` imports no other layer.
 * knowledge, economy, systems and routes are planned and have no code yet.
 */
const LAYERS = [
  { name: 'math', group: 'foundation' },
  { name: 'orbital', group: 'foundation' },
  { name: 'system', group: 'model' },
  // Surfaces are made in a worker from saved facts alone (S16d-18): no ships, clock or generator.
  { name: 'surface', group: 'model', only: ['math', 'orbital', 'system'] },
  // What a telescope's sensors make of a world (sprint 16e): a viewer's place is a plain vector, so no ships.
  { name: 'sensing', group: 'model', only: ['math', 'system', 'surface'] },
  { name: 'sim', group: 'model' },
  { name: 'knowledge', group: 'model' },
  { name: 'economy', group: 'model' },
  // The system generator must work without a game: no ships, clock or world.
  { name: 'systems', group: 'generation', only: ['math', 'orbital', 'system'] },
  { name: 'scenarios', group: 'generation' },
  { name: 'planning', group: 'gameplay' },
  { name: 'routes', group: 'gameplay' },
  { name: 'game', group: 'gameplay' },
  { name: 'store', group: 'app' },
  { name: 'render', group: 'app' },
  { name: 'ui', group: 'app' },
];

/** Everything below app/: no frameworks, no nondeterminism. */
const PURE_FILES = ['foundation', 'model', 'generation', 'gameplay'].map(
  (group) => `src/${group}/**/*.{ts,tsx}`,
);

const DEPENDENCY_RULE = 'see "Dependency rule" in docs/architecture.md';

const layerPolicies = LAYERS.map(({ name, only }, i) => ({
  from: { element: { type: name } },
  allow: {
    to: { element: { types: [...(only ?? LAYERS.slice(0, i).map((l) => l.name)), 'content'] } },
  },
}));

export default defineConfig(
  globalIgnores(['dist', 'coverage', 'test/smoke/out']),

  // 1. Base rule sets
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
  },
  {
    files: ['**/*.tsx'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  },
  {
    files: ['*.{js,ts}', 'scripts/**/*.mjs', 'test/**/*.{ts,mjs}'],
    languageOptions: { globals: globals.node },
  },

  // 2. Layer rule
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js'] } },
      'boundaries/elements': [
        ...[...LAYERS, { name: 'content', group: 'foundation' }].map(({ name, group }) => ({
          type: name,
          pattern: `src/${group}/${name}`,
          partialMatch: false,
        })),
      ],
      // The entry point may import anything, so it's left out of the layer rules.
      'boundaries/ignore': ['src/main.tsx'],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message: `{{ from.element.types.[0] }} may not import {{ to.element.types.[0] }}: ${DEPENDENCY_RULE}`,
          policies: layerPolicies,
        },
      ],
      'boundaries/no-unknown-files': 'error',
    },
  },

  // 3 and 4. Below app/: no frameworks, no nondeterminism (S0-4)
  {
    files: PURE_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-dom',
                'react/*',
                'three',
                'three/*',
                '@react-three/*',
                'zustand',
              ],
              message: `Framework imports are not allowed below app/: ${DEPENDENCY_RULE}`,
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use math/rng.ts, seeded from the world.' },
        { object: 'Date', property: 'now', message: 'Sim time comes from the clock.' },
        { object: 'performance', property: 'now', message: 'Sim time comes from the clock.' },
        {
          object: 'crypto',
          property: 'getRandomValues',
          message: 'Use math/rng.ts, seeded from the world.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'Sim time comes from the clock.',
        },
        {
          selector: "CallExpression[callee.name='Date']",
          message: 'Sim time comes from the clock.',
        },
      ],
    },
  },

  prettier,
);
