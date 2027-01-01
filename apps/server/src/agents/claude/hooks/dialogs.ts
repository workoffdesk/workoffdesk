import type { Choices } from '../screen/choices.js';

// A dialog Claude Code holds a PermissionRequest hook open for while it is on screen: Claude's questions or
// its plan. given: the answers sent from here to its questions before the one on screen.
export type Dialog = { tool: 'AskUserQuestion' | 'ExitPlanMode'; input: Record<string, unknown>; given: Record<string, string> };

// A pick on the card on screen, as the phone sends it: one option (with the text of an answer of one's own),
// or the options ticked of a question that takes several, with the labels of all the card's options.
export type Pick = { index: number; label: string; text?: string } | { ticked: number[]; labels: string[] };

// What the hook is told (reply), an answer to keep until the last question while keys move the screen on to
// the next (keep), or null: the hook cannot say it, and keys answer on screen as before.
export type DialogStep = { reply: object } | { keep: [question: string, answer: string] } | null;

const MULTIPLE = ', ';
// The plan's options that go ahead, by the mode they go ahead in. One that also clears the context is
// pressed as keys: the hook has no word for it.
const PLAN_MODES: [RegExp, string][] = [
  [/\bauto mode\b/i, 'auto'],
  [/\bbypass permissions\b/i, 'bypassPermissions'],
  [/\baccept edits\b/i, 'acceptEdits'],
  [/\bmanually approve\b/i, 'default'],
];
const CLEARS = /\bclear context\b/i;
const WHAT_TO_CHANGE = /\bwhat to change\b/i;

const decision = (d: object) => ({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: d } });
const words = (s: string) => s.replace(/\s+/g, ' ').trim();
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function dialogReply(d: Dialog, shown: Choices | null, pick: Pick): DialogStep {
  if (!shown) return null;
  return d.tool === 'ExitPlanMode' ? planReply(d, shown, pick) : questionReply(d, shown, pick);
}

type Question = { question: string; labels: string[]; multiSelect: boolean };

function questionsOf(input: Record<string, unknown>): Question[] | null {
  if (!Array.isArray(input.questions)) return null;
  const qs = input.questions.filter(isRecord).map((q) => ({
    question: typeof q.question === 'string' ? q.question : '',
    labels: (Array.isArray(q.options) ? q.options : []).map((o) => (isRecord(o) && typeof o.label === 'string' ? o.label : '')),
    multiSelect: q.multiSelect === true,
  }));
  return qs.length === input.questions.length && qs.every((q) => q.question) ? qs : null;
}

function questionReply(d: Dialog, shown: Choices, pick: Pick): DialogStep {
  const qs = questionsOf(d.input);
  if (!qs) return null;
  const listed = shown.options.filter((o) => !o.typed).map((o) => o.label);
  const at = qs.findIndex((q) => words(shown.context).endsWith(words(q.question)) && q.labels.join('\n') === listed.join('\n'));
  if (at < 0) return null;
  const q = qs[at];
  const answer = answerOf(q, shown, pick);
  if (answer === null) return null;
  if (at < qs.length - 1) return { keep: [q.question, answer] };
  if (qs.slice(0, at).some((earlier) => !(earlier.question in d.given))) return null;
  return { reply: decision({ behavior: 'allow', updatedInput: { ...d.input, answers: { ...d.given, [q.question]: answer } } }) };
}

function answerOf(q: Question, shown: Choices, pick: Pick): string | null {
  if ('ticked' in pick) {
    if (!q.multiSelect || pick.labels.join('\n') !== shown.options.map((o) => o.label).join('\n')) return null;
    const ticked = pick.ticked.map((i) => shown.options[i]);
    if (!ticked.length || ticked.some((o) => !o || o.typed)) return null;
    return ticked.map((o) => o.label).join(MULTIPLE);
  }
  const option = shown.options[pick.index];
  if (q.multiSelect || option?.label !== pick.label) return null;
  if (!option.typed) return option.label;
  return pick.text?.trim() ? pick.text : null;
}

function planReply(d: Dialog, shown: Choices, pick: Pick): DialogStep {
  if ('ticked' in pick) return null;
  const option = shown.options[pick.index];
  if (option?.label !== pick.label) return null;
  if (WHAT_TO_CHANGE.test(option.label)) return pick.text?.trim() ? { reply: decision({ behavior: 'deny', message: pick.text }) } : null;
  if (CLEARS.test(option.label)) return null;
  const mode = PLAN_MODES.find(([label]) => label.test(option.label))?.[1];
  if (!mode) return null;
  return { reply: decision({ behavior: 'allow', updatedInput: d.input, updatedPermissions: [{ type: 'setMode', mode, destination: 'session' }] }) };
}
