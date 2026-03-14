'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { Card, CardContent } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Label } from '@dl/ui/components/ui/label';
import {
  Upload,
  FileSpreadsheet,
  Sparkles,
  FileStack,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MinusCircle,
  Info,
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Users,
  DollarSign,
  Megaphone,
  CalendarDays,
  X,
  Wand2,
} from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { useImportExportMutations, useImportPresetsQuery, useImportProgressQuery } from '@dl/api';
import type {
  ImportEntityType,
  DuplicateStrategy,
  ImportFieldDef,
  ImportResult,
  PreviewRow,
  MappingConfidence,
  DataQualitySuggestion,
  SmartImportPreview,
  TransformRule,
} from '@dl/api';
import { TransformRulesStep } from './TransformRulesStep';

type Step = 'drop' | 'review' | 'transforms' | 'processing' | 'result';

const ENTITY_META: Record<
  ImportEntityType,
  { label: string; icon: React.ReactNode; color: string }
> = {
  contacts: { label: 'Contacts', icon: <Users className="h-4 w-4" />, color: 'text-blue-600' },
  donations: {
    label: 'Donations',
    icon: <DollarSign className="h-4 w-4" />,
    color: 'text-green-600',
  },
  campaigns: {
    label: 'Campaigns',
    icon: <Megaphone className="h-4 w-4" />,
    color: 'text-purple-600',
  },
  events: { label: 'Events', icon: <CalendarDays className="h-4 w-4" />, color: 'text-orange-600' },
};

