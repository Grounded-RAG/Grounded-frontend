import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  // Keep compiler migration diagnostics visible while this React 18 app adopts them.
  { rules: { "react-hooks/set-state-in-effect": "warn", "react-hooks/use-memo": "warn" } },
  globalIgnores([".next/**", "out/**", "dist/**", "next-env.d.ts"]),
]);
