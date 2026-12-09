// Configuration ESLint « flat » (Expo SDK 58).
// Voir docs/CONTRIBUTING.md pour les conventions de code.
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  globalIgnores(['dist/*', '.expo/*', 'android/*', 'ios/*', 'supabase/functions/*', 'coverage/*']),
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    rules: {
      // Architecture : les écrans et composants n'accèdent jamais directement à Supabase.
      // Seuls `src/lib/supabase` et les repositories des features y ont droit.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@supabase/supabase-js',
              message:
                "Passez par un repository de feature (src/features/*/repositories) : pas d'accès direct à Supabase.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'src/lib/supabase/**',
      'src/features/*/repositories/**',
      'src/errors/**',
      '**/*.test.ts',
      '**/*.test.tsx',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
