import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

describe("README 文档", () => {
  test("包含稳定的使用说明、安全、分发和测试章节", async () => {
    const readme = await readProjectFile("README.md");

    for (const heading of [
      "## 评审者快速开始",
      "## 项目概述",
      "## 安装",
      "## CLI 命令参考",
      "## 演示场景",
      "## 配置",
      "## WebUI",
      "## 安全边界",
      "## 测试",
      "## 分发",
      "## 部署",
      "## CI 与交付证据",
      "## 第三方依赖与许可证",
      "## 目录结构",
      "## 已知限制",
    ]) {
      expect(readme).toContain(heading);
    }

    expect(readme).toContain("https://nju-agentharness-demo.onrender.com/");
    expect(readme).toContain("npm ci");
    expect(readme).toContain("npm run ci:offline");
    expect(readme).toContain("nju-agent-harness-win-x64");
    expect(readme).toContain("未签名");
  });

  test("列出直接运行时依赖、用途和许可证列", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).toContain("| 依赖 | 用途 | 许可证 |");
    for (const dependency of ["@fastify/static", "commander", "dotenv", "fastify", "keytar", "zod"]) {
      expect(readme).toContain(`| \`${dependency}\` |`);
    }
  });
});
