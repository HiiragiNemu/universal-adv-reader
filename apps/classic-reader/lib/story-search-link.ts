import { normalizeSearchText } from './search.ts';

// A fragment stays out of requests and does not replace section or source links.
const prefix = '#find=';
const limit = 256;

export function storySearchHash(input: string): string {
  const term = input.trim();
  if (term.length > limit || normalizeSearchText(term).length < 2) return '';
  try { return prefix + encodeURIComponent(term); } catch { return ''; }
}

export function readStorySearchHash(hash: string): string {
  if (!hash.startsWith(prefix) || hash.length > prefix.length + limit * 9) return '';
  try {
    const term = decodeURIComponent(hash.slice(prefix.length));
    return storySearchHash(term) ? term.trim() : '';
  } catch { return ''; }
}

// A single transcript paragraph may span several screens. Centre the match,
// not the paragraph. Speaker-only hits have a ring but no marked body.
export function searchScrollTarget(row: HTMLElement): HTMLElement {
  for (const mark of row.querySelectorAll('mark')) {
    if (mark.getClientRects().length) return mark;
  }
  return row;
}
