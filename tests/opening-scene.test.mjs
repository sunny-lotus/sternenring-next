// プロローグのあと、そのまま串焼きの場面（台本 v07 CH1-01B。2026-12-06）：talkTo で、となりにいなくてもオットーの話が始まる
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll } from './helpers.mjs';
import { createField } from '../src/core/field.js';
import { createRecord } from '../src/core/record.js';

test('はじめの場所から、話しかけずに串焼きの場面が始まり、二度目は始まらない', () => {
  const d = loadAll(), record = createRecord();
  const field = createField({ maps: d.maps, collision: d.collision, world: d.world, party: d.ledger.party, record });
  assert.equal(field.state.mapId, 'norn-inn-street');
  assert.ok(field.talkTo('story-otto'));
  assert.equal(field.state.message.dialogue, 'story.norn.1-3');
  assert.equal(record.flags['story.norn.meal'], true);
  assert.equal(field.talkTo('story-otto'), false, '会話中は始めない');
  field.closeMessage();
  field.talkTo('story-otto');
  assert.notEqual(field.state.message?.dialogue, 'story.norn.1-3', '食べたあとは同じ場面をくり返さない');
});
