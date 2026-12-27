import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderProjectLibraryPanel } from '../dist/app/components/project-library-panel.js';
import { renderHypotheticalBuilder } from '../dist/app/components/builder-screen.js';

const fixture=JSON.parse(readFileSync('tests/fixtures/hypothetical-builder/valid-iron-carbon.json','utf8'));
function view(overrides={}) {
  return {
    mode:'browser', busy:false, error:null, hasRecovery:false,
    selectedId:'',
    snapshot:{
      format:'matterlab-hypothetical-library',schemaVersion:1,
      revision:1,updatedAt:'2026-10-16T12:00:00.000Z',
      projects:[fixture]
    },
    ...overrides
  };
}

test('browser project library renders separate labeled opt-in controls and conservative warnings',()=>{
  const html=renderProjectLibraryPanel(view());
  for(const action of [
    'builder-library-refresh','builder-library-create','builder-library-load',
    'builder-library-replace','builder-library-delete'
  ]) assert.match(html,new RegExp('data-action="'+action+'"'));
  assert.match(html,/data-library-select="project"/);
  assert.match(html,/Browser-only/);
  assert.match(html,/only an explicit local save/i);
  assert.match(html,/site-data removal or profile deletion/i);
  assert.doesNotMatch(html,/data-action="builder-library-load"(?![^>]*disabled)/);
  assert.match(html,/aria-label="Select a privately saved hypothetical project"/);
});

test('browser library enables explicit saved-record actions only after selection',()=>{
  const blank=renderProjectLibraryPanel(view());
  const selected=renderProjectLibraryPanel(view({selectedId:fixture.id}));
  assert.match(blank,/data-action="builder-library-load" disabled/);
  assert.match(blank,/data-action="builder-library-replace" disabled/);
  assert.match(blank,/data-action="builder-library-delete" disabled/);
  assert.doesNotMatch(selected,/data-action="builder-library-load" disabled/);
  assert.doesNotMatch(selected,/data-action="builder-library-replace" disabled/);
  assert.doesNotMatch(selected,/data-action="builder-library-delete" disabled/);
  assert.match(selected,/dataset golden-matter-0\.2\.0/);
});

test('invalid archive and recovery render fail-closed without enabled write actions',()=>{
  const html=renderProjectLibraryPanel(view({error:'Unsupported <future> "schema"',hasRecovery:true}));
  assert.match(html,/&lt;future&gt;/);
  assert.doesNotMatch(html,/<future>/);
  assert.match(html,/data-action="builder-library-create" disabled/);
  assert.match(html,/data-action="builder-library-recovery-export"/);
  assert.match(html,/Original stored data must be reviewed/);
});

test('Tauri and unavailable browser modes never expose writable browser-library controls',()=>{
  for(const mode of ['native-unavailable','unavailable']){
    const html=renderProjectLibraryPanel(view({mode}));
    assert.doesNotMatch(html,/data-action="builder-library-create"/);
    assert.doesNotMatch(html,/data-action="builder-library-delete"/);
    assert.doesNotMatch(html,/data-action="builder-library-replace"/);
    assert.match(html,/Save project file/);
  }
});

test('Builder renders the browser library as a separate optional panel without canonical matter promotion',()=>{
  const html=renderHypotheticalBuilder(fixture,view({selectedId:fixture.id}));
  assert.match(html,/id="builder-project-library"/);
  assert.match(html,/data-action="builder-export"/);
  assert.match(html,/data-action="builder-library-create"/);
  assert.match(html,/Hypothesis — unverified/);
  assert.match(html,/not saved in the workspace SQLite database/);
  assert.match(html,/session-only/);
});
