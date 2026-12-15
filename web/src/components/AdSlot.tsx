// Reserved ad positions. Nothing renders until ads are switched on (NEXT_PUBLIC_ADS_ENABLED=true),
// and then each slot reserves its full height up front so an arriving ad never shifts the page (CLS).
// Placement rules: docs/ADS.md.

const HEIGHTS = {
  "in-content": "min-h-[280px]", // 300x250 plus label
  "below-result": "min-h-[280px]",
  sidebar: "min-h-[620px]", // 300x600 sticky, desktop only
} as const;

export type AdPlacement = keyof typeof HEIGHTS;

export function AdSlot({ placement, id }: { placement: AdPlacement; id: string }) {
  if (process.env.NEXT_PUBLIC_ADS_ENABLED !== "true") return null;
  const desktopOnly = placement === "sidebar" ? "hidden lg:block lg:sticky lg:top-24" : "";
  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={id}
      data-ad-placement={placement}
      className={`my-8 flex w-full flex-col items-center ${HEIGHTS[placement]} ${desktopOnly}`}
    >
      <span className="mb-1 text-xs uppercase tracking-wide text-muted">Advertisement</span>
    </aside>
  );
}
