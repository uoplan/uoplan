/** Packages that ship untranspiled code. pnpm keeps the real files under `.pnpm`. */
const TRANSPILED = [
  "\\.pnpm",
  "(jest-)?react-native",
  "@react-native",
  "expo",
  "@expo",
  "@uoplan",
  "standard-navigation",
];

module.exports = {
  preset: "jest-expo",
  resolver: "<rootDir>/jest-resolver.js",
  moduleNameMapper: { "^@site/(.*)$": "<rootDir>/../web/src/$1" },
  setupFiles: ["react-native-gesture-handler/jestSetup.js"],
  setupFilesAfterEnv: ["<rootDir>/jest-setup.ts"],
  transformIgnorePatterns: [`node_modules/(?!${TRANSPILED.join("|")})`],
  // The first test loads the whole app.
  testTimeout: 30_000,
  testMatch: ["<rootDir>/src/**/*.test.ts?(x)"],
};
