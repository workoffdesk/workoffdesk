import { describe, expect, it, vi } from 'vitest';
import { toWrite } from '../../src/composer/toWrite';

describe('toWrite', () => {
  it('tells the composer on screen to take the keyboard, once asked', () => {
    const focus = vi.fn();
    const off = toWrite.listen(focus);
    toWrite.ask();
    expect(focus).toHaveBeenCalledTimes(1);
    off();
    toWrite.ask();
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('tells only the composer shown last, as the one on screen', () => {
    const behind = vi.fn();
    const front = vi.fn();
    const offBehind = toWrite.listen(behind);
    const offFront = toWrite.listen(front);
    toWrite.ask();
    expect([behind.mock.calls.length, front.mock.calls.length]).toEqual([0, 1]);
    offFront();
    toWrite.ask();
    expect(behind).toHaveBeenCalledTimes(1);
    offBehind();
  });
});
