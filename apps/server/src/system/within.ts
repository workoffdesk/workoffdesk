import { execFile, type ExecFileException } from 'node:child_process';

export class TookTooLong extends Error {
  constructor(bin: string) {
    super(`${bin} did not answer in time`);
    this.name = 'TookTooLong';
  }
}

// A program run with a deadline of its own, rather than execFile's timeout: once the event loop was held past it
// (the process stopped, the Mac asleep), that timeout fires before the program's exit is seen, cuts its output off
// and reports no error, so a listing reads as empty. Here whichever comes first counts, and a deadline first is
// TookTooLong, never an answer.
export function execWithin(
  bin: string,
  args: string[],
  o: { ms: number; env?: NodeJS.ProcessEnv; maxBuffer?: number },
): Promise<{ err: ExecFileException | null; stdout: string }> {
  return new Promise((resolve, reject) => {
    let late = false;
    const child = execFile(bin, args, { env: o.env, maxBuffer: o.maxBuffer ?? 16 * 1024 * 1024 }, (err, stdout) => {
      clearTimeout(deadline);
      if (late) reject(new TookTooLong(bin));
      else resolve({ err, stdout: String(stdout) });
    });
    const deadline = setTimeout(() => {
      late = true;
      child.kill('SIGKILL');
    }, o.ms);
  });
}
