export default function ProductDetailLoading() {
  return (
    <div className="container mx-auto animate-pulse px-4 py-8">
      {/* breadcrumbs */}
      <div className="h-3 w-56 rounded bg-slate-200" />

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* gallery */}
        <div className="flex flex-col gap-4 sm:flex-row lg:col-span-6">
          <div className="order-2 flex gap-3 sm:order-1 sm:flex-col">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 w-16 shrink-0 rounded-xl bg-slate-200 sm:h-24 sm:w-20" />
            ))}
          </div>
          <div className="order-1 aspect-square flex-1 rounded-3xl bg-slate-200 sm:order-2" />
        </div>

        {/* details */}
        <div className="space-y-5 lg:col-span-6">
          <div className="flex gap-2">
            <div className="h-5 w-24 rounded-full bg-slate-200" />
            <div className="h-5 w-28 rounded-full bg-slate-100" />
          </div>
          <div className="h-8 w-3/4 rounded bg-slate-200" />
          <div className="h-7 w-36 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-12 w-full rounded-2xl bg-slate-100" />
          <div className="flex gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 w-12 rounded-xl bg-slate-200" />
            ))}
          </div>
          <div className="h-14 w-full rounded-2xl bg-slate-200" />
          <div className="h-12 w-full rounded-2xl bg-slate-200" />
          <div className="h-24 w-full rounded-2xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
