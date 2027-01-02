import { Server } from "node:http";
import path from "node:path";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, type Plugin, lazyPlugins } from "vite-plus";

import { attachLspBridge } from "./src/server/lsp/bridge";

/** 開発サーバーでも言語サーバーの中継 (WebSocket) を使えるようにする (本番は sage start が行う) */
const sageLspBridge = (): Plugin => ({
  name: "sage-lsp-bridge",
  configureServer(server) {
    if (server.httpServer instanceof Server) {
      attachLspBridge(server.httpServer, {
        root: path.resolve(process.env.SAGE_ROOT ?? process.cwd()),
      });
    }
  },
});

/**
 * 配布するサーバー (dist/server) に依存をすべて同梱する。
 * 外部 import のままだと、利用者の環境で解決される依存のバージョンに動作が左右される
 * (ビルド時に無かった版が入ると、import 先のパッケージが存在しないことがある)。
 */
const bundleServerDependencies = (): Plugin => ({
  name: "sage-bundle-server-dependencies",
  apply: "build",
  config: () => ({ ssr: { noExternal: true } }),
});

// テストでは TanStack Start と言語サーバーの中継は要らない (React の変換だけ使う)
const isTest = process.env.VITEST !== undefined;

export default defineConfig({
  /** CLI (bin/sage.js から読み込まれる) を 1 ファイルにまとめる (`vp pack`) */
  pack: {
    entry: ["src/cli/index.ts"],
    outDir: "dist/cli",
    format: "esm",
    platform: "node",
    target: "node22",
    dts: false,
    clean: true,
  },
  fmt: {
    ignorePatterns: ["docs/**", ".claude/**", "src/routeTree.gen.ts"],
  },
  lint: {
    plugins: ["typescript", "vitest", "unicorn", "react", "import", "jsx-a11y"],
    jsPlugins: [
      "eslint-plugin-storybook",
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
    env: {
      browser: true,
      node: true,
      es2024: true,
    },
    categories: {
      correctness: "error",
      suspicious: "warn",
      perf: "warn",
    },
    rules: {
      "react/react-in-jsx-scope": "off",
      "import/no-unassigned-import": "off",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@chakra-ui/react",
              message:
                "UI では @chakra-ui/react を直接 import せず、#/components/ui のコンポーネントを使ってください (docs/コード設計.md)。",
            },
          ],
          patterns: [
            {
              group: ["@chakra-ui/react/*", "@emotion/*"],
              message:
                "UI では Chakra UI / Emotion を直接 import せず、#/components/ui のコンポーネントを使ってください (docs/コード設計.md)。",
            },
          ],
        },
      ],
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
    },
    overrides: [
      {
        files: ["src/components/ui/**", "src/theme/**", ".storybook/**"],
        rules: {
          "no-restricted-imports": "off",
        },
      },
      {
        files: ["**/*.stories.{ts,tsx}"],
        rules: {
          "react/rules-of-hooks": "off",
          "storybook/await-interactions": "error",
          "storybook/context-in-play-function": "error",
          "storybook/default-exports": "error",
          "storybook/hierarchy-separator": "warn",
          "storybook/no-redundant-story-name": "warn",
          "storybook/no-renderer-packages": "error",
          "storybook/prefer-pascal-case": "warn",
          "storybook/story-exports": "error",
          "storybook/use-storybook-expect": "error",
          "storybook/use-storybook-testing-library": "error",
        },
      },
      {
        files: [".storybook/main.{ts,js}"],
        rules: {
          "storybook/no-uninstalled-addons": "error",
        },
      },
    ],
    ignorePatterns: [
      "dist/**",
      ".output/**",
      ".tanstack/**",
      "storybook-static/**",
      "docs/**",
      ".claude/**",
      "src/routeTree.gen.ts",
    ],
  },
  /**
   * テストは 2 種類に分ける。
   * - ui: `*.test.tsx` — React 部品・画面のテスト (jsdom + Testing Library)
   * - logic: `*.test.ts` — サーバー処理や純粋なロジックのテスト (Node)
   */
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: ["src/**/*.test.tsx"],
          css: false,
          // ダイアログやアコーディオンの開閉を待つテストは CI の負荷で遅くなることがある
          testTimeout: 15_000,
        },
      },
      {
        extends: true,
        test: {
          name: "logic",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
    ],
  },
  resolve: { tsconfigPaths: true },
  plugins: lazyPlugins(() =>
    isTest
      ? [viteReact()]
      : [tanstackStart(), viteReact(), sageLspBridge(), bundleServerDependencies()],
  ),
});
