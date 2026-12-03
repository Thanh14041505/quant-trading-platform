import test, {type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Desk} from '../src/desk/Desk';
import {defaults} from '../src/model';
import {
  DESK_SESSION_FOCUS_EVENT, DESK_SESSION_FOCUS_HASH, DESK_SESSION_FOCUS_KEY,
  loadDeskSessionFocus, saveDeskSessionFocus,
} from '../src/desk/session-focus';

function withBrowser(t: TestContext, hash = '') {
  const storage = new Map<string, string>([['tplus.desk.watch', 'CTG, FPT']]);
  const browser = Object.assign(new EventTarget(), {
    location: {hash},
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {configurable: true, value: browser});
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  return {browser, storage};
}

test('session handoff validates and persists only the session watchlist', t => {
  const {browser, storage} = withBrowser(t);
  const valid = {session: '2026-12-03', symbols: ['VIC', 'VHM', 'DXG', 'VRE', 'KDH']};
  let changes = 0;
  browser.addEventListener(DESK_SESSION_FOCUS_EVENT, () => changes++);
  saveDeskSessionFocus(valid);
  assert.deepEqual(loadDeskSessionFocus(), valid);
  assert.equal(storage.get('tplus.desk.watch'), 'CTG, FPT');
  for (const invalid of [
    {...valid, session: '2026-02-30'},
    {...valid, symbols: []},
    {...valid, symbols: ['VIC', 'VIC']},
    {...valid, symbols: ['VNINDEX']},
    {...valid, symbols: ['vn30']},
    {...valid, symbols: [...valid.symbols, 'ACB']},
  ]) assert.throws(() => saveDeskSessionFocus(invalid));
  assert.equal(changes, 1);
  assert.deepEqual(loadDeskSessionFocus(), valid);
  storage.set(DESK_SESSION_FOCUS_KEY, '{invalid');
  assert.equal(loadDeskSessionFocus(), null);
});

test('Desk watch route shows the saved session first and Demo only shows the personal scope', t => {
  withBrowser(t, DESK_SESSION_FOCUS_HASH);
  saveDeskSessionFocus({session: '2026-12-03', symbols: ['VIC', 'VHM']});
  const props = {analyses: [], feeds: {}, settings: defaults, runs: [], ledgerStatus: '', onRestore: async () => {}, apiKey: '', onOpen: () => {}};
  const live = renderToStaticMarkup(createElement(Desk, {...props, mode: 'live'}));
  assert.match(live, /Phiên chọn <b>2026-12-03<\/b> · 2 mã/);
  assert.match(live, />VIC<\/button>/);
  assert.doesNotMatch(live, />CTG<\/button>/);
  const demo = renderToStaticMarkup(createElement(Desk, {...props, mode: 'demo'}));
  assert.match(demo, />CTG<\/button>/);
  assert.doesNotMatch(demo, />VIC<\/button>/);
  assert.match(demo, /disabled="">Cập nhật giá/);
});

test('an explicitly frozen empty shortlist keeps its plan pointer', t => {
  withBrowser(t);
  const empty = {session: '2026-12-03', symbols: [], planId: 'session-plan-03'};
  saveDeskSessionFocus(empty);
  assert.deepEqual(loadDeskSessionFocus(), empty);
});
