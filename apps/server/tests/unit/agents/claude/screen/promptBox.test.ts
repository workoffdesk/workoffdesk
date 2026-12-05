import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isPromptTop } from '../../../../../src/agents/claude/screen/promptBox.js';

const screen = (name: string) => readFileSync(new URL(`../../../../fixtures/screens/${name}.txt`, import.meta.url), 'utf8');
const lineAbovePrompt = (name: string) => {
  const lines = screen(name).split('\n');
  const at = lines.findLastIndex((l) => /^[❯!]/.test(l));
  expect(at).toBeGreaterThan(0);
  return lines[at - 1];
};

describe('isPromptTop', () => {
  it.each(['idle-input', 'idle-named-prompt', 'idle-long-name-prompt'])(
    'sees the rule over the prompt, with or without a name on it, however long: %s',
    (name) => expect(isPromptTop(lineAbovePrompt(name))).toBe(true),
  );

  // A name as wide as the screen leaves no dashes before it.
  it.each(['─── x ─', `───────── ${'a'.repeat(200)} ─`, '─'.repeat(120), ` ${'a'.repeat(96)}… ─`, '─ x ─'])('sees a rule %#', (line) => expect(isPromptTop(line)).toBe(true));

  it.each(['', '  ⏺ main', '❯ ', '─', '│ ─────────', 'text ──────────', '  text ─', ' text', '  ⎿  Done ─'])('sees no rule in %j', (line) => expect(isPromptTop(line)).toBe(false));
});
