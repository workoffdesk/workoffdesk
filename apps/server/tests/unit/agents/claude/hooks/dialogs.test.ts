import { describe, expect, it } from 'vitest';
import { dialogReply, type Dialog, type Pick } from '../../../../../src/agents/claude/hooks/dialogs.js';
import type { Choices } from '../../../../../src/agents/claude/screen/choices.js';

// What a pick on the card on screen says to the hook Claude Code holds open for the dialog: a reply, an
// answer kept for a later question (and pressed as keys), or null: keys only.
const decision = (d: object) => ({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: d } });
const q = (question: string, labels: string[], multiSelect = false) => ({ question, header: 'H', multiSelect, options: labels.map((label) => ({ label, description: label })) });
const asking = (...questions: ReturnType<typeof q>[]): Dialog => ({ tool: 'AskUserQuestion', input: { questions }, given: {} });
const card = (context: string, labels: string[], typed = true): Choices => ({
  context,
  options: [...labels.map((label) => ({ label, detail: label })), ...(typed ? [{ label: 'Type something.', detail: '', typed: true as const }] : [])],
  cursor: 0,
});
const one = (index: number, label: string, text?: string): Pick => ({ index, label, ...(text !== undefined && { text }) });

const FRUIT = q('Which fruit?', ['Apple', 'Pear']);
const COLOUR = q('Which colour?', ['Red', 'Blue']);
const LETTERS = q('Which letters?', ['Alpha', 'Beta', 'Gamma'], true);
const fruitCard = card('☐ Fruit\n\nWhich fruit?', ['Apple', 'Pear']);
const colourCard = card('☑ Fruit  ☐ Colour\n\nWhich colour?', ['Red', 'Blue']);

