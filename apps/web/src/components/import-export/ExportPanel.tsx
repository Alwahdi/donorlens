'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@dl/ui/components/ui/select';
import { Label } from '@dl/ui/components/ui/label';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { useImportExportMutations } from '@dl/api';
import type { ImportEntityType, ImportExportFormat } from '@dl/api';

const ENTITY_OPTIONS: { value: ImportEntityType; label: string }[] = [
  { value: 'contacts', label: 'Contacts' },
  { value: 'donations', label: 'Donations' },
  { value: 'campaigns', label: 'Campaigns' },
  { value: 'events', label: 'Events' },
];

const FORMAT_OPTIONS: { value: ImportExportFormat; label: string; icon: React.ReactNode }[] = [
  { value: 'csv', label: 'CSV', icon: <FileText className="h-4 w-4" /> },
  { value: 'xlsx', label: 'Excel (XLSX)', icon: <FileSpreadsheet className="h-4 w-4" /> },
];

export function ExportPanel() {
  const [entityType, setEntityType] = useState<ImportEntityType>('contacts');
  const [format, setFormat] = useState<ImportExportFormat>('csv');
  const { exportData } = useImportExportMutations();

  const handleExport = async () => {
    try {
      const blob = await exportData.mutateAsync({ entityType, format });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `${entityType}-export-${date}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch (err: any) {
      toast.error(err.message || 'Export failed');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          Export Data
        </CardTitle>
        <CardDescription>
          Download your data as CSV or Excel files
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Data Type</Label>
            <Select value={entityType} onValueChange={(v) => setEntityType(v as ImportEntityType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENTITY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Format</Label>
            <div className="flex gap-2">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setFormat(opt.value)}
                  className={`flex items-center gap-2 px-3 py-2 text-sm rounded-md border flex-1 transition-colors ${
                    format === opt.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:bg-accent/50'
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Button onClick={handleExport} disabled={exportData.isPending} className="w-full sm:w-auto">
          {exportData.isPending ? (
            <AgentDots size="sm" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          Export {ENTITY_OPTIONS.find((o) => o.value === entityType)?.label}
        </Button>
      </CardContent>
    </Card>
  );
}
