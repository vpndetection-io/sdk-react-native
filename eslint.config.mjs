import { lib, typeChecked } from "@mslmio/eslint-config";

export default [
  // scripts/ci-app.tsx is the App.tsx of another project, the app CI builds.
  { ignores: ["dist/**", "node_modules/**", "android/**", "ios/**", "scripts/ci-app.tsx"] },
  ...lib,
  typeChecked(import.meta.dirname),
];
