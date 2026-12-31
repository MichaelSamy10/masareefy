/** Prefetched with every link, so a click shows the next page's outline at once. */
export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-8">
      <span className="sr-only">بيحمل...</span>
      <div className="h-10 w-48 rounded-lg bg-sunken" />
      <div className="h-11 w-72 max-w-full rounded-lg bg-sunken" />
      <div className="h-64 rounded-2xl bg-sunken" />
    </div>
  );
}
