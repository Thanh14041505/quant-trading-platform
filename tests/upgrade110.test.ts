import test from 'node:test';
import assert from 'node:assert/strict';
import { project, yearly } from '../src/research/income.mjs';
test('dividend projection taxes only cash, retains idle balance and compounds reinvestment', () => {
  const p = {
    capital: 1005,
    price: 10,
    cash: 1,
    growth: 0,
    move: 0,
    years: 2,
    tax: 5,
    deposit: 5,
    goal: 1,
    reinvest: false
  };
  assert.equal(project(p)!.payments[1].value, 1195);
  assert.equal(project({ ...p, reinvest: true })!.payments[1].value, 1204.5);
  assert.equal(project(p, 0.5)!.payments[0].income, 47.5);
  assert.equal(project({ ...p, price: 0 }), null);
  assert.equal(yearly([], 2026), null);
});
