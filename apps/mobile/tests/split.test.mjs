import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CHAT_MIN, openingOf, splitOf } from '../src/split.ts';

describe('splitOf', () => {
  // Every iPhone upright, and a foldable's cover screen: one page at a time, as ever.
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [393, 852],
    [402, 874],
    [430, 932],
    [440, 956],
    [466, 678],
    [splitOf.from.width - 1, 1000],
  ]) {
    test(`keeps one page at a time at ${width}×${height}pt`, () => assert.equal(splitOf(width, height), null));
  }

  // Every iPhone on its side: wide, but too short for the list beside a chat and its keyboard.
  for (const [width, height] of [
    [568, 320],
    [844, 390],
    [874, 402],
    [932, 430],
    [956, 440],
    [1000, splitOf.from.height - 1],
  ]) {
    test(`keeps one page at a time on its side at ${width}×${height}pt`, () => assert.equal(splitOf(width, height), null));
  }

  // A foldable opened, upright and on its side, and an iPad's sizes both ways.
  for (const [width, height] of [
    [splitOf.from.width, splitOf.from.height],
    [669, 951],
    [951, 669],
    [744, 1133],
    [1133, 744],
    [820, 1180],
    [1366, 1024],
  ]) {
    test(`lists the sessions beside the page at ${width}×${height}pt, the page no narrower than a phone`, () => {
      const split = splitOf(width, height);
      assert.ok(split, 'split');
      assert.ok(split.list >= 280, `list ${split.list}`);
      assert.ok(width - split.list >= CHAT_MIN, `page ${width - split.list}`);
    });
  }

  test('gives the list the web app’s width once there is room for it', () => {
    assert.equal(splitOf(951, 669)?.list, 320);
    assert.ok(splitOf(669, 951).list < 320);
  });
});

describe('openingOf', () => {
  test('beside the list, a page opens in place: the list stays and nothing slides under it', () => {
    assert.equal(openingOf(splitOf(951, 669)), 'none');
    assert.equal(openingOf(splitOf(669, 951)), 'none');
  });

  test('one page at a time, a page slides in over the last as ever', () => {
    assert.equal(openingOf(splitOf(402, 874)), 'default');
    assert.equal(openingOf(splitOf(874, 402)), 'default');
  });
});

describe('the list at the width it was dragged to', () => {
  test('keeps that width where the page beside it stays a phone wide', () => {
    assert.equal(splitOf(1133, 744, 400)?.list, 400);
    assert.equal(splitOf(669, 951, 290)?.list, 290);
  });

  test('is no narrower than a row reads at', () => {
    assert.equal(splitOf(1133, 744, 100)?.list, splitOf(1133, 744)?.least);
    assert.equal(splitOf(1133, 744, -40)?.list, splitOf(1133, 744)?.least);
  });

  test('leaves the page beside it a phone wide', () => {
    for (const [width, height] of [
      [951, 669],
      [669, 951],
      [1366, 1024],
    ]) {
      const split = splitOf(width, height, 5000);
      assert.equal(split?.list, width - CHAT_MIN, `${width}×${height}`);
    }
  });

  test('says how far it can be dragged either way', () => {
    const split = splitOf(1133, 744);
    assert.equal(split?.least, 280);
    assert.equal(split?.most, 1133 - CHAT_MIN);
  });

  for (const wanted of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    test(`takes its own width when none was chosen (${wanted})`, () => {
      assert.deepEqual(splitOf(951, 669, wanted), splitOf(951, 669));
      assert.equal(splitOf(951, 669, wanted)?.list, 320);
    });
  }

  test('a width chosen does not keep the list beside the page where there is no room for both', () => {
    assert.equal(splitOf(402, 874, 300), null);
    assert.equal(splitOf(874, 402, 300), null);
  });
});
