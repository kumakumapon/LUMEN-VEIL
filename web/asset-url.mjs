// The portable build embeds the same artwork so file:// needs no local server.
export function assetUrl(file, base = import.meta.env.BASE_URL) {
  return globalThis.__lvFiles?.[file] ?? base + 'assets/' + file;
}
