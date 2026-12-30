import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    pool: "forks",
    poolOptions: {
      forks: {
        execArgv: ["--expose-gc"],
      },
    },
    projects: [
      {
        test: {
          name: "unit",
          include: ["packages/**/src/**/*.test.ts", "packages/**/src/**/*.test.tsx", "apps/**/src/**/*.test.ts"],
          exclude: ["**/*.golden.test.ts", "**/*.k4.test.ts", "**/*.k8.test.ts", "**/node_modules/**", "**/dist/**"],
          environment: "node",
        },
      },
      {
        test: {
          name: "golden",
          include: ["packages/**/src/**/*.golden.test.ts", "packages/**/src/**/*.k4.test.ts", "packages/**/src/**/*.k8.test.ts"],
          exclude: ["**/node_modules/**", "**/dist/**"],
          environment: "node",
          testTimeout: 60000,
          hookTimeout: 30000,
          poolOptions: {
            forks: {
              execArgv: ["--expose-gc"],
            },
          },
        },
      },
    ],
  },
});
