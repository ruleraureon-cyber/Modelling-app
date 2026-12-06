import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // TO CONFIRM: the final bundle id must be one the owner controls (reverse domain).
  appId: "app.modeller.studio",
  appName: "Modeller",
  webDir: "dist",
  backgroundColor: "#0e1013",
  ios: { contentInset: "never" },
  android: { allowMixedContent: false },
};

export default config;
