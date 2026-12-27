import { spawn } from "node:child_process";

import type { SageConfig } from "../config";

export type MarkCommand = {
  command: string;
  args: string[];
};

/** 設定されたエージェントで sage-mark スキルを実行するコマンド (Claude Code は /名前、Codex は $名前) */
export function buildMarkCommand(agent: SageConfig["agent"], number: number): MarkCommand {
  switch (agent) {
    case "claude":
      return { command: "claude", args: ["-p", `/sage-mark ${number}`] };
    case "codex":
      return { command: "codex", args: ["exec", `$sage-mark ${number}`] };
  }
}

export type CommandResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
};

export type CommandRunner = (
  command: MarkCommand,
  options: {
    cwd: string;
    timeoutMs: number;
    /** コマンドが起動したプロセスもまとめて止める (スクリプト経由で起動されたテストランナーなど)。Windows ではコマンドだけを止める */
    killTree?: boolean;
  },
) => Promise<CommandResult>;

const TERMINATION_SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

/** SIGTERM で終わらないプロセスを強制終了するまでの猶予 */
const KILL_GRACE_MS = 2000;

/** 子プロセスとしてコマンドを実行し、出力をまとめて返す */
export const runCommand: CommandRunner = (command, { cwd, timeoutMs, killTree = false }) =>
  new Promise((resolve, reject) => {
    // まとめて止めるときは、プロセスグループごと止められるようグループのリーダーとして起動する
    const ownGroup = killTree && process.platform !== "win32";
    const child = spawn(command.command, command.args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
      detached: ownGroup,
    });
    const kill = (signal: NodeJS.Signals) => {
      try {
        if (ownGroup && child.pid !== undefined) process.kill(-child.pid, signal);
        else child.kill(signal);
      } catch {
        // 既に終了している
      }
    };
    // 別のグループにした子には端末の Ctrl+C などが届かないので、自分が止められたら子も止める
    const stop = () => kill("SIGTERM");
    if (ownGroup) for (const signal of TERMINATION_SIGNALS) process.on(signal, stop);

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let killTimer: NodeJS.Timeout | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      kill("SIGTERM");
      killTimer = setTimeout(() => kill("SIGKILL"), KILL_GRACE_MS);
    }, timeoutMs);
    const cleanUp = () => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      for (const signal of TERMINATION_SIGNALS) process.off(signal, stop);
    };

    // 文字列として受け取る (チャンクの境目で分かれたマルチバイト文字が壊れない)
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      cleanUp();
      reject(error);
    });
    child.on("close", (exitCode) => {
      cleanUp();
      resolve({ stdout, stderr, exitCode, timedOut });
    });
  });
