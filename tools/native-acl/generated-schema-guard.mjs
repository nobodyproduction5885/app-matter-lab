/**
 * A bounded exception for four retained Tauri-generated ACL schema outputs.
 *
 * The owner checkout may contain these UNTRACKED files after native tooling
 * runs. Never delete, reset, stage, ignore, rename, or build from their bytes.
 * Every other untracked path is rejected. Source for the QA build remains
 * the verified committed HEAD archive, not this working directory.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

export const EXPECTED_GENERATED_SCHEMAS = Object.freeze([
  'src-tauri/gen/schemas/acl-manifests.json',
  'src-tauri/gen/schemas/capabilities.json',
  'src-tauri/gen/schemas/desktop-schema.json',
  'src-tauri/gen/schemas/windows-schema.json'
]);

const MAX_SCHEMA_BYTES = 32 * 1024 * 1024;

export function inspectGeneratedSchemas(repoPath, untrackedPaths) {
  if (!Array.isArray(untrackedPaths) || untrackedPaths.some(path => typeof path !== 'string')) {
    throw Error('GENERATED_SCHEMA_LIST_INVALID');
  }
  const root = resolve(repoPath);
  const paths = [...untrackedPaths].sort();
  if (paths.length !== EXPECTED_GENERATED_SCHEMAS.length ||
      paths.some((path, i) => path !== EXPECTED_GENERATED_SCHEMAS[i])) {
    throw Error('UNREVIEWED_UNTRACKED_FILES: ' + paths.join(', '));
  }

  const receipts = [];
  for (const path of paths) {
    const components = path.split('/');
    let directory = root;
    for (const segment of components.slice(0, -1)) {
      directory = join(directory, segment);
      const parent = lstatSync(directory);
      if (parent.isSymbolicLink() || !parent.isDirectory()) {
        throw Error('GENERATED_SCHEMA_PARENT_NOT_ORDINARY_DIRECTORY: ' + path);
      }
    }
    const full = join(root, ...components);
    if (!full.startsWith(root + sep)) throw Error('GENERATED_SCHEMA_OUTSIDE_REPO');
    const stat = lstatSync(full);
    if (!stat.isFile() || stat.isSymbolicLink() ||
        stat.size <= 0 || stat.size > MAX_SCHEMA_BYTES) {
      throw Error('GENERATED_SCHEMA_NOT_REGULAR_BOUNDED_FILE: ' + path);
    }
    const bytes = readFileSync(full);
    if (bytes.length !== stat.size) throw Error('GENERATED_SCHEMA_SIZE_CHANGED: ' + path);
    const decoded=bytes.toString('utf8');
    if(!Buffer.from(decoded,'utf8').equals(bytes)) {
      throw Error('GENERATED_SCHEMA_INVALID_UTF8: ' + path);
    }
    let document;
    try {
      document = JSON.parse(decoded);
    } catch {
      throw Error('GENERATED_SCHEMA_NOT_VALID_JSON: ' + path);
    }
    if (document === null || typeof document !== 'object') {
      throw Error('GENERATED_SCHEMA_NOT_JSON_OBJECT_OR_ARRAY: ' + path);
    }
    receipts.push({
      path, bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex')
    });
  }
  return { status: 'GENERATED_SCHEMAS_VERIFIED', files: receipts };
}
