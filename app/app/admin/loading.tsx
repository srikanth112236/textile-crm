export default function AdminLoading() {
  return (
    <div className="mx-auto max-w-[1400px] animate-pulse p-4 sm:p-6" aria-busy="true" aria-label="Loading page">
      <div className="h-8 w-56 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-3 h-4 w-80 max-w-full rounded bg-slate-100 dark:bg-slate-800" />
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-20 rounded-xl border bg-slate-100 dark:bg-slate-900" />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {[...Array(10)].map((_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border">
            <div className="aspect-square bg-slate-100 dark:bg-slate-900" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
