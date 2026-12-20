export type ReadingPosition = { rowIndex: number; top: number };

// Measured only on a change in page size, never during scrolling or a normal render.
// Keep the first visible line (including a tall partially visible line), not the page number.
export function captureReadingPosition(doc: HTMLElement | null): ReadingPosition | null {
  const viewport = doc?.closest('main');
  if (!doc || !viewport) return null;
  const { top, bottom } = viewport.getBoundingClientRect();
  for (const row of doc.querySelectorAll<HTMLElement>('[data-reader-row-index], [data-kana-r18-locked][id^="line-"]')) {
    const rect = row.getBoundingClientRect();
    if (rect.bottom <= top + 1 || rect.top >= bottom || rect.height <= 0) continue;
    const rowIndex = Number(row.dataset.readerRowIndex ?? row.id.slice(5));
    if (Number.isSafeInteger(rowIndex) && rowIndex >= 0) return { rowIndex, top: rect.top - top };
  }
  return null;
}

export function restoreReadingPosition(row: HTMLElement, top: number) {
  const viewport = row.closest('main');
  if (!viewport) return;
  const delta = row.getBoundingClientRect().top - viewport.getBoundingClientRect().top - top;
  viewport.scrollBy({ top: delta, behavior: 'instant' });
}

// A locked scene occupies one visible slot even if it stands for many source rows.
export function pageForReadingRow(row: number, size: number, slots?: ReadonlyMap<number, number>) {
  return Math.floor((slots?.get(row) ?? row) / size);
}

// Single-language lists filter the same row objects. Reuse that identity;
// ordinal positions can change at untranslated or relocated dialogue. Only
// sample geometry on an explicit layout/language switch, never on scroll.
export function captureModePosition<T extends { cn?: unknown; jp?: unknown }>(
  doc: HTMLElement | null, current: readonly T[], merged: readonly T[],
  mode: 'cn' | 'jp' | 'split', preferred?: number,
): ReadingPosition | null {
  const viewport = doc?.closest('main');
  if (!doc || !viewport) return null;
  const { top, bottom } = viewport.getBoundingClientRect();
  const center = (top + bottom) / 2;
  let best: { row: T; distance: number; top: number } | undefined;
  for (const element of doc.querySelectorAll<HTMLElement>('[data-reader-row-index]')) {
    const index = Number(element.dataset.readerRowIndex);
    const row = current[index];
    if (!row || (mode !== 'split' && !row[mode])) continue;
    const rect = element.getBoundingClientRect();
    if (rect.height <= 0 || rect.bottom <= top || rect.top >= bottom) continue;
    const distance = index === preferred ? -1 : Math.abs((rect.top + rect.bottom) / 2 - center);
    if (!best || distance < best.distance) best = { row, distance, top: rect.top - top };
    if (distance < 0) break;
  }
  if (!best) return null;
  let rowIndex = 0;
  for (const row of merged) {
    if (row === best.row) return { rowIndex, top: best.top };
    if (mode === 'split' || row[mode]) rowIndex++;
  }
  return null;
}
