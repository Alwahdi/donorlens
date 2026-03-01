'use client';

import { useState, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import { Progress } from '@dl/ui/components/ui/progress';
import { Badge } from '@dl/ui/components/ui/badge';
import { DataTable, type TypedColumnDef } from '@dl/ui/components/ui';
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { parseCSV, exportToCSV, CSVParseResult } from '@/lib/csv';
import { useDonorListQuery, useDonorMutations, type Donor, type CreateDonorInput } from '@dl/api';

interface ImportRow {
  id: number;
  row: number;
  data: Partial<CreateDonorInput>;
  status: 'pending' | 'valid' | 'invalid';
  errors: string[];
}

const REQUIRED_FIELDS = ['email'];
const OPTIONAL_FIELDS = [
  { key: 'firstName', label: 'First Name' },
  { key: 'lastName', label: 'Last Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'addressLine1', label: 'Address Line 1' },
  { key: 'addressLine2', label: 'Address Line 2' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'postalCode', label: 'Postal Code' },
  { key: 'country', label: 'Country' },
  { key: 'donorStatus', label: 'Status', options: ['active', 'lapsed', 'prospect', 'inactive'] },
  { key: 'notes', label: 'Notes' },
  { key: 'tags', label: 'Tags (comma-separated)' },
];

const EXPORT_COLUMNS: (keyof Donor)[] = [
  'id',
  'firstName',
  'lastName',
  'email',
  'phone',
  'addressLine1',
  'addressLine2',
  'city',
  'state',
  'postalCode',
  'country',
  'donorStatus',
  'totalGiven',
  'totalGifts',
  'lastGiftDate',
  'notes',
  'tags',
  'createdAt',
  'updatedAt',
];

export default function ImportExportPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importData, setImportData] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [showPreview, setShowPreview] = useState(true);
  const [importFilter, setImportFilter] = useState('');
  
  const { data: donors = [], isLoading, refetch } = useDonorListQuery({ limit: 10000 });
  const { create } = useDonorMutations();

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    
    try {
      const result = await parseCSV<Record<string, string>>(file);
      const validated = validateImportData(result);
      setImportData(validated);
      toast.success(`Parsed ${validated.length} rows`);
    } catch (error) {
      toast.error('Failed to parse CSV file');
    }
  };

  const validateImportData = (result: CSVParseResult<Record<string, string>>): ImportRow[] => {
    return result.data.map((row, index) => {
      const errors: string[] = [];
      const data: Partial<CreateDonorInput> = {};

      REQUIRED_FIELDS.forEach(field => {
        if (!row[field]?.trim()) {
          errors.push(`${field} is required`);
        }
      });

      if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
        errors.push('Invalid email format');
      }

      if (row.donorStatus && !['active', 'lapsed', 'prospect', 'inactive'].includes(row.donorStatus)) {
        errors.push(`Invalid status: ${row.donorStatus}`);
      }

      if (row.tags) {
        data.tags = row.tags.split(',').map(t => t.trim()).filter(Boolean);
      }

      data.firstName = row.firstName?.trim() || undefined;
      data.lastName = row.lastName?.trim() || undefined;
      data.email = row.email?.trim() || undefined;
      data.phone = row.phone?.trim() || undefined;
      data.addressLine1 = row.addressLine1?.trim() || undefined;
      data.addressLine2 = row.addressLine2?.trim() || undefined;
      data.city = row.city?.trim() || undefined;
      data.state = row.state?.trim() || undefined;
      data.postalCode = row.postalCode?.trim() || undefined;
      data.country = row.country?.trim() || undefined;
      data.donorStatus = (row.donorStatus as CreateDonorInput['donorStatus']) || 'prospect';
      data.notes = row.notes?.trim() || undefined;

      return {
        id: index + 1,
        row: index + 1,
        data,
        status: errors.length > 0 ? 'invalid' : 'valid',
        errors,
      };
    });
  };

  const handleImport = async () => {
    const validRows = importData.filter(r => r.status === 'valid');
    if (validRows.length === 0) {
      toast.error('No valid rows to import');
      return;
    }

    setImporting(true);
    setImportProgress(0);

    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < validRows.length; i++) {
      try {
        await create.mutateAsync(validRows[i]!.data as CreateDonorInput);
        successCount++;
      } catch {
        errorCount++;
      }

      setImportProgress(Math.round(((i + 1) / validRows.length) * 100));
    }

    setImporting(false);
    toast.success(`Imported ${successCount} donors${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
    refetch();
    setImportData([]);
    setFileName('');
  };

  const handleExport = () => {
    if (!donors || donors.length === 0) {
      toast.error('No donors to export');
      return;
    }

    const exportData = donors.map((d: Donor) => ({
      ...d,
      tags: d.tags.join(', '),
    }));

    exportToCSV(exportData, `donors-export-${new Date().toISOString().split('T')[0]}.csv`, EXPORT_COLUMNS);
    toast.success(`Exported ${donors.length} donors`);
  };

  const handleClearImport = () => {
    setImportData([]);
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validCount = importData.filter(r => r.status === 'valid').length;
  const invalidCount = importData.filter(r => r.status === 'invalid').length;

  return (
    <div className="container mx-auto py-8 max-w-6xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8"
      >
        <div>
          <h1 className="text-3xl font-bold">Import / Export</h1>
          <p className="text-muted-foreground mt-1">
            Import donors from CSV or export your donor data
          </p>
        </div>

        <Tabs defaultValue="import" className="space-y-6">
          <TabsList>
            <TabsTrigger value="import" className="gap-2">
              <Upload className="h-4 w-4" />
              Import
            </TabsTrigger>
            <TabsTrigger value="export" className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </TabsTrigger>
          </TabsList>

          <TabsContent value="import" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5" />
                  Import Donors
                </CardTitle>
                <CardDescription>
                  Upload a CSV file with donor information. Required: email
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div
                  className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center hover:border-muted-foreground/50 transition-colors cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Upload className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
                  <p className="font-medium">Click to upload CSV</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    or drag and drop file here
                  </p>
                </div>

                {fileName && (
                  <div className="flex items-center gap-2 text-sm">
                    <FileSpreadsheet className="h-4 w-4 text-green-500" />
                    <span>{fileName}</span>
                    <Button variant="ghost" size="sm" onClick={handleClearImport}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {importData.length > 0 && (
                  <>
                    <div className="flex gap-4">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        <span className="text-sm">{validCount} valid</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <XCircle className="h-4 w-4 text-red-500" />
                        <span className="text-sm">{invalidCount} invalid</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowPreview(!showPreview)}
                      >
                        {showPreview ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                        {showPreview ? 'Hide' : 'Show'} Preview
                      </Button>
                    </div>

                    {showPreview && (
                      <DataTable
                        globalFilter={importFilter}
                        onGlobalFilterChange={setImportFilter}
                        columns={[
                          {
                            accessorKey: 'row',
                            header: 'Row',
                            cell: ({ row }) => (
                              <span className="text-[13px] tabular-nums text-foreground">{row.original.row}</span>
                            ),
                          },
                          {
                            accessorKey: 'status',
                            header: 'Status',
                            meta: {
                              type: 'enum' as const,
                              filterOptions: [
                                { label: 'Valid', value: 'valid' },
                                { label: 'Invalid', value: 'invalid' },
                              ],
                            },
                            cell: ({ row }) =>
                              row.original.status === 'valid' ? (
                                <CheckCircle2 className="h-4 w-4 text-green-500" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-500" />
                              ),
                          },
                          {
                            id: 'firstName',
                            accessorFn: (row) => row.data.firstName || '-',
                            header: 'First Name',
                            cell: ({ row }) => (
                              <span className="text-[13px] text-foreground">{row.original.data.firstName || '-'}</span>
                            ),
                          },
                          {
                            id: 'lastName',
                            accessorFn: (row) => row.data.lastName || '-',
                            header: 'Last Name',
                            cell: ({ row }) => (
                              <span className="text-[13px] text-foreground">{row.original.data.lastName || '-'}</span>
                            ),
                          },
                          {
                            id: 'email',
                            accessorFn: (row) => row.data.email || '-',
                            header: 'Email',
                            cell: ({ row }) => (
                              <span className="text-[13px] text-foreground">{row.original.data.email || '-'}</span>
                            ),
                          },
                          {
                            id: 'phone',
                            accessorFn: (row) => row.data.phone || '-',
                            header: 'Phone',
                            cell: ({ row }) => (
                              <span className="text-[13px] text-foreground">{row.original.data.phone || '-'}</span>
                            ),
                          },
                          {
                            id: 'issues',
                            accessorFn: (row) => row.errors.join(', '),
                            header: 'Issues',
                            cell: ({ row }) =>
                              row.original.errors.length > 0 ? (
                                <div className="flex items-center gap-1">
                                  <AlertTriangle className="h-3 w-3 text-amber-500" />
                                  <span className="text-xs text-amber-600">
                                    {row.original.errors.join(', ')}
                                  </span>
                                </div>
                              ) : null,
                          },
                        ] as TypedColumnDef<ImportRow>[]}
                        data={importData}
                        pagination={{ pageIndex: 0, pageSize: 50, pageSizeOptions: [25, 50, 100] }}
                        density="normal"
                      />
                    )}

                    {importing && (
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Importing...</span>
                          <span>{importProgress}%</span>
                        </div>
                        <Progress value={importProgress} />
                      </div>
                    )}

                    <div className="flex gap-3">
                      <Button onClick={handleImport} disabled={importing || validCount === 0}>
                        {importing ? (
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <ArrowRight className="h-4 w-4 mr-2" />
                        )}
                        Import {validCount} Donors
                      </Button>
                      <Button variant="outline" onClick={handleClearImport} disabled={importing}>
                        Cancel
                      </Button>
                    </div>
                  </>
                )}

              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="export" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5" />
                  Export Donors
                </CardTitle>
                <CardDescription>
                  Download your donor data as a CSV file
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                  <Users className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <p className="font-medium">
                      {isLoading ? 'Loading...' : `${donors?.length || 0} donors available`}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Export all donors with their complete information
                    </p>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-muted p-3">
                    <h4 className="font-medium text-sm">Export Columns</h4>
                  </div>
                  <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-2">
                    {EXPORT_COLUMNS.map((col) => (
                      <Badge key={col} variant="secondary" className="text-xs">
                        {col}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Button onClick={handleExport} disabled={isLoading || !donors?.length}>
                  <Download className="h-4 w-4 mr-2" />
                  Export {donors?.length || 0} Donors
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}
