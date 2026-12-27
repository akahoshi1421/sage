import { mkdir, realpath } from "node:fs/promises";
import path from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { createProjectFixture, type ProjectFixture } from "#/test/project-fixture";

import { runQuestionTest } from "./run-question-test";

let fixture: ProjectFixture | undefined;

afterEach(async () => {
  await fixture?.cleanup();
  fixture = undefined;
});

/** テストコマンドの代わりに、指定したスクリプトを Node で実行する宣言 */
const nodeScript = (script: string, cwd?: string) => ({
  command: process.execPath,
  args: ["-e", script],
  ...(cwd === undefined ? {} : { cwd }),
});

const projectWithTest = (test?: unknown) =>
  createProjectFixture({
    questions: [{ difficulty: "easy", number: 3, slug: "sum", test }],
  });

describe("sage test", () => {
  it("テストが通る回答は通過になる", async () => {
    // Arrange
    fixture = await projectWithTest(nodeScript("console.log('2 passed')"));

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("passed");
    expect(result.output).toContain("2 passed");
  });

  it("テストが通らない回答は失敗になり、テストの出力から原因が分かる", async () => {
    // Arrange
    fixture = await projectWithTest(
      nodeScript("console.error('expected 3, got 4'); process.exit(1)"),
    );

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("failed");
    expect(result.output).toContain("expected 3, got 4");
    expect(result.detail).toBe("exit code 1");
  });

  it("テストが終わらない回答は打ち切られて失敗になる", async () => {
    // Arrange
    fixture = await projectWithTest(nodeScript("setInterval(() => {}, 1000)"));

    // Act
    const result = await runQuestionTest(fixture.paths, 3, { timeoutMs: 200 });

    // Assert
    expect(result).toMatchObject({ status: "failed", detail: "timed out" });
  });

  it("スクリプト経由で起動されたテストも、終わらなければ打ち切られる", async () => {
    // Arrange
    fixture = await projectWithTest({ command: "sh", args: ["-c", "sleep 30; echo done"] });

    // Act
    const result = await runQuestionTest(fixture.paths, 3, { timeoutMs: 200 });

    // Assert
    expect(result).toMatchObject({ status: "failed", detail: "timed out" });
  });

  it("テストが用意されていない問題は、テスト無しとして扱われる", async () => {
    // Arrange
    fixture = await projectWithTest();

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("unavailable");
    expect(result.detail).toContain("test.json");
  });

  it("存在しない問題番号は、テスト無しとして扱われる", async () => {
    // Arrange
    fixture = await projectWithTest(nodeScript(""));

    // Act
    const result = await runQuestionTest(fixture.paths, 99);

    // Assert
    expect(result).toMatchObject({ status: "unavailable", detail: "question 99 not found" });
  });

  it("テストのコマンドが入っていない環境では、失敗ではなく実行できなかったことが分かる", async () => {
    // Arrange
    fixture = await projectWithTest({ command: "sage-no-such-test-runner" });

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("unavailable");
    expect(result.detail).toContain("sage-no-such-test-runner");
  });

  it("実行方法の書き方が間違っていると、実行できなかったことが分かる", async () => {
    // Arrange
    fixture = await projectWithTest({ args: ["test"] });

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("unavailable");
    expect(result.detail).toContain("invalid");
    expect(result.detail).toContain("command");
    expect(result.detail).not.toContain("\n");
  });

  it("playground を指定するとそこでテストが実行される", async () => {
    // Arrange
    fixture = await projectWithTest(nodeScript("console.log(process.cwd())", "playground"));
    const playground = path.join(fixture.paths.root, "playground");
    await mkdir(playground);

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("passed");
    expect(result.output.trim()).toBe(await realpath(playground));
  });

  it("プロジェクトの外ではテストを実行しない", async () => {
    // Arrange
    fixture = await projectWithTest(nodeScript("", ".."));

    // Act
    const result = await runQuestionTest(fixture.paths, 3);

    // Assert
    expect(result.status).toBe("unavailable");
    expect(result.detail).toContain("inside the project");
  });
});