export function ImportWizard() {
  const [step, setStep] = useState<Step>('drop');
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [presetId, setPresetId] = useState<string | undefined>(undefined);
  const [showPresets, setShowPresets] = useState(false);

  // Review state
  const [preview, setPreview] = useState<SmartImportPreview | null>(null);
  const [entityType, setEntityType] = useState<ImportEntityType | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [mappingConfidence, setMappingConfidence] = useState<
    Record<string, MappingConfidence> | undefined
  >();
  const [mappingSource, setMappingSource] = useState<'ai' | 'preset' | 'alias' | undefined>();
  const [availableFields, setAvailableFields] = useState<ImportFieldDef[]>([]);
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('skip');
  const [validRows, setValidRows] = useState(0);
  const [invalidRows, setInvalidRows] = useState(0);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [showMapping, setShowMapping] = useState(false);
  const [qualitySuggestions, setQualitySuggestions] = useState<DataQualitySuggestion[] | null>(
    null
  );
  const [qualityExpanded, setQualityExpanded] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [transformRules, setTransformRules] = useState<TransformRule[]>([]);
  const [backgroundJobId, setBackgroundJobId] = useState<string | null>(null);
  const [backgroundTotal, setBackgroundTotal] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { upload, applyMapping, execute, analyze } = useImportExportMutations();
  const { data: presets } = useImportPresetsQuery();
  const { data: progress } = useImportProgressQuery(backgroundJobId, step === 'processing');

  useEffect(() => {
    if (!progress || step !== 'processing') return;
    if (progress.status === 'completed' || progress.status === 'failed') {
      setImportResult({
        jobId: progress.jobId,
        status: progress.status,
        totalRows: backgroundTotal,
        importedRows: progress.importedRows,
        skippedRows: progress.skippedRows,
        updatedRows: progress.updatedRows,
        errorRows: progress.errorRows,
        errors: [],
      });
      setBackgroundJobId(null);
      setStep('result');
      if (progress.status === 'completed') {
        toast.success(`Imported ${progress.importedRows} records`);
      } else {
        toast.error('Import failed');
      }
    }
  }, [progress, step, backgroundTotal]);

  const handleFileDrop = useCallback(
    async (file: File) => {
      if (!isValidFile(file)) {
        toast.error('Please upload a CSV or Excel file');
        return;
      }
      setSelectedFile(file);

      try {
        const result = await upload.mutateAsync({ file, presetId });
        setPreview(result);
        setEntityType(result.entityType);
        setMapping(result.suggestedMapping);
        setMappingConfidence(result.mappingConfidence);
        setMappingSource(result.mappingSource);
        setAvailableFields(result.availableFields);
        setValidRows(result.validRows);
        setInvalidRows(result.invalidRows);
        setPreviewRows(result.preview);
        setStep('review');

        const detConf = result.detectedType?.confidence;
        if (detConf !== undefined && detConf < 0.7) {
          toast.info('Data type auto-detected — please verify below');
        } else {
          toast.success(
            `Detected ${ENTITY_META[result.entityType].label} — ${result.totalRows} rows parsed`
          );
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to process file');
      }
    },
    [presetId, upload]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileDrop(file);
    },
    [handleFileDrop]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileDrop(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleEntityTypeChange = useCallback(
    async (newType: ImportEntityType) => {
      if (!preview || newType === entityType) return;
      setEntityType(newType);

      try {
        const result = await applyMapping.mutateAsync({
          jobId: preview.jobId,
          input: { columnMapping: mapping, duplicateStrategy, entityType: newType },
        });
        setValidRows(result.validRows);
        setInvalidRows(result.invalidRows);
        setPreviewRows(result.preview);
        if (result.availableFields) {
          setAvailableFields(result.availableFields);
          // Re-map will have happened server-side
        }
        toast.success(`Switched to ${ENTITY_META[newType].label}`);
      } catch (err: any) {
        toast.error(err.message || 'Failed to switch type');
      }
    },
    [preview, entityType, mapping, duplicateStrategy, applyMapping]
  );

  const handleFieldChange = (header: string, value: string) => {
    const updated = { ...mapping };
    if (value === '__skip__') {
      delete updated[header];
    } else {
      updated[header] = value;
    }
    setMapping(updated);
  };

  const handleExecute = useCallback(async () => {
    if (!preview) return;

    // Apply the final mapping first
    try {
      const mappingResult = await applyMapping.mutateAsync({
        jobId: preview.jobId,
        input: {
          columnMapping: mapping,
          duplicateStrategy,
          transformRules: transformRules.length > 0 ? transformRules : undefined,
        },
      });
      setValidRows(mappingResult.validRows);
      setInvalidRows(mappingResult.invalidRows);
      setPreviewRows(mappingResult.preview);
    } catch (err: any) {
      toast.error(err.message || 'Validation failed');
      return;
    }

    try {
      const result = await execute.mutateAsync(preview.jobId);
      if (result.background) {
        setBackgroundJobId(preview.jobId);
        setBackgroundTotal(preview.totalRows);
        setStep('processing');
        toast.info('Large import running in background...');
      } else {
        setImportResult(result);
        setStep('result');
        if (result.status === 'completed') {
          toast.success(`Imported ${result.importedRows} records`);
        } else {
          toast.error('Import completed with errors');
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Import failed');
    }
  }, [preview, mapping, duplicateStrategy, transformRules, applyMapping, execute]);

  const handleAnalyze = useCallback(async () => {
    if (!preview || hasAnalyzed) return;
    setHasAnalyzed(true);
    try {
      const suggestions = await analyze.mutateAsync(preview.jobId);
      setQualitySuggestions(suggestions);
    } catch {
      setQualitySuggestions([]);
    }
  }, [preview, hasAnalyzed, analyze]);

  const handleReset = () => {
    setStep('drop');
    setSelectedFile(null);
    setPresetId(undefined);
    setPreview(null);
    setEntityType(null);
    setMapping({});
    setMappingConfidence(undefined);
    setMappingSource(undefined);
    setAvailableFields([]);
    setDuplicateStrategy('skip');
    setValidRows(0);
    setInvalidRows(0);
    setPreviewRows([]);
    setImportResult(null);
    setShowMapping(false);
    setTransformRules([]);
    setQualitySuggestions(null);
    setQualityExpanded(false);
    setHasAnalyzed(false);
    setBackgroundJobId(null);
    setBackgroundTotal(0);
  };

  // ─── Processing Step (background import) ─────────────────────────────────
  if (step === 'processing' && entityType) {
    const pct = progress?.progress ?? 0;
    const meta = ENTITY_META[entityType];
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <div className="relative mb-6 inline-block">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
              <AgentDots size="sm" />
            </div>
          </div>
          <h3 className="text-lg font-semibold">Importing {meta.label}...</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {progress
              ? `${progress.processedRows.toLocaleString()} of ${backgroundTotal.toLocaleString()} rows processed`
              : 'Starting import...'}
          </p>
        </div>
        <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
          <div
            className="bg-primary h-3 rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-center text-sm text-muted-foreground">{pct}% complete</p>
        {progress && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Imported" value={progress.importedRows} color="text-green-600" />
            <StatCard label="Updated" value={progress.updatedRows} color="text-blue-600" />
            <StatCard label="Skipped" value={progress.skippedRows} color="text-amber-600" />
            <StatCard label="Errors" value={progress.errorRows} color="text-red-500" />
          </div>
        )}
      </div>
    );
  }

  // ─── Drop Step ────────────────────────────────────────────────────────────
  if (step === 'drop') {
    return (
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-2xl transition-all cursor-pointer group ${
            dragOver
              ? 'border-primary bg-primary/5 scale-[1.01]'
              : 'border-muted-foreground/20 hover:border-primary/50 hover:bg-accent/30'
          } ${upload.isPending ? 'pointer-events-none' : ''}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleInputChange}
            className="hidden"
          />
          <div className="flex flex-col items-center py-16 px-8">
            {upload.isPending ? (
              <>
                <div className="relative mb-6">
                  <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                    <AgentDots size="sm" />
                  </div>
                </div>
                <p className="text-lg font-semibold">Analyzing your file...</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Detecting data type and mapping columns
                </p>
                {selectedFile && (
                  <div className="flex items-center gap-2 mt-4 px-3 py-1.5 bg-muted/50 rounded-lg text-sm">
                    <FileSpreadsheet className="h-4 w-4 text-green-500" />
                    <span className="truncate max-w-[300px]">{selectedFile.name}</span>
                    <span className="text-muted-foreground">({formatSize(selectedFile.size)})</span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="relative mb-6">
                  <div className="h-16 w-16 rounded-2xl bg-muted/50 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                    <Upload className="h-8 w-8 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center">
                    <Wand2 className="h-3.5 w-3.5 text-primary" />
                  </div>
                </div>
                <p className="text-lg font-semibold">Drop your file here</p>
                <p className="text-sm text-muted-foreground mt-1 text-center max-w-md">
                  Just drop any CSV or Excel file — we'll automatically detect what's in it and map
                  your columns. Contacts, donations, campaigns, events — all in one place.
                </p>
                <div className="flex items-center gap-3 mt-6 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" /> Contacts
                  </span>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3" /> Donations
                  </span>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1">
                    <Megaphone className="h-3 w-3" /> Campaigns
                  </span>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" /> Events
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-4">CSV or XLSX up to 50,000 rows</p>
              </>
            )}
          </div>
        </div>

        {/* Optional: Platform Preset */}
        <div>
          <button
            type="button"
            onClick={() => setShowPresets(!showPresets)}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {showPresets ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            Importing from another platform?
          </button>

          {showPresets && presets && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-muted-foreground">
                Select your source platform for automatic column mapping:
              </p>
              {presetId && (
                <button
                  onClick={() => setPresetId(undefined)}
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-primary/10 text-primary"
                >
                  {presets.find((p) => p.id === presetId)?.name}
                  <X className="h-3 w-3" />
                </button>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => setPresetId(preset.id === presetId ? undefined : preset.id)}
                    className={`px-3 py-2 text-sm rounded-md border text-left transition-colors ${
                      presetId === preset.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border hover:bg-accent/50'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Result Step ──────────────────────────────────────────────────────────
  if (step === 'result' && importResult && entityType) {
    const hasErrors = importResult.errorRows > 0;
    return (
      <div className="space-y-6">
        <div className="text-center py-4">
          {importResult.status === 'completed' ? (
            <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-3" />
          ) : (
            <XCircle className="h-12 w-12 mx-auto text-red-500 mb-3" />
          )}
          <h3 className="text-lg font-semibold">
            {importResult.status === 'completed' ? 'Import Complete' : 'Import Failed'}
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Imported" value={importResult.importedRows} color="text-green-600" />
          <StatCard label="Updated" value={importResult.updatedRows} color="text-blue-600" />
          <StatCard label="Skipped" value={importResult.skippedRows} color="text-amber-600" />
          <StatCard label="Errors" value={importResult.errorRows} color="text-red-500" />
        </div>

        {hasErrors && importResult.errors.length > 0 && (
          <div className="border rounded-lg p-4 space-y-2 max-h-[200px] overflow-y-auto">
            <p className="text-sm font-medium text-red-600">Errors:</p>
            {importResult.errors.slice(0, 20).map((err, i) => (
              <p key={i} className="text-xs text-muted-foreground">
                Row {err.row}: {err.message}
                {err.field && ` (${err.field})`}
              </p>
            ))}
            {importResult.errors.length > 20 && (
              <p className="text-xs text-muted-foreground">
                ...and {importResult.errors.length - 20} more errors
              </p>
            )}
          </div>
        )}

        <div className="flex gap-3">
          <Button onClick={handleReset} variant="outline" className="flex-1">
            <RefreshCw className="h-4 w-4 mr-2" />
            Import More
          </Button>
          <Button asChild className="flex-1">
            <a href={`/dashboard/${entityType === 'contacts' ? 'donors' : entityType}`}>
              View {ENTITY_META[entityType].label}
              <ArrowRight className="h-4 w-4 ml-2" />
            </a>
          </Button>
        </div>
      </div>
    );
  }

  // ─── Review Step ──────────────────────────────────────────────────────────
  if (step === 'review' && preview && entityType) {
    const mappedFields = new Set(Object.values(mapping));
    const requiredFields = availableFields.filter((f) => f.required);
    const missingRequired = requiredFields.filter((f) => !mappedFields.has(f.key));
    const meta = ENTITY_META[entityType];
    const detectedConf = preview.detectedType?.confidence;

    return (
      <div className="space-y-5">
        {/* Header: file + detected type */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileSpreadsheet className="h-4 w-4 text-green-500 shrink-0" />
              <span className="truncate">{preview.fileName}</span>
              <span>({preview.totalRows.toLocaleString()} rows)</span>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <X className="h-4 w-4 mr-1" />
            Start Over
          </Button>
        </div>

        {/* Detected Type Card */}
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center bg-primary/10 ${meta.color}`}
                >
                  {meta.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{meta.label}</span>
                    {preview.detectedType && (
                      <Badge variant="secondary" className="text-xs gap-1">
                        <Wand2 className="h-3 w-3" />
                        {detectedConf !== undefined && detectedConf >= 0.8
                          ? 'Auto-detected'
                          : 'Best guess'}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {preview.detectedType
                      ? `${Math.round((detectedConf ?? 0) * 100)}% confidence`
                      : 'User selected'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground">Not right?</Label>
                <Select
                  value={entityType}
                  onValueChange={(v) => handleEntityTypeChange(v as ImportEntityType)}
                >
                  <SelectTrigger className="h-8 w-[140px] text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ENTITY_META) as ImportEntityType[]).map((et) => (
                      <SelectItem key={et} value={et}>
                        <span className="flex items-center gap-2">
                          {ENTITY_META[et].icon} {ENTITY_META[et].label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Row */}
        <div className="flex gap-4 p-4 bg-muted/50 rounded-lg">
          <div className="text-center">
            <p className="text-2xl font-bold">{preview.totalRows.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Total</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-600">{validRows.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Valid</p>
          </div>
          {invalidRows > 0 && (
            <div className="text-center">
              <p className="text-2xl font-bold text-red-500">{invalidRows.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Invalid</p>
            </div>
          )}
        </div>

        {/* Mapping Source Banner */}
        {mappingSource === 'ai' && (
          <div className="flex items-center gap-2 rounded-md border border-blue-500/50 bg-blue-500/10 p-3 text-sm">
            <Sparkles className="h-4 w-4 text-blue-500 shrink-0" />
            <p className="text-blue-700 dark:text-blue-400">AI-suggested column mappings applied</p>
          </div>
        )}
        {mappingSource === 'preset' && (
          <div className="flex items-center gap-2 rounded-md border border-green-500/50 bg-green-500/10 p-3 text-sm">
            <FileStack className="h-4 w-4 text-green-600 shrink-0" />
            <p className="text-green-700 dark:text-green-400">Platform preset mappings applied</p>
          </div>
        )}

        {/* Missing Required */}
        {missingRequired.length > 0 && (
          <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
            <p className="font-medium text-amber-600">Missing required fields:</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {missingRequired.map((f) => (
                <Badge key={f.key} variant="outline" className="text-amber-600 border-amber-500/50">
                  {f.label}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Column Mapping (collapsible) */}
        <div className="rounded-lg border">
          <button
            onClick={() => setShowMapping(!showMapping)}
            className="flex items-center justify-between w-full p-3 text-sm font-medium hover:bg-muted/30 transition-colors"
          >
            <span className="flex items-center gap-2">
              Column Mapping
              <Badge variant="secondary" className="text-xs">
                {Object.keys(mapping).length} of {preview.headers.length} mapped
              </Badge>
            </span>
            {showMapping ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showMapping && (
            <div className="border-t px-3 pb-3">
              <div className="space-y-2 max-h-[350px] overflow-y-auto pt-2 pr-1">
                {preview.headers.map((header) => {
                  const isMapped = !!mapping[header];
                  const confidence = mappingConfidence?.[header];
                  return (
                    <div
                      key={header}
                      className="flex items-center gap-3 p-2 rounded-md bg-muted/30"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-mono truncate">{header}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <Select
                          value={mapping[header] || '__skip__'}
                          onValueChange={(val) => handleFieldChange(header, val)}
                        >
                          <SelectTrigger className="h-8 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__skip__">
                              <span className="text-muted-foreground">-- Skip --</span>
                            </SelectItem>
                            {availableFields.map((field) => (
                              <SelectItem
                                key={field.key}
                                value={field.key}
                                disabled={
                                  mappedFields.has(field.key) && mapping[header] !== field.key
                                }
                              >
                                {field.label}
                                {field.required && ' *'}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="w-5 shrink-0 flex items-center justify-center gap-1">
                        {isMapped ? (
                          <>
                            {confidence && <ConfidenceDot level={confidence} />}
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          </>
                        ) : (
                          <MinusCircle className="h-4 w-4 text-muted-foreground/40" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Duplicate Strategy */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">When a duplicate is found:</Label>
          <div className="flex gap-2">
            {(['skip', 'update', 'create'] as DuplicateStrategy[]).map((s) => (
              <button
                key={s}
                onClick={() => setDuplicateStrategy(s)}
                className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
                  duplicateStrategy === s
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:bg-accent/50'
                }`}
              >
                {s === 'skip' && 'Skip'}
                {s === 'update' && 'Update existing'}
                {s === 'create' && 'Create new'}
              </button>
            ))}
          </div>
        </div>

        {/* Data Quality (collapsible, lazy-loaded) */}
        <div className="rounded-lg border">
          <button
            onClick={() => {
              setQualityExpanded(!qualityExpanded);
              if (!hasAnalyzed) handleAnalyze();
            }}
            className="flex items-center justify-between w-full p-3 text-sm font-medium hover:bg-muted/30 transition-colors"
          >
            <span className="flex items-center gap-2">
              Data Quality
              {analyze.isPending && <AgentDots size="sm" />}
              {qualitySuggestions && qualitySuggestions.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {qualitySuggestions.length}{' '}
                  {qualitySuggestions.length === 1 ? 'suggestion' : 'suggestions'}
                </Badge>
              )}
              {qualitySuggestions && qualitySuggestions.length === 0 && (
                <Badge variant="secondary" className="text-xs text-green-600">
                  No issues
                </Badge>
              )}
            </span>
            {qualityExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          {qualityExpanded && (
            <div className="border-t px-3 pb-3">
              {analyze.isPending && (
                <div className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
                  <AgentDots size="sm" />
                  Analyzing data quality...
                </div>
              )}
              {qualitySuggestions && qualitySuggestions.length === 0 && (
                <div className="flex items-center gap-2 py-3 text-sm text-green-600">
                  <CheckCircle2 className="h-4 w-4" />
                  Data looks good — no issues detected.
                </div>
              )}
              {qualitySuggestions && qualitySuggestions.length > 0 && (
                <div className="space-y-2 pt-2">
                  {qualitySuggestions.map((s, i) => {
                    const config = severityConfig[s.severity];
                    const Icon = config.icon;
                    return (
                      <div
                        key={i}
                        className={`flex items-start gap-2 p-2 rounded-md text-sm ${config.bg} border ${config.border}`}
                      >
                        <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${config.color}`} />
                        <div className="min-w-0">
                          <p>{s.message}</p>
                          {s.suggestion && (
                            <p className="text-xs text-muted-foreground mt-0.5">{s.suggestion}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Preview Table */}
        <div className="rounded-lg border overflow-hidden">
          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted sticky top-0">
                <tr>
                  <th className="text-left p-2 font-medium w-12">Row</th>
                  <th className="text-left p-2 font-medium w-12"></th>
                  <th className="text-left p-2 font-medium">Data</th>
                  <th className="text-left p-2 font-medium">Issues</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row) => (
                  <tr key={row.row} className="border-t">
                    <td className="p-2 tabular-nums text-muted-foreground">{row.row}</td>
                    <td className="p-2">
                      {row.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500" />
                      )}
                    </td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(row.data)
                          .filter(([, v]) => v)
                          .slice(0, 4)
                          .map(([k, v]) => (
                            <Badge key={k} variant="secondary" className="text-xs font-normal">
                              {k}: {String(v).slice(0, 30)}
                            </Badge>
                          ))}
                        {Object.keys(row.data).filter((k) => row.data[k]).length > 4 && (
                          <Badge variant="outline" className="text-xs">
                            +{Object.keys(row.data).filter((k) => row.data[k]).length - 4}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      {row.errors.length > 0 && (
                        <div className="flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
                          <span className="text-xs text-amber-600 truncate max-w-[200px]">
                            {row.errors.map((e) => e.message).join(', ')}
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Next: Transform Rules */}
        <Button
          onClick={() => setStep('transforms')}
          disabled={validRows === 0}
          className="w-full"
          size="lg"
        >
          Continue to Transform Rules
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    );
  }

  // ─── Transform Rules Step ──────────────────────────────────────────────────
  if (step === 'transforms' && preview && entityType) {
    const mappedFieldNames = [...new Set(Object.values(mapping))];
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileSpreadsheet className="h-4 w-4 text-green-500 shrink-0" />
            <span className="truncate">{preview.fileName}</span>
            <span>({preview.totalRows.toLocaleString()} rows)</span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <X className="h-4 w-4 mr-1" />
            Start Over
          </Button>
        </div>
        <TransformRulesStep
          jobId={preview.jobId}
          mappedFields={mappedFieldNames}
          entityType={entityType}
          transformRules={transformRules}
          onRulesChange={setTransformRules}
          onBack={() => setStep('review')}
          onNext={handleExecute}
        />
      </div>
    );
  }

  return null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center p-3 bg-muted/50 rounded-lg">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function ConfidenceDot({ level }: { level: MappingConfidence }) {
  const colors: Record<MappingConfidence, string> = {
    high: 'bg-green-500',
    medium: 'bg-yellow-500',
    low: 'bg-orange-500',
  };
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${colors[level]}`}
      title={`${level} confidence`}
    />
  );
}

const severityConfig = {
  info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/30' },
  warning: {
    icon: AlertTriangle,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
  },
  error: {
    icon: ShieldAlert,
    color: 'text-red-500',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
  },
};

function isValidFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext === 'csv' || ext === 'xlsx' || ext === 'xls';
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
