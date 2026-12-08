import js from '@eslint/js'
import nextPlugin from '@next/eslint-plugin-next'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const VIETNAMESE = '/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i'

const bannedSyntax = {
  focusedOrSkippedTest: {
    selector:
      'CallExpression > MemberExpression.callee[object.name=/^(it|test|describe)$/][property.name=/^(only|skip|todo)$/]',
    message: 'Không để .only/.skip/.todo trong code merge (docs/conventions/testing.md).',
  },
  vietnameseJsx: [
    { selector: `JSXText[value=${VIETNAMESE}]`, message: 'Chuỗi hiển thị đặt trong src/i18n/vi.ts.' },
    {
      selector: `JSXAttribute Literal[value=${VIETNAMESE}]`,
      message: 'Chuỗi hiển thị đặt trong src/i18n/vi.ts.',
    },
    {
      selector: `JSXExpressionContainer TemplateElement[value.raw=${VIETNAMESE}]`,
      message: 'Chuỗi hiển thị đặt trong src/i18n/vi.ts.',
    },
  ],
  floatMath: [
    { selector: 'CallExpression[callee.name="parseFloat"]', message: 'R9: tiền và số lượng là số nguyên.' },
    {
      selector: 'MemberExpression[property.name=/^(parseFloat|toFixed)$/]',
      message: 'R9: tiền và số lượng là số nguyên.',
    },
    {
      selector: 'BinaryExpression[operator="*"][left.callee.name="Number"][right.raw="1.0"]',
      message: 'R9: tiền và số lượng là số nguyên.',
    },
  ],
  routeBypass: {
    selector:
      'CallExpression[callee.object.name=/^(app|router)$/][callee.property.name=/^(get|post|put|patch|delete|all|on|doc|doc31)$/]',
    message: 'Khai báo route bằng defineRoute (docs/conventions/api.md).',
  },
  newDate: { selector: 'NewExpression[callee.name="Date"]', message: 'Dùng deps.now() trong service.' },
}

const restrictSyntax = (...rules) => ['error', bannedSyntax.focusedOrSkippedTest, ...rules.flat()]

const noNodeImports = { group: ['node:*'], message: 'Dùng Web API (runtime Workers).' }

const nodeGlobals = { console: 'readonly', process: 'readonly', URL: 'readonly' }

export default defineConfig(
  globalIgnores([
    '**/.next/',
    'apps/web/out/',
    '**/dist/',
    '**/.wrangler/',
    'coverage/',
    '**/playwright-report/',
    '**/test-results/',
    '**/next-env.d.ts',
    'apps/web/src/lib/api/schema.d.ts',
  ]),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-expect-error': true, 'ts-nocheck': true },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': restrictSyntax(),
    },
  },
  // Script chạy bằng Node trên máy / CI: console là đầu ra của chúng.
  {
    files: ['scripts/**/*.mjs', '.claude/hooks/*.mjs'],
    languageOptions: { globals: nodeGlobals },
    rules: { 'no-console': 'off' },
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: { module: 'writable' } } },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [jsxA11y.flatConfigs.strict, reactHooks.configs.flat.recommended],
    plugins: { '@next/next': nextPlugin },
    settings: { next: { rootDir: 'apps/web' } },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@kimhuyhoang/worker*', '**/worker/src/**'], message: 'Web không import worker.' },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    rules: { 'no-restricted-syntax': restrictSyntax(bannedSyntax.vietnameseJsx) },
  },
  {
    files: ['apps/worker/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': restrictSyntax(bannedSyntax.routeBypass),
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@hono/zod-openapi',
              importNames: ['createRoute'],
              message: 'Khai báo route bằng defineRoute (docs/conventions/api.md).',
            },
          ],
          patterns: [noNodeImports],
        },
      ],
    },
  },
  {
    files: ['apps/worker/src/routes/define-route.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [noNodeImports] }] },
  },
  {
    files: ['apps/worker/src/lib/logger.ts'],
    rules: { 'no-console': ['error', { allow: ['error'] }] },
  },
  {
    files: ['apps/worker/src/services/**/*.ts'],
    rules: {
      'no-restricted-syntax': restrictSyntax(bannedSyntax.floatMath, bannedSyntax.newDate),
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            noNodeImports,
            { group: ['hono', 'hono/*', '@hono/*'], message: 'Service không biết về HTTP.' },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/shared/src/money.ts'],
    rules: { 'no-restricted-syntax': restrictSyntax(bannedSyntax.floatMath) },
  },
  // Đặt cuối để thắng các khối trên: bắt mọi biến thể bỏ qua test (it.skipIf, describe.skip.each…).
  {
    files: ['**/*.{test,spec}.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^(only|skip|todo|skipIf|runIf|fixme|fails)$/]',
          message: 'Không bỏ qua hay khoanh test (docs/conventions/testing.md).',
        },
        {
          selector: 'ObjectPattern > Property[key.name="skip"]',
          message: 'Không bỏ qua test từ test context (docs/conventions/testing.md).',
        },
      ],
    },
  },
)
