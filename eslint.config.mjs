import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: ["dist/**/*", "node_modules/**/*", "android/**/*", "backend/**/*", "frontend/**/*", "server.js"]
  },
  firebaseRulesPlugin.configs["flat/recommended"]
];
