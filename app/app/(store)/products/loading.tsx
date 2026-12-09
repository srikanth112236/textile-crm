export default function ProductsLoading() {
  return (
    <div className="container mx-auto animate-pulse px-4 py-8">
      <div className="h-3 w-48 rounded bg-slate-200" />
      <div className="mt-4 h-9 w-72 rounded bg-slate-200" />
      <div className="mt-3 h-4 w-full max-w-xl rounded bg-slate-100" />

      <div className="mt-8 grid gap-6 lg:grid-cols-4">
        <div className="hidden h-[440px] rounded-2xl bg-sand lg:col-span-1 lg:block" />
        <div className="grid grid-cols-2 gap-4 lg:col-span-3 lg:grid-cols-3 lg:gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-sand" />
          ))}
        </div>
      </div>
    </div>
  );
}
