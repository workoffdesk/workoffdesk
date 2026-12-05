import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { Tmux } from '../../../system/tmux.js';
import { keysToChoose, keysToTick, parseChoices, type Choices } from './choices.js';
import { canBackground } from './background.js';
import { isCompacting } from './compacting.js';
import { liveText } from './live.js';
import { parsePanel, type Panel } from './panel.js';
import { modeOn, suggestionOn, typedOn } from './prompt.js';

// What the session's screen holds for the chat: a choice asked for, a dialog open over the prompt, what
// Claude suggests saying next, and the permission mode.
// live: what Claude is writing and the transcript does not have yet, while it works. background: Claude Code
// offers to send the tool it runs in the foreground to the background.
export type ScreenRead = {
  choices: Choices | null;
  panel: Panel | null;
  suggestion: string | null;
  mode: string | null;
  live: string | null;
  background: boolean;
};

// The screen of a session whose Claude no longer runs: whatever the shell left there draws is not Claude's.
export const NOTHING_SHOWN: Omit<ScreenRead, 'live'> = { choices: null, panel: null, suggestion: null, mode: null, background: false };

// How far above the screen to look for the top edge of a dialog taller than it.
const PANEL_ABOVE = 200;
// Ctrl+S, and how long what it puts aside is given to leave the prompt, looked at this often.
const STASH = '\x13';
const STASH_SHOWS_MS = 1000;
const STASH_LOOK_MS = 50;
// A message of nothing but pictures' paths, which Claude Code takes in as the pictures some time after it is
// pasted, losing an Enter meanwhile; how long it is given to show once typed instead, looked at this often.
const PICTURE = String.raw`(?:"[^"\n]+\.(?:png|jpe?g|gif|webp)"|[^\s"]+\.(?:png|jpe?g|gif|webp))`;
const PICTURES_ONLY = new RegExp(String.raw`^[ \t]*${PICTURE}(?:[ \t]+${PICTURE})*[ \t]*$`, 'i');
const TYPED_SHOWS_MS = 2000;
const TYPED_LOOK_MS = 50;
// Ctrl+B, Claude Code's key to send the tool at work to the background.
const BACKGROUND = '\x02';
// How much of a plan file is sent to be read on the phone.
const PLAN_MAX = 20_000;

// Claude Code's TUI in a tmux session, as read off its screen and answered by keys. Sessions are tmux
// session names.
export class ClaudeScreen {
  constructor(
    private readonly tmux: Tmux,
    // The width Claude's lines are taken to wrap at when the window's own cannot be read.
    private readonly cols: number,
  ) {}

  // working: Claude is at work, so the text it is writing is read too. compacting: its spinner shows.
  async read(name: string, working: boolean): Promise<{ screen: ScreenRead; compacting: boolean }> {
    const [{ screen, above }, styled, joined, cols] = await Promise.all([
      this.tmux.screenAndAbove(name, PANEL_ABOVE),
      this.tmux.screenStyled(name).catch(() => ''),
      working ? this.tmux.screenJoined(name).catch(() => '') : Promise.resolve(''),
      working ? this.tmux.windowSize(name).then((s) => s.cols, () => this.cols) : Promise.resolve(this.cols),
    ]);
    const panel = parsePanel(screen, above);
    const choices = panel?.tasks ? null : withPlan(parseChoices(screen));
    const free = working && !choices && !panel;
    const live = free ? liveText(joined, cols) : null;
    const background = free && canBackground(joined);
    return { screen: { choices, panel, suggestion: suggestionOn(styled), mode: modeOn(screen), live, background }, compacting: isCompacting(screen) };
  }

  // What is typed at the prompt, or null when nothing is.
  async typed(name: string): Promise<string | null> {
    const [screen, styled] = await Promise.all([this.tmux.screen(name), this.tmux.screenStyled(name).catch(() => '')]);
    return typedOn(screen, styled);
  }

  // Puts what is typed at the prompt aside with Claude Code's stash (ctrl+s), which it puts back once the
  // next prompt is sent, so what is sent next goes in on its own. Pressed only over typed text: over an empty
  // prompt the key brings back what was put aside before. False when it did not go aside.
  async clearPrompt(name: string): Promise<boolean> {
    if ((await this.typed(name)) === null) return true;
    await this.tmux.leaveCopyMode(name);
    await this.tmux.sendRaw(name, STASH);
    for (let waited = 0; waited < STASH_SHOWS_MS; waited += STASH_LOOK_MS) {
      await new Promise((r) => setTimeout(r, STASH_LOOK_MS));
      if ((await this.typed(name)) === null) return true;
    }
    return false;
  }

  // Sends a message to the prompt, followed by Enter. One of nothing but pictures' paths is typed, so that it goes
  // as its words, and Enter is pressed once Claude shows them.
  async send(name: string, text: string): Promise<void> {
    if (!PICTURES_ONLY.test(text)) return this.tmux.paste(name, text);
    await this.tmux.sendRaw(name, text);
    for (let waited = 0; waited < TYPED_SHOWS_MS && (await this.typed(name)) === null; waited += TYPED_LOOK_MS) {
      await new Promise((r) => setTimeout(r, TYPED_LOOK_MS));
    }
    await this.tmux.sendRaw(name, '\r');
  }

  async choices(name: string, parse = parseChoices): Promise<Choices | null> {
    return parse(await this.tmux.screen(name));
  }

  // Takes option `index` if it is still `label` on screen; false when the screen has moved on. parse: how
  // the screen's choices are read, for a TUI other than Claude Code's drawn the same way. text: an answer of
  // one's own, for the option that is a field for one, typed into it and taken.
  async choose(name: string, index: number, label: string, parse = parseChoices, text?: string): Promise<boolean> {
    const c = await this.choices(name, parse);
    if (!c || c.options[index]?.label !== label) return false;
    if (text !== undefined && !c.options[index].typed) return false;
    await this.tmux.leaveCopyMode(name);
    await this.tmux.sendRaw(name, keysToChoose(c, index));
    if (text !== undefined) await this.tmux.paste(name, text);
    return true;
  }

  // Sends the tool Claude runs in the foreground to the background with Claude Code's key, if the screen still
  // offers it; false when it does not (the tool is over, or a dialog has the keyboard). The key goes to the
  // pane itself, past tmux's prefix, so it is pressed once.
  async toBackground(name: string): Promise<boolean> {
    if (!(await this.read(name, true)).screen.background) return false;
    await this.tmux.leaveCopyMode(name);
    await this.tmux.sendRaw(name, BACKGROUND);
    return true;
  }

  // Sends a question that takes several answers with the options at `ticked` ticked, if it is still the
  // one whose options were `labels`.
  async tick(name: string, ticked: number[], labels: string[]): Promise<boolean> {
    const c = await this.choices(name);
    if (!c?.submit || c.options.length !== labels.length || c.options.some((o, i) => o.label !== labels[i])) return false;
    if (ticked.some((i) => i >= c.options.length || c.options[i].typed)) return false;
    await this.tmux.leaveCopyMode(name);
    await this.tmux.sendRaw(name, keysToTick(c, ticked));
    return true;
  }
}

// A choice to go ahead with a plan, with the plan it names read from Claude Code's plans folder; the name
// is a bare file name, so nothing outside that folder is read.
function withPlan(c: Choices | null): Choices | null {
  if (!c?.planFile) return c;
  try {
    return { ...c, plan: readFileSync(join(homedir(), '.claude', 'plans', basename(c.planFile)), 'utf8').slice(0, PLAN_MAX) };
  } catch {
    return c;
  }
}
