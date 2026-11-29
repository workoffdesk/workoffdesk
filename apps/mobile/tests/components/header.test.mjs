import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
