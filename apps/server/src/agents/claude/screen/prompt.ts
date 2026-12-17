// What Claude Code shows at its prompt besides what is typed there.

import { isPromptTop } from './promptBox.js';

// Claude's own text at the prompt (what it suggests saying next, the example on a fresh prompt, the hint for
// its queue) is drawn faint: dimmed, or in its theme's grey (the light theme's is 256-colour 240). What is
// typed there is drawn in a colour or none, never all faint.
// eslint-disable-next-line no-control-regex -- styles are escape sequences
const STYLE = /\x1b\[([0-9;]*)m/g;

// The greys of the 256 colours: bright black, those of the colour cube between black and white, the ramp.
const greyOf256 = (n: number) => n === 8 || n >= 232 || [59, 102, 145, 188].includes(n);
const greyOfRgb = (r: number, g: number, b: number) => Math.max(r, g, b) - Math.min(r, g, b) <= 12;

type Faint = { dim: boolean; grey: boolean };

// Dim holds until 22 or a reset; the foreground until another or 39.
function restyle(f: Faint, params: string): void {
  const p = params.split(';').map((s) => (s === '' ? 0 : Number(s)));
  for (let i = 0; i < p.length; i++) {
    const n = p[i];
    if (n === 0) Object.assign(f, { dim: false, grey: false });
    else if (n === 2) f.dim = true;
    else if (n === 22) f.dim = false;
    else if (n === 39) f.grey = false;
    else if ((n >= 30 && n <= 37) || (n >= 91 && n <= 97)) f.grey = false;
    else if (n === 90) f.grey = true;
    else if (n === 38 || n === 48) {
      const [grey, used] = p[i + 1] === 5 ? [greyOf256(p[i + 2]), 2] : p[i + 1] === 2 ? [greyOfRgb(p[i + 2], p[i + 3], p[i + 4]), 4] : [false, 0];
      if (n === 38) f.grey = grey;
      i += used;
    }
  }
}

// The text after the prompt's ❯, and what of it is not faint.
function promptText(promptLine: string): { text: string; plain: string } {
  const after = promptLine.slice(promptLine.indexOf('❯') + 1);
  const f: Faint = { dim: false, grey: false };
  let text = '';
  let plain = '';
  let from = 0;
  const take = (t: string) => {
    text += t;
    if (!f.dim && !f.grey) plain += t;
  };
  for (const m of after.matchAll(STYLE)) {
    take(after.slice(from, m.index));
    restyle(f, m[1]);
    from = m.index + m[0].length;
  }
  take(after.slice(from));
  return { text: text.replace(/\u00a0/g, ' '), plain: plain.replace(/\u00a0/g, ' ') };
}

// What Claude shows at an empty prompt that is not something to say: the example on a fresh prompt and the
// hint for its queue.
const NOT_SAID = /^(?:Try "|Press up to edit queued messages)/;

// What Claude suggests saying next, faint at the empty prompt; null when the prompt shows nothing of it.
export function suggestionOn(styled: string): string | null {
  const line = styled.replace(/\n+$/, '').split('\n').findLast((l) => l.includes('❯'));
  if (!line) return null;
  const { text, plain } = promptText(line);
  if (plain.trim()) return null;
  const said = text.replace(/\s+/g, ' ').trim();
  return said && !NOT_SAID.test(said) ? said : null;
}

// The permission mode, from the line under the prompt: "bypass permissions", "accept edits", "plan mode",
// "auto mode"; null in the default mode, which shows none.
const MODE = /(?:⏵⏵|⏸)\s+([a-z][a-z ]*?) on\b/;

export function modeOn(screen: string): string | null {
  return MODE.exec(screen)?.[1] ?? null;
}

// What is typed at the prompt (❯ at the edge, right under the prompt's rule), or null when nothing is: text
// there that is all faint is Claude's own.
export function typedOn(screen: string, styled: string): string | null {
  const lines = screen.replace(/\n+$/, '').split('\n');
  const at = lines.findLastIndex((l, i) => l.startsWith('❯') && i > 0 && isPromptTop(lines[i - 1]));
  const typed = at < 0 ? '' : lines[at].slice(1).replace(/\u00a0/g, ' ').trim();
  if (!typed) return null;
  const promptLine = styled.split('\n').findLast((l) => l.includes('❯'));
  return promptLine && !promptText(promptLine).plain.trim() ? null : typed;
}
