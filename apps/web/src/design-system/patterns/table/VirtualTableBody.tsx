"use client";

import { useEffect, type ReactNode, type RefObject } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

export function VirtualTableBody({ count, parentRef, cellCount, renderRecord, onEndReached }: {
  count: number;
  parentRef: RefObject<HTMLDivElement | null>;
  cellCount: number;
  renderRecord: (index: number) => ReactNode;
  onEndReached?: () => void;
}) {
  "use no memo";
  // TanStack's imperative virtualizer owns its updates; keep it outside the compiled page.
  // eslint-disable-next-line react-hooks/incompatible-library -- This isolated component explicitly opts out of compiler memoization above.
  const virtualizer = useVirtualizer({ count, getScrollElement: () => parentRef.current, estimateSize: () => 56, overscan: 5 });
  const items = virtualizer.getVirtualItems();
  const top = items[0]?.start ?? 0;
  const bottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0;
  const lastIndex = items.at(-1)?.index;
  useEffect(() => {
    if (lastIndex !== undefined && lastIndex >= count - 1) onEndReached?.();
  }, [lastIndex, count, onEndReached]);
  return <>
    {top > 0 && <tbody aria-hidden="true"><tr><td className="!p-0 !border-0" style={{ height: top }} colSpan={cellCount} /></tr></tbody>}
    {items.map((item) => <tbody key={item.key} data-index={item.index} ref={virtualizer.measureElement}>{renderRecord(item.index)}</tbody>)}
    {bottom > 0 && <tbody aria-hidden="true"><tr><td className="!p-0 !border-0" style={{ height: bottom }} colSpan={cellCount} /></tr></tbody>}
  </>;
}
