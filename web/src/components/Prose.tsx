import { AdSlot } from "./AdSlot";

// Long-form page wrapper: readable measure on the left, sticky ad column on wide screens.
export function Prose({ children, adSlot }: { children: React.ReactNode; adSlot?: string }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_300px]">
      <article className="prose-page max-w-[68ch]">{children}</article>
      {adSlot ? <AdSlot placement="sidebar" id={adSlot} /> : null}
    </div>
  );
}
