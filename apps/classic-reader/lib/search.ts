const SEARCH_CHARACTER_RE = /[\p{L}\p{N}]/u;

type IndexedCharacter = {
  normalized: string;
  start: number;
  end: number;
};

export type HighlightSegment = {
  text: string;
  highlight: boolean;
};

const indexSearchCharacters = (value: string): IndexedCharacter[] => {
  const indexed: IndexedCharacter[] = [];

  for (let offset = 0; offset < value.length;) {
    const codePoint = value.codePointAt(offset);
    if (codePoint === undefined) break;

    const character = String.fromCodePoint(codePoint);
    let end = offset + character.length;
    // The full-text worker normalizes whole strings. Keep the kana and its
    // voicing mark together while mapping the result back to the original.
    if (/[\u3099\u309a\uff9e\uff9f]/u.test(value.charAt(end))) end++;
    const normalizedCharacter = value.slice(offset, end).normalize('NFKC').toLocaleLowerCase();

    for (const normalized of normalizedCharacter) {
      if (SEARCH_CHARACTER_RE.test(normalized)) {
        // indexOf reports UTF-16 offsets; both halves point to the source glyph.
        const unit = { normalized: normalized === '瀨' ? '濑' : normalized, start: offset, end };
        indexed.push(unit);
        if (normalized.length === 2) indexed.push({ ...unit, normalized: '' });
      }
    }

    offset = end;
  }

  return indexed;
};

export const normalizeSearchText = (value: string): string =>
  value.normalize('NFKC').toLocaleLowerCase().replaceAll('瀨', '濑').replace(/[^\p{L}\p{N}]+/gu, '');

export const findNormalizedRanges = (
  value: string,
  query: string,
): Array<{ start: number; end: number }> => {
  if (!query) return [];

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];

  const indexed = indexSearchCharacters(value);
  const normalizedValue = indexed.map(character => character.normalized).join('');
  if (!normalizedValue) return [];

  const ranges: Array<{ start: number; end: number }> = [];
  let fromIndex = 0;

  while (fromIndex <= normalizedValue.length - normalizedQuery.length) {
    const matchIndex = normalizedValue.indexOf(normalizedQuery, fromIndex);
    if (matchIndex < 0) break;

    const first = indexed[matchIndex];
    const last = indexed[matchIndex + normalizedQuery.length - 1];
    if (first && last) ranges.push({ start: first.start, end: last.end });

    fromIndex = matchIndex + Math.max(normalizedQuery.length, 1);
  }

  return ranges;
};

// Search indexes store one speaker + body. Reader renders that string
// in two elements. Keep normalized offsets separate from original offsets.
export function startsInSpeaker(speaker: string, text: string, normalizedQuery: string): boolean {
  if (!normalizedQuery || !speaker) return false;
  const name = normalizeSearchText(speaker);
  const index = (name + normalizeSearchText(text)).indexOf(normalizedQuery);
  return index >= 0 && index < name.length;
}

export const splitHighlightSegments = (
  value: string,
  query: string,
  speaker = '',
): HighlightSegment[] => {
  if (!query) return [{ text: value, highlight: false }];

  const prefix = speaker ? speaker + '：' : '';
  const all = findNormalizedRanges(prefix + value, query);
  const ranges = !prefix ? all : all
    .filter(range => range.end > prefix.length)
    .map(range => ({ start: Math.max(0, range.start - prefix.length), end: range.end - prefix.length }));
  if (ranges.length === 0) return [{ text: value, highlight: false }];

  const segments: HighlightSegment[] = [];
  let offset = 0;

  for (const range of ranges) {
    if (range.start > offset) {
      segments.push({ text: value.slice(offset, range.start), highlight: false });
    }
    segments.push({ text: value.slice(range.start, range.end), highlight: true });
    offset = range.end;
  }

  if (offset < value.length) {
    segments.push({ text: value.slice(offset), highlight: false });
  }

  return segments;
};

export const extractSearchSnippet = (
  value: string,
  query: string,
  contextLength = 30,
): string | null => {
  const firstRange = findNormalizedRanges(value, query)[0];
  if (!firstRange) return null;

  const start = Math.max(0, firstRange.start - contextLength);
  const end = Math.min(value.length, firstRange.end + contextLength);
  return value
    .slice(start, end)
    .replace(/\s+/g, ' ')
    .trim();
};
