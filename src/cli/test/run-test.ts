import { resolveProjectPaths } from "#/server/paths";

import { type QuestionTestResult, runQuestionTest } from "./run-question-test";

const EXIT_CODES: Record<QuestionTestResult["status"], number> = {
  passed: 0,
  failed: 1,
  unavailable: 2,
};

/** `sage test <番号>`: /sage-mark が問題のテストを実行するために使う (終了コード 0: 通過、1: 失敗、2: テストが無い・実行できない) */
export async function runTest(number: number): Promise<number> {
  // 想定外のエラーを「テストの失敗」(終了コード 1) と取り違えさせない
  const result = await runQuestionTest(resolveProjectPaths(process.cwd()), number).catch(
    (error: unknown): QuestionTestResult => ({
      status: "unavailable",
      output: "",
      detail: error instanceof Error ? error.message : String(error),
    }),
  );
  if (result.output) console.log(result.output);
  console.log(`sage test: ${result.status}${result.detail ? ` (${result.detail})` : ""}`);
  return EXIT_CODES[result.status];
}
