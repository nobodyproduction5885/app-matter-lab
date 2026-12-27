/**
 * Compare tracked UTF-8 text without permitting any content edits other than
 * CRLF/LF normalization. A git --name-only diff may still list EOL-only paths
 * even with --ignore-space-at-eol; never use that listing as proof of edits.
 *
 * Binary/malformed UTF-8 files fail closed, not silently normalized.
 */
export function sameUtf8ExceptCrLf(left, right) {
  if (!Buffer.isBuffer(left) || !Buffer.isBuffer(right)) {
    throw new TypeError('Expected byte Buffers for repository preservation');
  }
  if (left.equals(right)) return true;
  const normalize = bytes => {
    const text = bytes.toString('utf8');
    if (!Buffer.from(text, 'utf8').equals(bytes)) return null;
    return text.replace(/\r\n/g, '\n');
  };
  const a = normalize(left);
  const b = normalize(right);
  return a !== null && b !== null && a === b;
}
