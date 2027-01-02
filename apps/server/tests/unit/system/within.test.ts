import { describe, expect, it } from 'vitest';
import { execWithin, TookTooLong } from '../../../src/system/within.js';

// The event loop held, as when the process is stopped or the Mac sleeps and wakes.
const hold = (ms: number) => {
  const until = Date.now() + ms;
  while (Date.now() < until);
};

describe('execWithin', () => {
  it('gives what the program printed, and its failure as it is', async () => {
    expect(await execWithin('/bin/echo', ['hi'], { ms: 5_000 })).toEqual({ err: null, stdout: 'hi\n' });
    const { err, stdout } = await execWithin('/bin/sh', ['-c', 'echo part; exit 3'], { ms: 5_000 });
    expect(err?.code).toBe(3);
    expect(stdout).toBe('part\n');
  });

  it('stops a program that takes longer than it is given', async () => {
    const started = Date.now();
    await expect(execWithin('/bin/sleep', ['10'], { ms: 100 })).rejects.toBeInstanceOf(TookTooLong);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  // Node's own timeout, overdue once the loop runs again, cuts the output off and reports no error at all.
  it('does not take a program it was held past for one that printed nothing', async () => {
    const looking = execWithin('/bin/echo', ['hi'], { ms: 100 });
    hold(600);
    await expect(looking).rejects.toBeInstanceOf(TookTooLong);
  });
});
