import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
// Every `font-size: …` and `font: …` declaration, wherever it is.
const declarations = [...css.matchAll(/(?:^|[;{\s])(font(?:-size)?)\s*:\s*([^;}]+)/g)].map((m) => `${m[1]}: ${m[2].trim()}`);

describe('styles.css', () => {
  // The text size chosen in settings reaches every piece of text only if no size is fixed in pixels.
  describe('the text size', () => {
    it('finds the declarations it checks', () => {
      expect(declarations.length, 'precondition: the stylesheet has font declarations').toBeGreaterThan(30);
      expect(declarations.some((d) => d.includes('var(--text-scale)'))).toBe(true);
    });

    it('scales every size given in pixels', () => {
      const fixed = declarations.filter((d) => /\d(?:\.\d+)?px/.test(d) && !d.includes('var(--text-scale)'));
      expect(fixed).toEqual([]);
    });

    // Safari zooms the page into a field whose text is under 16px when it is tapped, at any text size.
    it('keeps the text of fields at 16px or more', () => {
      const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
      const fields = rules.filter((r) => /\b(input|textarea)\b|\.search\b/.test(r.selector) && /font(?:-size)?\s*:[^;]*\dpx/.test(r.body));
      expect(fields.length, 'precondition: the fields are found').toBeGreaterThanOrEqual(4);
      const unfloored = fields.filter((r) => !/font(?:-size)?\s*:\s*max\(16px,/.test(r.body)).map((r) => r.selector);
      expect(unfloored).toEqual([]);
    });

    it('is not set anywhere else in pixels', () => {
      const tsx = import.meta.glob('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
      expect(Object.keys(tsx).length, 'precondition: the components were read').toBeGreaterThan(5);
      const inline = Object.entries(tsx).filter(([, src]) => /fontSize\s*:/.test(src)).map(([f]) => f);
      expect(inline).toEqual([]);
    });
  });
});

// A theme's value of a custom property, following var() through the blocks that theme reads, later ones winning.
const themeVar = (theme: 'dark' | 'light' | 'eye', name: string): string => {
  const blocks = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => {
      const selectors = m[1].split(',').map((s) => s.trim());
      return selectors.includes(':root') || (theme !== 'dark' && selectors.includes(`:root[data-theme='${theme}']`));
    })
    .map((m) => m[2]);
  expect(blocks.length, `precondition: the ${theme} theme is read`).toBe({ dark: 1, light: 2, eye: 3 }[theme]);
  const vars = new Map<string, string>();
  for (const body of blocks) for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) vars.set(m[1], m[2].trim());
  const resolve = (v: string): string => v.replace(/var\((--[\w-]+)\)/g, (_, n) => resolve(vars.get(n) ?? ''));
  return resolve(vars.get(name) ?? '');
};

// WCAG relative luminance and contrast of two #rrggbb colours.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Each agent's avatar is its own mark on its own colours, so a glance tells a Claude session from a Codex one.
describe("the agents' avatars", () => {
  it.each(['dark', 'light', 'eye'] as const)("are Claude's orange, and Codex's apart from it with its mark legible (%s)", (theme) => {
    expect(themeVar(theme, '--claude').toLowerCase()).toBe('#d97757');
    const tile = themeVar(theme, '--codex').toLowerCase();
    const mark = themeVar(theme, '--codex-mark').toLowerCase();
    expect(tile, 'precondition: the Codex colour is read').toMatch(/^#[0-9a-f]{6}$/);
    expect(mark, 'precondition: the Codex mark colour is read').toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast(mark, tile)).toBeGreaterThanOrEqual(4.5);
    expect(Math.abs(luminance(tile) - luminance('#d97757'))).toBeGreaterThan(0.2);
  });

  it("draws Codex's mark in its mark colour", () => {
    expect(css).toMatch(/\.avatar\.codex\s*\{[^}]*color:\s*var\(--codex-mark\)/);
  });
});

// The phone draws the same marks from these files (apps/mobile/scripts/agent-marks.sh).
describe("the agents' marks", () => {
  const icons = readFileSync(new URL('../../src/icons.tsx', import.meta.url), 'utf8');
  it.each(['claude', 'codex'])('are the paths of %s.svg', (name) => {
    const svg = readFileSync(new URL(`../../../mobile/assets/agents/${name}.svg`, import.meta.url), 'utf8');
    const path = svg.match(/\sd="([^"]+)"/)?.[1];
    expect(path, 'precondition: the file has its path').toMatch(/^M/i);
    expect(icons).toContain(`d="${path}"`);
  });
});

describe('a pinned row', () => {
  it.each(['dark', 'light', 'eye'] as const)('has a colour of its own, apart from a row\'s and a held one\'s (%s)', (theme) => {
    expect(themeVar(theme, '--row-held'), 'precondition: a held row is told apart').not.toBe(themeVar(theme, '--row'));
    expect(themeVar(theme, '--row-pinned')).toMatch(/^#[0-9a-f]{6}$/i);
    expect(themeVar(theme, '--row-pinned')).not.toBe(themeVar(theme, '--row'));
    expect(themeVar(theme, '--row-pinned')).not.toBe(themeVar(theme, '--row-held'));
  });

  // As the row's own colour, so what is drawn on the row, held or open, stays as on any other.
  it('is drawn in it', () => {
    expect(css).toMatch(/\.sess-row\.pinned\s*\{\s*--row:\s*var\(--row-pinned\);\s*\}/);
    expect(css, 'precondition: a row is drawn in its own colour').toMatch(/\.sess-row > \.sess-item\s*\{[^}]*background:\s*var\(--row\)/);
  });
});

// The one rule of a selector, as its declarations.
const ruleOf = (selector: string) => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const bodies = [...bare.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2]);
  expect(bodies, `precondition: ${selector} has one rule`).toHaveLength(1);
  return Object.fromEntries([...bodies[0].matchAll(/([\w-]+)\s*:\s*([^;]+)/g)].map((m) => [m[1], m[2].trim()]));
};

describe("a session row's name and folder", () => {
  // The name is what sessions are told apart by: it shares its line only with the time, which is never cut,
  // and the folder goes under it.
  it('cuts the name short before the time beside it', () => {
    expect(ruleOf('.sess-name')).toMatchObject({ flex: '1 1 auto', 'min-width': '0', 'white-space': 'nowrap', 'text-overflow': 'ellipsis' });
    expect(ruleOf('.sess-time').flex).toBe('none');
  });

  // Under them, the folder takes at most part of the line, and what was said last the rest.
  it('cuts the folder short, and what was said last, under it', () => {
    expect(ruleOf('.sess-dir')).toMatchObject({ 'min-width': '0', 'max-width': '40%', 'text-overflow': 'ellipsis' });
    expect(ruleOf('.sess-said')).toMatchObject({ flex: '1 1 0', 'min-width': '0', 'text-overflow': 'ellipsis' });
  });

  // Unread, like needing you, asks to be looked at: both are the red dot at the picture's top.
  it('marks unread with the dot needing you has', () => {
    expect(ruleOf('.needs-you, .unread').background).toBe('#fa5151');
  });
});
