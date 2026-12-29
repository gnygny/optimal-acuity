import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HELP_SECTIONS,
  filterHelpSections,
  getHelpSectionMatchesCount,
} from './helpGuide';

test('help guide contains unique section IDs covering core app areas', () => {
  const ids = HELP_SECTIONS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'Section IDs must be unique');
  for (const required of [
    'getting-started',
    'importing',
    'formats',
    'browsing',
    'search',
    'canvas',
    'inspector',
    'statistics',
    'ai-mcp',
    'local-api',
    'plugins',
    'themes-sync',
    'vault-native',
    'shortcuts',
  ]) {
    assert.ok(ids.includes(required as (typeof ids)[number]), `Missing help section: ${required}`);
  }
});

test('filterHelpSections narrows results by keyword and category', () => {
  const mcpResults = filterHelpSections(HELP_SECTIONS, 'show_in_sooty', 'all', false);
  assert.equal(mcpResults.length, 1);
  assert.equal(mcpResults[0].id, 'ai-mcp');

  const focalResults = filterHelpSections(HELP_SECTIONS, 'focal', 'all', true);
  assert.equal(focalResults.length, 1);
  assert.equal(focalResults[0].id, 'search');

  const scoped = filterHelpSections(HELP_SECTIONS, '', 'canvas', true);
  assert.equal(scoped.length, 1);
  assert.equal(scoped[0].id, 'canvas');

  const empty = filterHelpSections(HELP_SECTIONS, 'zzzz-nonexistent-term-999', 'all', false);
  assert.equal(empty.length, 0);
});

test('getHelpSectionMatchesCount matches full list when query is empty', () => {
  assert.equal(getHelpSectionMatchesCount(HELP_SECTIONS, '', false), HELP_SECTIONS.length);
  assert.equal(getHelpSectionMatchesCount(HELP_SECTIONS, '   ', true), HELP_SECTIONS.length);
});

test('every search example has non-empty syntax and bilingual descriptions', () => {
  const searchSec = HELP_SECTIONS.find((s) => s.id === 'search');
  assert.ok(searchSec && searchSec.searchExamples && searchSec.searchExamples.length >= 10);
  for (const ex of searchSec.searchExamples) {
    assert.ok(ex.syntax.trim().length > 0);
    assert.ok(ex.description.fr.trim().length > 0);
    assert.ok(ex.description.en.trim().length > 0);
  }
});
