/** Curly quotes for the screen. The content files keep plain ones, which are easier to write. */
export function typeset(text: string): string {
  return text
    .replace(/(^|[\s(])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s(“])'/g, '$1‘')
    .replace(/'/g, '’');
}
