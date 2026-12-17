import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  branch: (branch) => {
    // Long-lived branches never expire: production (default) and dev.
    if (branch.isDefault || branch.name === "dev") {
      return {};
    }
    // Any other new branch is a short-lived experiment.
    if (!branch.exists) {
      return { ttl: "7d" };
    }
    return {};
  },
});
