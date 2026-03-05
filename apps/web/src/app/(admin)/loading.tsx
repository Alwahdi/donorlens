export default function AdminLoading() {
  return (
    <div className="flex min-h-screen">
      {/* Admin sidebar skeleton */}
      <div className="hidden lg:flex w-64 flex-col border-r border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
        <div className="p-4 space-y-4 animate-pulse">
          <div className="h-8 w-36 bg-gray-200 dark:bg-gray-800 rounded" />
          <div className="space-y-2">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-9 bg-gray-100 dark:bg-gray-800/60 rounded-md" />
            ))}
          </div>
        </div>
      </div>

      {/* Content area skeleton */}
      <div className="flex-1 p-6 space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-gray-200 dark:bg-gray-800 rounded" />
        <div className="h-64 bg-gray-200 dark:bg-gray-800 rounded-lg" />
        <div className="h-48 bg-gray-200 dark:bg-gray-800 rounded-lg" />
      </div>
    </div>
  );
}
