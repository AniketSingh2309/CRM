export default function Loading() {
  return (
    <div className="flex h-full flex-col">
      <div className="h-12 border-b border-gray-200 bg-white" />
      <div className="flex flex-1 gap-2 overflow-hidden p-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="w-72 shrink-0">
            <div className="mb-2 h-4 w-24 animate-pulse rounded bg-gray-200" />
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }).map((_, j) => (
                <div key={j} className="h-24 animate-pulse rounded-o bg-gray-200/70" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
