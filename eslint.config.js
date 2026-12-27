import ts from "typescript-eslint";
export default [
  {
    ignores: [
      ".github/modernize/.runtime/**",
      "dist*/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...ts.configs.recommended,
];
