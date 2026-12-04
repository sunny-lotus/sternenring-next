// 町が変わった時の地名の札・画面の地名から（仮）を外す（2026-12-04 自動改善）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { townOf, shownTitle } from '../src/ui/place-card.js';

test('町の名前は「・」の前', () => {
  assert.equal(townOf('ノルン・銀鹿亭前'), 'ノルン');
  assert.equal(townOf('エルデ森林・ノルン寄り'), 'エルデ森林');
  assert.equal(townOf('東門の外'), '東門の外');
});

test('画面の地名から（仮）を外す', () => {
  assert.equal(shownTitle('ノルン・家の中（仮）'), 'ノルン・家の中');
});

test('外の地図で町が変わった時だけ札を出す', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("if (m.kind === 'exterior') placeCard(shownTitle(m.title));"));
  assert.ok(main.includes('if (!town || town === placeTown) return;'));
  assert.ok(html.includes('<div id="place-card" aria-hidden="true"></div>'));
  assert.match(html, /#place-card\.on \{ animation: placeCard 3\.2s ease both; \}/);
});

test('幕開け・表紙・序章のあいだは、札を待たせる', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("const stageBusy = () => document.body.classList.contains('intro') || document.body.classList.contains('cover') || !$('prologue').hidden || !!field.state.message;"));
  assert.ok(main.includes('if (!stageBusy()) { play(); return; }'));
});

test('札は町の名前を大きく、場所を下に小さく', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("el.innerHTML = `<b>${esc(town)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;"));
  assert.match(html, /#place-card small \{ display: block; font-size: \.5em;/);
});

test('札のあいだは左上の地名を隠し、消えたらもどす', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(main.includes("document.body.classList.add('placing'); el.addEventListener('animationend', () => document.body.classList.remove('placing'), { once: true });"));
  assert.match(html, /body\.placing #map-title \{ opacity: 0;/);
});
