import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// A screen that lays itself out on the main thread commits the shadow tree there; when the JavaScript thread is
// measuring text at that moment, the two wait on each other until iOS ends the app. The screens' updates go
// through the JavaScript thread's queue instead, set before any screen is drawn.
const entry = readFileSync(new URL('../index.ts', import.meta.url), 'utf8');
const imports = [...entry.matchAll(/^import '([^']+)';/gm)].map(([, from]) => from);

test('the screens are told before the router draws one', () => {
  const at = imports.indexOf('./src/screenUpdates');
  assert.ok(at >= 0, 'index.ts imports ./src/screenUpdates');
  assert.ok(at < imports.indexOf('expo-router/entry'));
});

for (const flag of ['synchronousScreenUpdatesEnabled', 'synchronousHeaderConfigUpdatesEnabled', 'synchronousHeaderSubviewUpdatesEnabled']) {
  test(`${flag} is off`, () => {
    const source = readFileSync(new URL('../src/screenUpdates.ts', import.meta.url), 'utf8');
    assert.match(source, new RegExp(`featureFlags\\.experiment\\.${flag} = false;`));
  });
}
