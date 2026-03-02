'use client';

import { Badge } from '@dl/ui/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { History } from 'lucide-react';
import { useImportHistoryQuery } from '@dl/api';
import type { ImportJob } from '@dl/api';

const STATUS_BADGE: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
  pending: { variant: 'outline', label: 'Pending' },
  validating: { variant: 'secondary', label: 'Validating' },
  ready: { variant: 'secondary', label: 'Ready' },
  processing: { variant: 'default', label: 'Processing' },
  completed: { variant: 'default', label: 'Completed' },
  failed: { variant: 'destructive', label: 'Failed' },
};

export function ImportHistoryTable() {
  const { data: jobs = [], isLoading } = useImportHistoryQuery();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Import History
        </CardTitle>
        <CardDescription>Past import operations</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : jobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No imports yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2 font-medium">File</th>
                  <th className="text-left p-2 font-medium">Type</th>
                  <th className="text-left p-2 font-medium">Status</th>
                  <th className="text-right p-2 font-medium">Imported</th>
                  <th className="text-right p-2 font-medium">Skipped</th>
                  <th className="text-right p-2 font-medium">Errors</th>
                  <th className="text-left p-2 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job: ImportJob) => {
                  const badge = STATUS_BADGE[job.status] ?? STATUS_BADGE.pending!;
                  return (
                    <tr key={job.id} className="border-b">
                      <td className="p-2 truncate max-w-[200px]">{job.fileName}</td>
                      <td className="p-2 capitalize">{job.entityType}</td>
                      <td className="p-2">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td className="p-2 text-right tabular-nums">{job.importedRows}</td>
                      <td className="p-2 text-right tabular-nums">{job.skippedRows}</td>
                      <td className="p-2 text-right tabular-nums">{job.errorRows}</td>
                      <td className="p-2 text-muted-foreground">
                        {new Date(job.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
