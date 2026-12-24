import { ADS_ENABLED, AdSlot } from "./AdSlot";

// Long-form page wrapper: readable measure on the left. The 300 px ad column on wide screens
// exists only while ads are switched on; with ads off it takes no space.
export function Prose({ children, adSlot }: { children: React.ReactNode; adSlot?: string }) {
  const withAdColumn = ADS_ENABLED && adSlot;
  return (
    <div className={`mx-auto grid max-w-5xl gap-10 px-4 py-10 ${withAdColumn ? "lg:grid-cols-[minmax(0,1fr)_300px]" : ""}`}>
      <article className="prose-page min-w-0 max-w-[68ch]">{children}</article>
      {withAdColumn ? <AdSlot placement="sidebar" id={adSlot} /> : null}
    </div>
  );
}
