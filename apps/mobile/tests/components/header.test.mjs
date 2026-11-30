import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// Beside the session list, a page's bar is the one the app draws (PageHeader), so every page there has the
// same height and its title on the list's line; iOS's own bar is as tall as iOS makes it on a wide window.
const layout = readFileSync(new URL('../../src/app/_layout.tsx', import.meta.url), 'utf8');
const screens = [...layout.matchAll(/<Stack\.Screen name="([^"]+)" options=\{\{(.*?)\}\} \/>/g)].map(([, name, options]) => ({ name, options }));
const overList = screens.filter(({ name, options }) => name !== 'index' && name !== 'login' && !/presentation:/.test(options));

test('the layout names the pages it is read for', () => {
  for (const name of ['session/[id]', 'settings', 'conversations']) assert.ok(overList.some((s) => s.name === name), name);
});

for (const { name, options } of overList) {
  test(`${name} draws its own bar, not iOS's`, () => {
    assert.match(options, /headerShown: false/);
    const at = new URL(`../../src/app/${name}.tsx`, import.meta.url);
    const page = readFileSync(at, 'utf8');
    // The page, or a component of the app's own it is drawn by.
    const drawnBy = [...page.matchAll(/from '(\.[^']*components\/[^']+)'/g)]
      .map(([, from]) => new URL(`${from}.tsx`, at))
      .filter(existsSync)
      .map((file) => readFileSync(file, 'utf8'));
    assert.ok([page, ...drawnBy].some((src) => /<PageHeader\b/.test(src)));
  });
}

// The list's own page draws the bar the list has beside a page (ListBar): in a window iOS shares with another
// app, its own bar moves the list's buttons out over the rows.
test("the session list draws its own bar, not iOS's", () => {
  const index = screens.find((s) => s.name === 'index');
  assert.ok(index);
  assert.match(index.options, /headerShown: false/);
  const page = readFileSync(new URL('../../src/app/index.tsx', import.meta.url), 'utf8');
  assert.match(page, /<ListBar\b/);
  assert.doesNotMatch(page, /headerSearchBarOptions|bareHeader/);
});

// No page leaves its buttons to iOS's bar: on a screen with a status column, or in a window shared with another
// app, iOS moves them away from the page or over it.
test("no page puts its buttons in iOS's bar", () => {
  for (const { name, options } of screens) assert.match(options, /headerShown: false/, name);
  const sources = readdirSync(new URL('../../src', import.meta.url), { recursive: true })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => [f, readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8')]);
  for (const [f, src] of sources) assert.doesNotMatch(src, /unstable_header(Left|Right)Items|headerSearchBarOptions|headerShown: true/, f);
  const sheet = readFileSync(new URL('../../src/app/new-session.tsx', import.meta.url), 'utf8');
  assert.match(sheet, /<SheetHeader\b/);
});
