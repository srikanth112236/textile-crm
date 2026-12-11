export default function RootLoading() {
  return (
    <div className="container mx-auto animate-pulse px-4 py-8" aria-busy="true" aria-label="Loading page">
      <div className="h-3 w-48 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-4 h-10 w-80 max-w-full rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-3 h-4 w-full max-w-xl rounded bg-slate-100 dark:bg-slate-800" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-80 rounded-2xl bg-sand" />
        ))}
      </div>
    </div>
  );
}
