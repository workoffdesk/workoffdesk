import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const source = readFileSync(new URL('../src/theme.ts', import.meta.url), 'utf8');
const block = (name) => source.match(new RegExp(`const ${name}[^{]*\\{([\\s\\S]*?)\\n\\};`))?.[1] ?? '';
// WCAG relative luminance and contrast of two #rrggbb colours.
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('theme', () => {
  assert.match(block('light'), /\.\.\.dark/, 'precondition: the light theme starts from the dark');
  assert.match(block('eye'), /\.\.\.light/, 'precondition: the eye theme starts from the light');

  // A theme's colour, or the one it starts from: light from dark, eye from light.
  const colour = (theme, name) => {
    const value = block(theme).match(new RegExp(`\\b${name}:\\s*'([^']+)'`))?.[1].toLowerCase();
    return value ?? (theme === 'eye' ? colour('light', name) : theme === 'light' ? colour('dark', name) : undefined);
  };

  // Each agent's avatar is its own mark on its own colours, so a glance tells a Claude session from a Codex one.
  for (const theme of ['dark', 'light', 'eye']) {
    test(`draws Claude's avatar in Claude's orange and Codex's apart from it, its mark legible (${theme})`, () => {
      assert.equal(colour(theme, 'claude'), '#d97757');
      const tile = colour(theme, 'codex');
      const mark = colour(theme, 'codexMark');
      assert.match(tile ?? '', /^#[0-9a-f]{6}$/, 'precondition: the Codex colour is read');
      assert.match(mark ?? '', /^#[0-9a-f]{6}$/, 'precondition: the Codex mark colour is read');
      assert.ok(contrast(mark, tile) >= 4.5, `mark ${mark} on ${tile}`);
      assert.ok(Math.abs(luminance(tile) - luminance('#d97757')) > 0.2, `Codex ${tile} too near Claude's orange`);
    });
  }
  for (const theme of ['dark', 'light', 'eye']) {
    test(`marks a pinned row by a colour of its own, apart from a row's and a held one's (${theme})`, () => {
      assert.match(colour(theme, 'row') ?? '', /^#[0-9a-f]{6}$/, 'precondition: the row colour is read');
      assert.notEqual(colour(theme, 'rowHeld'), colour(theme, 'row'), 'precondition: a held row is told apart');
      const pinned = colour(theme, 'rowPinned');
      assert.match(pinned ?? '', /^#[0-9a-f]{6}$/);
      assert.notEqual(pinned, colour(theme, 'row'));
      assert.notEqual(pinned, colour(theme, 'rowHeld'));
    });
  }

  // Hue of a #rrggbb colour, in degrees.
  const hue = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (!d) return 0;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const apart = (a, b) => Math.min(Math.abs(hue(a) - hue(b)), 360 - Math.abs(hue(a) - hue(b)));

  // The accent is the app's blue, for what you press or picked; a state never wears it (calm-glass note).
  for (const [theme, blue] of [['dark', '#2f81f7'], ['light', '#0969da']]) {
    test(`keeps the app's blue as the accent (${theme})`, () => {
      assert.equal(colour(theme, 'accent'), blue);
      assert.equal(colour(theme, 'mine'), blue);
    });
    for (const state of ['working', 'waiting', 'needsYou']) {
      test(`draws ${state} in a hue apart from the accent (${theme})`, () => {
        assert.match(colour(theme, state) ?? '', /^#[0-9a-f]{6}$/, 'precondition: the state colour is read');
        assert.ok(apart(colour(theme, state), blue) >= 30, `${state} ${colour(theme, state)} near ${blue}`);
      });
    }
    test(`tells waiting from unread by hue (${theme})`, () => {
      assert.ok(apart(colour(theme, 'waiting'), colour(theme, 'needsYou')) >= 30);
    });
    for (const [fg, min] of [['text', 7], ['muted', 4.5], ['working', 4.5], ['waiting', 4.5]]) {
      for (const bg of ['bg', 'surface']) {
        test(`reads ${fg} on ${bg} (${theme})`, () => {
          assert.ok(contrast(colour(theme, fg), colour(theme, bg)) >= min, `${fg} ${colour(theme, fg)} on ${bg} ${colour(theme, bg)}`);
        });
      }
    }
  }
});
