export type SourceRowProgress = {
  progress_rows?: number; chinese_rows?: number; reviewed_rows?: number; pending_review_rows?: number;
};
export const sourcePercent = (value: number,total: number): number => total<=0?0:value>=total?100:Math.floor(Math.max(0,value)/total*10000)/100;
export function sourceRowTotals(stories: readonly SourceRowProgress[]) {
  if(!stories.length || stories.some(s=>![s.progress_rows,s.chinese_rows,s.reviewed_rows,s.pending_review_rows].every(v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)))return null;
  const totals=stories.reduce((a,s)=>({rows:a.rows+s.progress_rows!,chinese:a.chinese+s.chinese_rows!,reviewed:a.reviewed+s.reviewed_rows!,pending:a.pending+s.pending_review_rows!}),{rows:0,chinese:0,reviewed:0,pending:0});
  if(totals.reviewed+totals.pending!==totals.chinese||totals.chinese>totals.rows)throw Error('来源进度分母错误');
  return {...totals,coveragePercent:sourcePercent(totals.chinese,totals.rows),reviewedPercent:sourcePercent(totals.reviewed,totals.rows),pendingPercent:sourcePercent(totals.pending,totals.rows)};
}

/** Source composition, not translation coverage: original/reviewed rows,
 * pending Chinese rows, and rows without a Chinese line partition the corpus.
 * Bound both sides of each transition by the smaller adjacent band. */
export function nativeSourceWash(totals: ReturnType<typeof sourceRowTotals>) {
  if (!totals?.rows) return undefined;
  const { rows, reviewed, pending, chinese } = totals;
  const bands = [
    { n: reviewed, ink: 'var(--adv-reviewed)' },
    { n: pending, ink: 'var(--adv-pending)' },
    { n: rows - chinese, ink: 'var(--adv-missing)' },
  ].filter(b => b.n > 0);
  const feather = (a: number, b: number) => Math.min(.05 * rows, a / 2, b / 2);
  const pct = (n: number) => Number((100 * n / rows).toFixed(6)) + '%';
  let end = 0;
  const stops = bands.map(({n, ink}, i) => {
    const start = end;
    end += n;
    return ink + ' ' + pct(start + (i ? feather(bands[i-1].n, n) : 0))
      + ' ' + pct(end - (i + 1 < bands.length ? feather(n, bands[i+1].n) : 0));
  });
  return 'linear-gradient(90deg, ' + stops.join(', ') + ')';
}
