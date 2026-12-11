export default function UserLoading() {
  return (
    <div className="animate-pulse p-4 sm:p-6" aria-busy="true" aria-label="Loading page">
      <div className="h-8 w-56 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-3 h-4 w-72 max-w-full rounded bg-slate-100 dark:bg-slate-800" />
      <div className="mt-6 space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-20 rounded-xl border bg-slate-100 dark:bg-slate-900" />
        ))}
      </div>
    </div>
  );
}
