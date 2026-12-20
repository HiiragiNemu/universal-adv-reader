'use client';

import { useLayoutEffect, useRef } from 'react';

// Only the beginning of the document needs space for the default floating
// toolbar. Let the space scroll away with the page; don't inset every row.
export function ReaderDockClearance() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const gap = ref.current;
    const scroller = gap?.closest<HTMLElement>('.magi-reader-main');
    const dock = scroller?.closest('#magi-reader-display')
      ?.querySelector<HTMLElement>('.magi-reader-utility-widget');
    if (!gap || !scroller || !dock) return;

    const narrow = window.matchMedia('(max-width: 1023px)');
    const update = () => {
      // An explicitly dragged/restored dock is no longer a top inset.
      const space = narrow.matches && !dock.style.top
        ? Math.max(0, Math.ceil(dock.getBoundingClientRect().bottom + 8
          - gap.getBoundingClientRect().top - scroller.scrollTop))
        : 0;
      const height = space + 'px';
      if (gap.style.height !== height) gap.style.height = height;
    };
    update();
    const sizes = new ResizeObserver(update);
    sizes.observe(dock);
    sizes.observe(scroller);
    const position = new MutationObserver(update);
    position.observe(dock, { attributes: true, attributeFilter: ['style'] });
    narrow.addEventListener('change', update);
    return () => {
      sizes.disconnect();
      position.disconnect();
      narrow.removeEventListener('change', update);
    };
  }, []);
  return <div ref={ref} aria-hidden="true" data-reader-dock-clearance="" />;
}
