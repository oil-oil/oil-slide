import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { basename } from "node:path";
import { z } from "zod";

const run = promisify(execFile);
export type CliReceipt = Record<string, unknown>;

export class CliFailure extends Error {
  constructor(
    message: string,
    readonly exitCode: number | null = null,
    readonly receipt: CliReceipt = {},
    readonly stderr = "",
  ) {
    super(message);
  }
}

const object = z.record(z.string(), z.unknown());
function decode(raw: string): CliReceipt | undefined {
  try {
    return object.parse(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

function failure(script: string, result: CliReceipt, code: number, stderr: string) {
  const issues = (result.audit as CliReceipt | undefined)?.issues;
  const detail = result.error || (Array.isArray(issues) && issues.join("\n")) ||
    stderr.trim() || "script did not report success";
  return new CliFailure(`${script} (exit ${code}): ${String(detail)}`, code, result, stderr);
}

/** Parse the entire JSON document. Never parse a truncated stdout tail or a prior report file. */
export async function runCli(
  bin: string, path: string, args: string[], cwd: string,
  options: { signal?: AbortSignal; timeout?: number; maxBuffer?: number } = {},
) {
  const script = basename(path);
  const timeout = options.timeout ?? 60_000;
  let stdout: string;
  let stderr: string;
  let exitCode = 0;
  try {
    ({ stdout, stderr } = await run(bin, [path, ...args, "--json"], {
      cwd, signal: options.signal, timeout, maxBuffer: options.maxBuffer ?? 16 * 1024 * 1024,
      encoding: "utf8", killSignal: "SIGKILL",
    }));
  } catch (e) {
    options.signal?.throwIfAborted();
    const err = e as Error & { code?: string | number; killed?: boolean; stderr?: string; stdout?: string };
    stderr = err.stderr ?? "";
    stdout = err.stdout ?? "";
    if (typeof err.code !== "number" || err.killed) {
      const reason = err.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" ? "output exceeds buffer" :
        err.killed ? `timeout after ${timeout}ms` : err.message;
      throw new CliFailure(`${script}: ${reason}`, null, {}, stderr);
    }
    exitCode = err.code;
  }
  options.signal?.throwIfAborted();
  const result = decode(stdout);
  if (!result) {
    if (exitCode !== 0) throw failure(script, decode(stderr) ?? {}, exitCode, stderr);
    throw new CliFailure(`${script}: missing or malformed JSON output`, exitCode, {}, stderr);
  }
  // A strict verifier can return exit 1 for a completed check with fidelity advice.
  const verification = script === "verify_deck.py" && exitCode === 1 && result.ok === false &&
    result.verification_ok === false && ["pass", "fail"].includes(String(result.verdict));
  const listing = script === "fill_media_slot.py" && args.includes("--list") &&
    result.ok === undefined && Array.isArray(result.slots);
  if (!verification && (exitCode !== 0 || (result.ok !== true && !listing))) {
    throw failure(script, result, exitCode, stderr);
  }
  return { result, exitCode, stderr };
}
