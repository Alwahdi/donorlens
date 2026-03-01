'use client';

import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

interface SkeletonCardProps {
  count?: number;
}

export function SkeletonCard({ count = 1 }: SkeletonCardProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="bg-card border border-border rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <Skeleton height={24} width="60%" className="mb-2" />
              <Skeleton height={16} width="40%" />
            </div>
            <Skeleton circle width={40} height={40} />
          </div>
          <Skeleton count={2} className="mt-4" />
          <div className="flex gap-2 mt-4">
            <Skeleton height={32} width={80} />
            <Skeleton height={32} width={80} />
          </div>
        </div>
      ))}
    </>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="bg-muted p-4">
        <div className="grid grid-cols-4 gap-4">
          <Skeleton height={20} width="80%" />
          <Skeleton height={20} width="80%" />
          <Skeleton height={20} width="80%" />
          <Skeleton height={20} width="80%" />
        </div>
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="p-4">
            <div className="grid grid-cols-4 gap-4">
              <Skeleton height={20} />
              <Skeleton height={20} />
              <Skeleton height={20} />
              <Skeleton height={20} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonForm() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton height={16} width={100} />
        <Skeleton height={40} />
      </div>
      <div className="space-y-2">
        <Skeleton height={16} width={100} />
        <Skeleton height={40} />
      </div>
      <div className="space-y-2">
        <Skeleton height={16} width={100} />
        <Skeleton height={100} />
      </div>
      <Skeleton height={44} width={120} />
    </div>
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return <Skeleton count={lines} />;
}
