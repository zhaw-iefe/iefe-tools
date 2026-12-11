
// @ts-check
const eslint = require("@eslint/js");
const tseslint = require("typescript-eslint");
const angular = require("angular-eslint");

module.exports = [
  {
    ignores: ["**/*.spec.ts"],
  },

  {
    files: ["**/*.ts"],
    rules: eslint.configs.recommended.rules,
  },

  ...tseslint.configs.recommended.map(config => ({
    ...config,
    files: ["**/*.ts"],
  })),

  ...tseslint.configs.stylistic.map(config => ({
    ...config,
    files: ["**/*.ts"],
  })),

  ...angular.configs.tsRecommended,

  {
    files: ["**/*.ts"],
    processor: angular.processInlineTemplates,
    rules: {
      "@angular-eslint/component-selector": [
        "error",
        {
          type: "element",
          prefix: "app",
          style: "kebab-case",
        },
      ],

      "@angular-eslint/directive-selector": [
        "error",
        {
          type: "attribute",
          prefix: "app",
          style: "camelCase",
        },
      ],

      "@typescript-eslint/no-explicit-any": "warn",
    },
  },

  // Angular HTML templates
  {
    files: ["**/*.html"],
    ...angular.configs.templateRecommended[0],
    rules: {
      ...angular.configs.templateRecommended[0].rules,

      // Disable problematic template parser rules
      "@angular-eslint/template/banana-in-box": "off",
      "@angular-eslint/template/eqeqeq": "off",
    },
  },
];
