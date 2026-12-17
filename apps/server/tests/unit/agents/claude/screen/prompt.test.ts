import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { suggestionOn, typedOn } from '../../../../../src/agents/claude/screen/prompt.js';

// What is typed at Claude's prompt, so nothing is typed after it: from the screen, and its styled copy, which
// tells Claude's dimmed suggestion from text typed there.
const screenOf = (name: string) => readFileSync(new URL(`../../../../fixtures/screens/${name}.txt`, import.meta.url), 'utf8');
const IDLE = screenOf('idle-input');
const withPrompt = (rest: string) => IDLE.replace('❯\u00a0\n', `❯\u00a0${rest}\n`);

describe('typedOn', () => {
  it('finds the prompt empty', () => {
    expect(IDLE).toContain('❯\u00a0\n');
    expect(typedOn(IDLE, '\x1b[39m❯\u00a0\n')).toBeNull();
  });

  it("finds text typed at a prompt whose rule has the session's name on it", () => {
    const named = screenOf('idle-named-prompt').replace('❯\u00a0\n', '❯\u00a0half a thought\n');
    expect(typedOn(named, '\x1b[39m❯\u00a0half a thought\n')).toBe('half a thought');
  });

  it('finds text typed there', () => {
    expect(typedOn(withPrompt('half a thought'), '\x1b[39m❯\u00a0half a thought\n')).toBe('half a thought');
  });

  // Claude Code 2.1.296 dims the example word by word, the spaces between left plain.
  it.each([
    ['what Claude suggests saying next', 'commit this', '\x1b[2mcommit this\x1b[0m'],
    ['the example on a fresh prompt', 'Try "fix lint errors"', '\x1b[2mTry "fix lint errors"\x1b[0m'],
    ['the example dimmed word by word', 'Try "how does it work?"', '\x1b[2mTry\x1b[0m \x1b[2m"how\x1b[0m \x1b[2mdoes\x1b[0m \x1b[2mit\x1b[0m \x1b[2mwork?"\x1b[0m'],
  ])('does not take %s, dimmed, for text typed', (_, dimmed, styled) => {
    expect(typedOn(withPrompt(dimmed), `\x1b[39m❯\u00a0${styled}\n`)).toBeNull();
  });

  // Dim lasts until it is turned off (0, 22, or a bare reset), whatever else changes on the way.
  it.each([
    ['dimmed with its colour changed after', '\x1b[2m\x1b[39mcommit this\x1b[0m'],
    ['dimmed along with a colour', '\x1b[2;39mcommit this\x1b[0m'],
    ['dimmed in two runs of colour', '\x1b[2m\x1b[38;5;241mcommit \x1b[39mthis\x1b[m'],
    ['dimmed to the end of the line', '\x1b[2mcommit this'],
  ])('does not take a suggestion %s for text typed', (_, styled) => {
    expect(typedOn(withPrompt('commit this'), `\x1b[39m❯\u00a0${styled}\n`)).toBeNull();
  });

  it.each([
    ['dim turned off', '\x1b[2mfix\x1b[22m it'],
    ['a full reset', '\x1b[2mfix\x1b[0m it'],
    ['a bare reset', '\x1b[2mfix\x1b[m it'],
    ['a reset that turns something else on', '\x1b[2mfix\x1b[0;1m it'],
  ])('finds text typed after %s', (_, styled) => {
    expect(typedOn(withPrompt('fix it'), `\x1b[39m❯\u00a0${styled}\n`)).toBe('fix it');
  });

  // Claude Code 2.1.296, a message in its queue while it works: the prompt shows how to edit it, dimmed.
  it('does not take the hint shown while a message waits in Claude\'s queue for text typed', () => {
    const screen = screenOf('queued-message');
    expect(screen).toContain('❯\u00a0Press up to edit queued messages\n');
    const styled = '\x1b[38;5;241m\x1b[48;5;255m❯\u00a0fourth message queued here\x1b[39m\n\x1b[38;5;241m❯\u00a0\x1b[2m\x1b[39mPress up to edit queued messages\x1b[0m\n';
    expect(typedOn(screen, styled)).toBeNull();
  });

  // Claude Code 2.1.349 with the light theme draws its suggestion and example in a grey of its own instead.
  it.each([
    ['in the light theme\'s 256-colour grey', '\x1b[38;5;240mcommit this\x1b[39m'],
    ['in another 256-colour grey of the cube', '\x1b[38;5;102mcommit this\x1b[39m'],
    ['in bright black, as ANSI themes draw it', '\x1b[90mcommit this\x1b[39m'],
    ['in a true-colour grey', '\x1b[38;2;153;153;153mcommit this\x1b[39m'],
    ['in grey along with dim turned off', '\x1b[2m\x1b[38;5;240mcommit\x1b[22m this\x1b[0m'],
  ])('does not take a suggestion drawn %s for text typed', (_, styled) => {
    expect(typedOn(withPrompt('commit this'), `\x1b[39m❯\u00a0${styled}\n`)).toBeNull();
  });

  it.each([
    ['its grey turned off', '\x1b[38;5;240mfix\x1b[39m it'],
    ['a reset', '\x1b[90mfix\x1b[0m it'],
    ['a colour that is not grey', '\x1b[38;5;240mfix\x1b[38;5;33m it\x1b[39m'],
    ['one of the basic colours', '\x1b[90mfix\x1b[31m it\x1b[39m'],
  ])('finds text typed after %s', (_, styled) => {
    expect(typedOn(withPrompt('fix it'), `\x1b[39m❯\u00a0${styled}\n`)).toBe('fix it');
  });

  it.each([
    ['a 256-colour blue', '\x1b[38;5;33m/clear\x1b[39m'],
    ['a true colour', '\x1b[38;2;215;119;87m/clear\x1b[39m'],
    ['red', '\x1b[31m/clear\x1b[39m'],
  ])('finds text typed in %s', (_, styled) => {
    expect(typedOn(withPrompt('/clear'), `\x1b[39m❯\u00a0${styled}\n`)).toBe('/clear');
  });

  it('finds text typed in front of a dimmed word', () => {
    expect(typedOn(withPrompt('fix it'), '\x1b[39m❯\u00a0fix \x1b[2mit\x1b[0m\n')).toBe('fix it');
  });

  // Not knowing which, it is taken as typed: what is typed then waits rather than going after someone's words.
  it('takes text there as typed when the styled screen says nothing of it', () => {
    expect(typedOn(withPrompt('half a thought'), '')).toBe('half a thought');
  });

  it('finds no prompt on a screen without one', () => {
    expect(typedOn(screenOf('ask-user-question'), '')).toBeNull();
  });
});

