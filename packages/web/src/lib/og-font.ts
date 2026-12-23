/** Fetches only the letters a preview picture needs. Satori reads TTF, which Google serves to old browsers. */
const OLD_BROWSER = "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; en-us) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1";
const MOST_CACHED = 80;
const cache = new Map<string, ArrayBuffer>();

export async function loadFont(text: string, weight: 700 | 800): Promise<ArrayBuffer | null> {
  const letters = [...new Set(text)].sort().join("");
  const key = `${weight}:${letters}`;
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(letters)}`, {
      headers: { "User-Agent": OLD_BROWSER },
      signal: AbortSignal.timeout(5_000),
    });
    const url = css.ok ? /src:\s*url\(['"]?(https:\/\/fonts\.gstatic\.com\/[^)'"]+)['"]?\)/.exec(await css.text())?.[1] : undefined;
    const font = url ? await fetch(url, { signal: AbortSignal.timeout(5_000) }) : null;
    if (!font?.ok) return null;
    const data = await font.arrayBuffer();
    if (cache.size >= MOST_CACHED) cache.delete(cache.keys().next().value!);
    cache.set(key, data);
    return data;
  } catch {
    return null;
  }
}
