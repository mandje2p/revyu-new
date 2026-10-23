import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

/**
 * Lint du front (src/) et du serveur (server/src/) : règles recommandées JavaScript + TypeScript,
 * règles des hooks React côté front. `npm run lint` doit rester à 0 erreur et 0 avertissement.
 */
export default tseslint.config(
  { ignores: ["dist", "node_modules", "server/dist", "server/node_modules", "public", "api", "coverage"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: { ecmaVersion: 2022 },
    rules: {
      // Variables volontairement ignorées : préfixe « _ ».
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Règle de confort du rechargement à chaud (dev uniquement) : les contextes exportent leur hook
      // à côté du fournisseur, et quelques modules partagent des helpers avec leur composant.
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["server/src/**/*.ts", "*.config.{ts,js}"],
    languageOptions: { globals: globals.node },
  },
  {
    // Tests : doublures et accès souples aux modules simulés.
    files: ["**/*.test.{ts,tsx}", "src/test/**"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
);