describe('suggestionOn', () => {
  it("does not take the hint shown while a message waits in Claude's queue for something to say", () => {
    expect(suggestionOn('\x1b[38;5;241m❯\u00a0\x1b[2m\x1b[39mPress up to edit queued messages\x1b[0m\n')).toBeNull();
  });

  it.each([
    ['dimmed', '\x1b[2mcommit this\x1b[0m'],
    ["in the light theme's grey", '\x1b[38;5;240mcommit this\x1b[39m'],
    ['in bright black', '\x1b[90mcommit this\x1b[39m'],
    ['dimmed word by word', '\x1b[2mcommit\x1b[0m \x1b[2mthis\x1b[0m'],
  ])('finds what Claude suggests saying next, drawn %s', (_, styled) => {
    expect(suggestionOn(`\x1b[39m❯\u00a0${styled}\n`)).toBe('commit this');
  });

  it.each([
    ['dimmed', '\x1b[2mTry "fix lint errors"\x1b[0m'],
    ["in the light theme's grey", '\x1b[38;5;240mTry "how do I log an error?"\x1b[39m'],
  ])('does not take the example on a fresh prompt, drawn %s, for something to say', (_, styled) => {
    expect(suggestionOn(`\x1b[39m❯\u00a0${styled}\n`)).toBeNull();
  });

  it.each([
    ['text typed', '\x1b[39m❯\u00a0half a thought\n'],
    ['text typed in front of a grey word', '\x1b[39m❯\u00a0fix \x1b[38;5;240mit\x1b[39m\n'],
    ['an empty prompt', '\x1b[39m❯\u00a0\n'],
  ])('finds nothing suggested over %s', (_, styled) => {
    expect(suggestionOn(styled)).toBeNull();
  });
});
