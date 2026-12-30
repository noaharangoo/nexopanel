import { Skeleton } from "@/components/ui/misc";

export default function Loading() {
  return (
    <div role="status" aria-label="Cargando">
      <div className="mb-6 flex items-center justify-between"><Skeleton className="h-7 w-44" /><Skeleton className="h-9 w-32" /></div>
      <div className="surface divide-y divide-line">
        <div className="flex gap-2 p-4"><Skeleton className="h-9 w-64" /><Skeleton className="h-9 w-28" /></div>
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="flex items-center gap-4 p-4"><Skeleton className="size-9 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-3 w-1/4" /></div><Skeleton className="h-4 w-20" /></div>)}
      </div>
    </div>
  );
}
