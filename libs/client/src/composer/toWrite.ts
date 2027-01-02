// A card's "write your own answer" asks the composer on screen for the keyboard: the answer is written there.
// Of several composers mounted (a screen left behind in a stack), the one shown last is the one on screen.
const listeners: (() => void)[] = [];

export const toWrite = {
  listen(focus: () => void): () => void {
    listeners.push(focus);
    return () => {
      const at = listeners.lastIndexOf(focus);
      if (at >= 0) listeners.splice(at, 1);
    };
  },
  ask(): void {
    listeners.at(-1)?.();
  },
};
