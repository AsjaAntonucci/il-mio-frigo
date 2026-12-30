import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const CODICE_SCRITTO = { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Il testo si scrive come testo, mai come codice.' }

export default tseslint.config(
  { ignores: ['dist', 'dist-*', 'node_modules', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  reactHooks.configs.flat['recommended-latest'],
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: { '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }] },
  },
  {
    // L'unico posto dove si inserisce codice scritto è IconaProdotto.tsx, che riceve solo i nostri disegni.
    files: ['**/*.tsx'],
    ignores: ['src/componenti/IconaProdotto.tsx'],
    rules: { 'no-restricted-syntax': ['error', CODICE_SCRITTO] },
  },
  {
    // Un solo modo di fare un pulsante: colore e posto dipendono dal tipo (progetto, sezione 7.2).
    files: ['src/**/*.tsx', 'campionario/**/*.tsx'],
    ignores: ['src/componenti/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        CODICE_SCRITTO,
        { selector: "JSXOpeningElement[name.name='button']", message: 'Usa <Bottone tipo="…">.' },
        { selector: "JSXOpeningElement[name.name='input'] > JSXAttribute[name.name='type'][value.value=/^(button|submit|reset|image)$/]", message: 'Usa <Bottone tipo="…">.' },
      ],
      'no-restricted-imports': ['error', { patterns: [{ regex: 'componenti/ui/button', message: 'Usa <Bottone tipo="…"> da @/componenti/Bottone.tsx.' }] }],
    },
  },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
)
