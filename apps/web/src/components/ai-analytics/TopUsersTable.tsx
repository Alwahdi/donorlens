'use client';

import { Users } from 'lucide-react';
import { useAIUsageOverviewQuery } from '@dl/api';

function TableSkeleton() {
  return (
    <div className="animate-pulse space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-8 w-full rounded bg-muted/50" />
      ))}
    </div>
  );
}

export function TopUsersTable() {
  const { data, isLoading } = useAIUsageOverviewQuery();

  const users = data?.topUsers ?? [];

  return (
    <div className="rounded-lg border border-border/60 bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <Users className="h-4 w-4 text-amber-500" />
        <h2 className="text-[13px] font-semibold text-foreground">Top Users</h2>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : users.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">No user usage data yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-border/40">
                <th className="pb-2 text-left font-medium text-muted-foreground">User ID</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Tokens Used</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Requests</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user, idx) => (
                <tr key={user.userId} className="border-b border-border/20 last:border-0">
                  <td className="py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground">
                        {idx + 1}
                      </span>
                      <span className="font-mono text-[11px] text-foreground">
                        {user.userId.length > 16
                          ? `${user.userId.slice(0, 8)}...${user.userId.slice(-4)}`
                          : user.userId}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-foreground">
                    {user.tokensUsed.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                    {user.requestCount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