describe('dialogReply', () => {
  describe("Claude's question", () => {
    it('answers the one question with the option picked', () => {
      const d = asking(FRUIT);
      expect(dialogReply(d, fruitCard, one(1, 'Pear'))).toEqual({ reply: decision({ behavior: 'allow', updatedInput: { ...d.input, answers: { 'Which fruit?': 'Pear' } } }) });
    });

    it('answers with the text of an answer of its own', () => {
      const d = asking(FRUIT);
      expect(dialogReply(d, fruitCard, one(2, 'Type something.', 'A fig'))).toEqual({ reply: decision({ behavior: 'allow', updatedInput: { ...d.input, answers: { 'Which fruit?': 'A fig' } } }) });
    });

    it('answers several ticked with their labels joined by a comma', () => {
      const d = asking(LETTERS);
      const letters = card('Which letters?', ['Alpha', 'Beta', 'Gamma']);
      expect(dialogReply(d, letters, { ticked: [0, 2], labels: ['Alpha', 'Beta', 'Gamma', 'Type something.'] })).toEqual({
        reply: decision({ behavior: 'allow', updatedInput: { ...d.input, answers: { 'Which letters?': 'Alpha, Gamma' } } }),
      });
    });

    it('keeps the answer to a question before the last, and replies with all of them at the last', () => {
      const d = asking(FRUIT, COLOUR);
      expect(dialogReply(d, fruitCard, one(1, 'Pear'))).toEqual({ keep: ['Which fruit?', 'Pear'] });
      const kept: Dialog = { ...d, given: { 'Which fruit?': 'Pear' } };
      expect(dialogReply(kept, colourCard, one(0, 'Red'))).toEqual({
        reply: decision({ behavior: 'allow', updatedInput: { ...d.input, answers: { 'Which fruit?': 'Pear', 'Which colour?': 'Red' } } }),
      });
    });

    it('knows the question by its text when two have the same options', () => {
      const d = asking(q('First?', ['Yes', 'No']), q('Second?', ['Yes', 'No']));
      const second = card('☑ First  ☐ Second\n\nSecond?', ['Yes', 'No']);
      expect(dialogReply({ ...d, given: { 'First?': 'No' } }, second, one(0, 'Yes'))).toEqual({
        reply: decision({ behavior: 'allow', updatedInput: { ...d.input, answers: { 'First?': 'No', 'Second?': 'Yes' } } }),
      });
    });

    it('knows a question whose text the screen wraps', () => {
      const d = asking(q('Which of the two deploy plans do you prefer?', ['Now', 'Later']));
      const wrapped = card('☐ Plan\n\nWhich of the two deploy\nplans do you prefer?', ['Now', 'Later']);
      expect(dialogReply(d, wrapped, one(0, 'Now'))).toMatchObject({ reply: expect.anything() });
    });

    it.each<[string, Dialog, Choices | null, Pick]>([
      ['no card on screen', asking(FRUIT), null, one(0, 'Apple')],
      ['a card of another question', asking(FRUIT), card('Which car?', ['Apple', 'Pear']), one(0, 'Apple')],
      ['a card whose options are not the question\'s', asking(FRUIT), card('Which fruit?', ['Apple', 'Plum']), one(0, 'Apple')],
      ['an option not on the card', asking(FRUIT), fruitCard, one(5, 'Fig')],
      ['an option whose label has changed', asking(FRUIT), fruitCard, one(0, 'Pear')],
      ['an answer of its own with no text', asking(FRUIT), fruitCard, one(2, 'Type something.')],
      ['an answer of its own that is blank', asking(FRUIT), fruitCard, one(2, 'Type something.', '  ')],
      ['one option picked of a question that takes several', asking(LETTERS), card('Which letters?', ['Alpha', 'Beta', 'Gamma']), one(0, 'Alpha')],
      ['several ticked of a question that takes one', asking(FRUIT), fruitCard, { ticked: [0], labels: ['Apple', 'Pear', 'Type something.'] }],
      ['the answer of its own ticked', asking(LETTERS), card('Which letters?', ['Alpha', 'Beta', 'Gamma']), { ticked: [3], labels: ['Alpha', 'Beta', 'Gamma', 'Type something.'] }],
      ['ticked labels that are not the card\'s', asking(LETTERS), card('Which letters?', ['Alpha', 'Beta', 'Gamma']), { ticked: [0], labels: ['Alpha', 'Beta'] }],
      ['the last question when an earlier one was answered at the Mac', asking(FRUIT, COLOUR), colourCard, one(0, 'Red')],
      ['questions that are not a list', { tool: 'AskUserQuestion', input: { questions: 'Which?' }, given: {} }, fruitCard, one(0, 'Apple')],
    ])('says nothing (keys) for %s', (_, d, shown, pick) => {
      expect(dialogReply(d, shown, pick)).toBeNull();
    });
  });

  describe("Claude's plan", () => {
    const plan: Dialog = { tool: 'ExitPlanMode', input: { plan: 'Do it', planFilePath: '/p.md' }, given: {} };
    const planCard = (labels: string[]) => card('Here is Claude\'s plan:\n\nDo it\n\nWould you like to proceed?', labels, false);
    const OPTIONS = ['Yes, and use auto mode', 'Yes, manually approve edits', 'Tell Claude what to change'];
    const allow = (mode: string) => ({ reply: decision({ behavior: 'allow', updatedInput: plan.input, updatedPermissions: [{ type: 'setMode', mode, destination: 'session' }] }) });

    it.each([
      ['Yes, and use auto mode', 'auto'],
      ['Yes, manually approve edits', 'default'],
      ['Yes, and auto-accept edits', 'acceptEdits'],
      ['Yes, and bypass permissions', 'bypassPermissions'],
    ])('goes ahead with "%s" in %s mode', (label, mode) => {
      expect(dialogReply(plan, planCard([label, 'Tell Claude what to change']), one(0, label))).toEqual(allow(mode));
    });

    it('tells Claude what to change with the text given', () => {
      expect(dialogReply(plan, planCard(OPTIONS), one(2, 'Tell Claude what to change', 'Write the test first'))).toEqual({
        reply: decision({ behavior: 'deny', message: 'Write the test first' }),
      });
    });

    it.each<[string, Choices | null, Pick]>([
      ['no card on screen', null, one(0, 'Yes, and use auto mode')],
      ['what to change with no text', planCard(OPTIONS), one(2, 'Tell Claude what to change')],
      ['an option it cannot name', planCard(['Yes, clear context and use auto mode', ...OPTIONS]), one(0, 'Yes, clear context and use auto mode')],
      ['an option whose label has changed', planCard(OPTIONS), one(0, 'Yes, manually approve edits')],
      ['ticks', planCard(OPTIONS), { ticked: [0], labels: OPTIONS }],
    ])('says nothing (keys) for %s', (_, shown, pick) => {
      expect(dialogReply(plan, shown, pick)).toBeNull();
    });
  });
});
