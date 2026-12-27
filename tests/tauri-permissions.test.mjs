import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const COMMAND_PATTERN = /workspace::(workspace_[a-z_]+)/g;
const PERMISSION_BLOCK_PATTERN = /\[\[permission\]\]([\s\S]*?)(?=\n\[\[permission\]\]|$)/g;
const IDENTIFIER_PATTERN = /identifier\s*=\s*"([a-z0-9-]+)"/;
const ALLOW_PATTERN = /commands\.allow\s*=\s*\[\s*"([a-z0-9_]+)"\s*\]/;

function repositoryRoot() {
  return path.resolve(import.meta.dirname, '..');
}

test('every registered workspace command has an explicit main-window permission', async () => {
  const root = repositoryRoot();
  const rust = await readFile(path.join(root, 'src-tauri', 'src', 'lib.rs'), 'utf8');
  const permissionToml = await readFile(path.join(root, 'src-tauri', 'permissions', 'workspace.toml'), 'utf8');
  const capability = JSON.parse(await readFile(path.join(root, 'src-tauri', 'capabilities', 'default.json'), 'utf8'));

  const registeredCommands = [...rust.matchAll(COMMAND_PATTERN)].map((match) => match[1]).sort();
  assert.ok(registeredCommands.length > 0, 'no workspace commands were found in the Tauri invoke handler');
  assert.equal(new Set(registeredCommands).size, registeredCommands.length, 'duplicate workspace command registration');

  const permissionByCommand = new Map();
  for (const blockMatch of permissionToml.matchAll(PERMISSION_BLOCK_PATTERN)) {
    const block = blockMatch[1];
    const identifier = block.match(IDENTIFIER_PATTERN)?.[1];
    const command = block.match(ALLOW_PATTERN)?.[1];
    assert.ok(identifier, `permission block is missing an identifier:\n${block}`);
    assert.ok(command, `permission ${identifier} must allow exactly one named command`);
    assert.equal(permissionByCommand.has(command), false, `duplicate permission for ${command}`);
    permissionByCommand.set(command, identifier);
  }

  assert.deepEqual([...permissionByCommand.keys()].sort(), registeredCommands);
  assert.deepEqual(capability.windows, ['main']);
  assert.equal(capability.permissions.includes('core:default'), true);
  for (const command of registeredCommands) {
    const permission = permissionByCommand.get(command);
    assert.equal(
      capability.permissions.includes(permission),
      true,
      `main capability does not grant ${permission} for ${command}`
    );
  }
});

test('Tauri global IPC and content policy are explicitly constrained', async () => {
  const root = repositoryRoot();
  const config = JSON.parse(await readFile(path.join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));

  assert.equal(
    config.app?.withGlobalTauri,
    true,
    'the vanilla frontend reads window.__TAURI__.core and therefore requires app.withGlobalTauri'
  );

  const csp = config.app?.security?.csp;
  assert.ok(csp && typeof csp === 'object' && !Array.isArray(csp), 'Tauri CSP must be enabled as a directive map');

  for (const directive of [
    'default-src',
    'connect-src',
    'font-src',
    'img-src',
    'style-src',
    'script-src',
    'object-src',
    'base-uri',
    'frame-ancestors'
  ]) {
    assert.equal(typeof csp[directive], 'string', `Tauri CSP is missing ${directive}`);
  }

  assert.match(csp['default-src'], /'self'/);
  assert.match(csp['default-src'], /asset:/);
  assert.equal(csp['connect-src'], 'ipc: http://ipc.localhost');
  assert.equal(csp['script-src'], "'self'");
  assert.match(csp['style-src'], /'self'/);
  assert.match(csp['style-src'], /'unsafe-inline'/);
  assert.equal(csp['object-src'], "'none'");
  assert.equal(csp['base-uri'], "'none'");
  assert.equal(csp['frame-ancestors'], "'none'");
  assert.equal(JSON.stringify(csp).includes('https://'), false, 'native CSP must not allow remote HTTPS origins');
});

test('native storage initialization degrades without aborting the Tauri application', async () => {
  const root = repositoryRoot();
  const lib = await readFile(path.join(root, 'src-tauri', 'src', 'lib.rs'), 'utf8');
  const types = await readFile(path.join(root, 'src-tauri', 'src', 'workspace_types.rs'), 'utf8');

  assert.match(lib, /WorkspaceStore::unavailable\(message\)/, 'setup must retain an unavailable store instead of returning the initialization error');
  assert.equal(lib.includes('map_err(|message| std::io::Error::other(message))?'), false, 'workspace initialization must not abort Tauri setup');
  assert.match(types, /initialization_error:\s*Option<String>/, 'WorkspaceStore must retain native initialization failure state');

  const versionCheck = types.indexOf('if version > DATABASE_SCHEMA_VERSION');
  const walConfiguration = types.indexOf('PRAGMA journal_mode = WAL');
  assert.ok(versionCheck >= 0 && walConfiguration > versionCheck, 'future-schema rejection must occur before enabling WAL during initialization');
});
