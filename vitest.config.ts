import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    fileParallelism: false,
    maxWorkers: 1,
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          exclude: ["tests/web/webui.test.ts", "tests/web/webui.test.tsx", "tests/web/app/**/*.test.tsx"],
        },
      },
      {
        test: {
          name: "web",
          environment: "jsdom",
          include: ["tests/web/webui.test.ts", "tests/web/webui.test.tsx", "tests/web/app/**/*.test.tsx"],
        },
      },
    ],
  },
});
