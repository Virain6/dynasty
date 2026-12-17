import ts from "typescript-eslint";
export default [
  { ignores: ["dist*/**", "playwright-report/**", "test-results/**"] },
  ...ts.configs.recommended,
];
