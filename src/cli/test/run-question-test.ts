import { readFile } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

import { resolveInsideRoot } from "#/server/editor/project-files";
import { type CommandRunner, runCommand } from "#/server/marking/command";
import type { ProjectPaths } from "#/server/paths";
import { scanQuestionDirectories } from "#/server/questions/repository";

/** 問題のディレクトリに置く、テストの実行方法の宣言 (`/sage-create` がテストで判定できる問題にだけ書く) */
export const QUESTION_TEST_FILE = "test.json";

const questionTestSchema = z.object({
  /** テストを実行するコマンド (シェルを通さない) */
  command: z.string().min(1),
  args: z.array(z.string()).default([]),
  /** 実行ディレクトリ (プロジェクトのルートからの相対パス、例: `playground`)。省略するとルート */
  cwd: z.string().optional(),
});

export type QuestionTestResult = {
  /** unavailable: テストが無い、または実行できなかった (従来どおり要件の読み取りで採点する) */
  status: "passed" | "failed" | "unavailable";
  /** テストコマンドの出力 */
  output: string;
  /** 結果の補足 (失敗の終了コード、実行できなかった理由) */
  detail: string;
};

/** テストの既定のタイムアウト (5 分)。回答が無限ループしても終わるようにする */
export const DEFAULT_TEST_TIMEOUT_MS = 5 * 60 * 1000;

const unavailable = (detail: string): QuestionTestResult => ({
  status: "unavailable",
  output: "",
  detail,
});

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** 問題の `test.json` に書かれたテストを実行し、通過したかどうかを返す */
export async function runQuestionTest(
  paths: ProjectPaths,
  number: number,
  options: { runner?: CommandRunner; timeoutMs?: number } = {},
): Promise<QuestionTestResult> {
  const { runner = runCommand, timeoutMs = DEFAULT_TEST_TIMEOUT_MS } = options;
  const directories = await scanQuestionDirectories(paths);
  const directory = directories.find((candidate) => candidate.number === number);
  if (!directory) return unavailable(`question ${number} not found`);

  const file = path.join(directory.dir, QUESTION_TEST_FILE);
  const label = path.relative(paths.root, file);
  let json: unknown;
  try {
    json = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    const missing = error instanceof Error && "code" in error && error.code === "ENOENT";
    return unavailable(missing ? `no ${label}` : `cannot read ${label}: ${messageOf(error)}`);
  }
  const parsed = questionTestSchema.safeParse(json);
  if (!parsed.success) {
    // 結果は 1 行で伝える契約なので、zod の複数行のメッセージは使わない
    const issues = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
    );
    return unavailable(`invalid ${label}: ${issues.join("; ")}`);
  }
  const spec = parsed.data;

  const cwd = resolveInsideRoot(paths.root, spec.cwd ?? ".");
  if (!cwd) return unavailable(`cwd must be inside the project: ${spec.cwd}`);

  let result: Awaited<ReturnType<CommandRunner>>;
  try {
    result = await runner(
      { command: spec.command, args: spec.args },
      { cwd, timeoutMs, killTree: true },
    );
  } catch (error) {
    // cwd が無いときも Node は「コマンドが無い」と報告するので、実行した場所も添える
    return unavailable(
      `could not run ${spec.command} in ${path.relative(paths.root, cwd) || "."}: ${messageOf(error)}`,
    );
  }
  const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
  if (result.timedOut) return { status: "failed", output, detail: "timed out" };
  if (result.exitCode === null) return { status: "failed", output, detail: "killed by a signal" };
  if (result.exitCode !== 0) {
    return { status: "failed", output, detail: `exit code ${result.exitCode}` };
  }
  return { status: "passed", output, detail: "" };
}
