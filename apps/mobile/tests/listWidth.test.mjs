import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createListWidth } from '../src/listWidth.ts';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), m };
};

describe('the width the session list was dragged to', () => {
  test('is none until the list is dragged', () => {
    assert.equal(createListWidth(memory()).current(), null);
  });

  test('follows the drag, and is kept for the next start once let go', () => {
    const storage = memory();
    const width = createListWidth(storage);
    width.drag(350.6);
    assert.equal(width.current(), 351);
    assert.equal(createListWidth(storage).current(), null, 'not kept mid-drag');
    width.drop();
    assert.equal(createListWidth(storage).current(), 351);
  });

  test('back to its own width, forgets the one kept', () => {
    const storage = memory();
    const width = createListWidth(storage);
    width.drag(400);
    width.drop();
    width.reset();
    assert.equal(width.current(), null);
    assert.equal(createListWidth(storage).current(), null);
  });

  for (const kept of ['', 'wide', '{"w":300}', 'NaN', 'Infinity', '-Infinity', '0', '-20']) {
    test(`takes nothing from a kept value that is not a width (${JSON.stringify(kept)})`, () => {
      const storage = memory();
      storage.setItem('workoffdesk.list-width', kept);
      assert.equal(createListWidth(storage).current(), null);
    });
  }

  test('tells whoever listens when it changes, until they stop', () => {
    const width = createListWidth(memory());
    let told = 0;
    const stop = width.subscribe(() => told++);
    width.drag(300);
    width.reset();
    stop();
    width.drag(320);
    assert.equal(told, 2);
  });

  test('keeps the width for this run when the phone cannot keep it', () => {
    const storage = { ...memory(), setItem: () => { throw new Error('full'); } };
    const width = createListWidth(storage);
    width.drag(330);
    assert.doesNotThrow(() => width.drop());
    assert.equal(width.current(), 330);
  });
});

describe('letting go of the line beside the list', () => {
  const dragged = () => {
    const storage = memory();
    const width = createListWidth(storage);
    width.drag(400);
    width.drop();
    return { storage, width };
  };

  test('after moving it keeps the width', () => {
    const storage = memory();
    const width = createListWidth(storage);
    width.drag(360);
    width.letGo(40, 1000);
    assert.equal(createListWidth(storage).current(), 360);
  });

  for (const [first, second] of [[1000, 1000], [1000, 1150], [1000, 1299]]) {
    test(`two taps ${second - first} ms apart put the list back at its own width`, () => {
      const { storage, width } = dragged();
      width.letGo(0, first);
      assert.equal(width.current(), 400, 'one tap changes nothing');
      width.letGo(2, second);
      assert.equal(width.current(), null);
      assert.equal(createListWidth(storage).current(), null);
    });
  }

  test('two taps 300 ms or more apart are two taps', () => {
    const { width } = dragged();
    width.letGo(0, 1000);
    width.letGo(0, 1300);
    assert.equal(width.current(), 400);
  });

  test('a drag between two taps is no double tap', () => {
    const { width } = dragged();
    width.letGo(0, 1000);
    width.drag(380);
    width.letGo(-20, 1100);
    width.letGo(0, 1200);
    assert.equal(width.current(), 380);
  });

  test('let go of with nothing dragged keeps nothing', () => {
    const storage = memory();
    createListWidth(storage).letGo(10, 1000);
    assert.equal(storage.m.has('workoffdesk.list-width'), false);
  });

  test('a third quick tap starts over rather than putting it back twice', () => {
    const { width } = dragged();
    width.letGo(0, 1000);
    width.letGo(0, 1100);
    width.drag(390);
    width.drop();
    width.letGo(0, 1200);
    assert.equal(width.current(), 390);
  });
});
