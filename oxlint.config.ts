import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["typescript", "react", "jsx-a11y", "unicorn", "oxc", "import", "promise", "node"],
  categories: {
    correctness: "error",
  },
  options: {
    typeAware: true,
  },
  env: {
    builtin: true,
  },
  ignorePatterns: [
    "**/public/**",
    "**/*.config.ts",
    "apps/marketing/**",
    "worker-configuration.d.ts",
  ],
  rules: {
    "no-unused-vars": "off",
    "typescript/no-unused-vars": [
      "warn",
      {
        vars: "all",
        varsIgnorePattern: "^_",
        args: "after-used",
        argsIgnorePattern: "^_",
      },
    ],
    "typescript/consistent-type-imports": "error",
    "typescript/no-misused-promises": [
      "error",
      {
        checksVoidReturn: {
          attributes: false,
        },
      },
    ],
    "typescript/no-explicit-any": "error",

    // Import hygiene
    "import/no-duplicates": "error",
    "import/consistent-type-specifier-style": ["error", "prefer-top-level"],
    "import/first": "error",
    "import/no-self-import": "error",
    "import/no-cycle": "error",
    "sort-imports": [
      "error",
      { ignoreDeclarationSort: true, ignoreCase: true, allowSeparatedGroups: true },
    ],

    // Promise safety
    "promise/param-names": "error",

    // Modern JS idioms (unicorn)
    "unicorn/prefer-node-protocol": "error",
    "unicorn/no-useless-undefined": "error",
    "unicorn/no-array-for-each": "error",
    "unicorn/prefer-string-replace-all": "error",
    "unicorn/explicit-length-check": "error",
    "unicorn/no-lonely-if": "error",
    "unicorn/prefer-string-slice": "error",
    "unicorn/prefer-array-some": "error",
    "unicorn/prefer-array-flat-map": "error",
    "unicorn/throw-new-error": "error",
    "unicorn/prefer-date-now": "error",

    // General
    "no-console": "error",
    "prefer-template": "error",
  },
  overrides: [
    {
      files: ["apps/web/src/**/*.{ts,tsx}", "apps/native/src/**/*.{ts,tsx}"],
      rules: {
        "react/rules-of-hooks": "error",
        "react/exhaustive-deps": "error",
      },
    },
    {
      files: ["apps/web/src/**/*.tsx", "apps/native/src/**/*.tsx"],
      rules: {
        "jsx-a11y/prefer-tag-over-role": "off", // the combobox needs roles
        "jsx-a11y/interactive-supports-focus": "error",
        "jsx-a11y/no-autofocus": "off", // used only where typing is the one thing to do
        "jsx-a11y/no-static-element-interactions": "off", // also flags mouse shortcuts
        "jsx-a11y/click-events-have-key-events": "error",
      },
    },
    {
      // Programs for the terminal, where printing is the point.
      files: ["scripts/**", "apps/*/scripts/**", "apps/scraper/**"],
      rules: { "no-console": "off" },
    },
    {
      files: ["**/*.{test,spec}.{ts,tsx}", "**/e2e/**"],
      rules: {
        "no-console": "off",
        "typescript/unbound-method": "off",
      },
    },
  ],
});
