'use client';

import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Card, CardContent } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useImportExportMutations } from '@dl/api';
import type { ImportEntityType, DuplicateStrategy, ImportPreview, ImportResult, PreviewRow, MappingConfidence, DataQualitySuggestion } from '@dl/api';
import { EntitySelectStep } from './steps/EntitySelectStep';
import { FileUploadStep } from './steps/FileUploadStep';
import { ColumnMappingStep } from './steps/ColumnMappingStep';
import { PreviewStep } from './steps/PreviewStep';
import { ResultStep } from './steps/ResultStep';

type Step = 'entity' | 'upload' | 'mapping' | 'preview' | 'result';
const STEP_ORDER: Step[] = ['entity', 'upload', 'mapping', 'preview', 'result'];
const STEP_LABELS: Record<Step, string> = {
  entity: 'Select Type',
  upload: 'Upload File',
  mapping: 'Map Columns',
  preview: 'Preview',
  result: 'Results',
};

export function ImportWizard() {
  const [step, setStep] = useState<Step>('entity');
  const [entityType, setEntityType] = useState<ImportEntityType | null>(null);
  const [presetId, setPresetId] = useState<string | undefined>(undefined);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [mappingConfidence, setMappingConfidence] = useState<Record<string, MappingConfidence> | undefined>(undefined);
  const [mappingSource, setMappingSource] = useState<'ai' | 'preset' | 'alias' | undefined>(undefined);
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('skip');
  const [mappingResult, setMappingResult] = useState<{
    validRows: number;
    invalidRows: number;
    preview: PreviewRow[];
  } | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const { upload, applyMapping, execute, analyze } = useImportExportMutations();

  const stepIndex = STEP_ORDER.indexOf(step);

  const handleFileSelect = useCallback(
    async (file: File) => {
      if (!entityType) return;
      setSelectedFile(file);

      try {
        const result = await upload.mutateAsync({ file, entityType, presetId });
        setPreview(result);
        setMapping(result.suggestedMapping);
        setMappingConfidence(result.mappingConfidence);
        setMappingSource(result.mappingSource);
        setStep('mapping');
        toast.success(`Parsed ${result.totalRows} rows`);
      } catch (err: any) {
        toast.error(err.message || 'Failed to upload file');
      }
    },
    [entityType, presetId, upload]
  );

  const handleApplyMapping = useCallback(async () => {
    if (!preview) return;

    try {
      const result = await applyMapping.mutateAsync({
        jobId: preview.jobId,
        input: { columnMapping: mapping, duplicateStrategy },
      });
      setMappingResult(result);
      setStep('preview');
    } catch (err: any) {
      toast.error(err.message || 'Failed to apply mapping');
    }
  }, [preview, mapping, duplicateStrategy, applyMapping]);

  const handleExecute = useCallback(async () => {
    if (!preview) return;

    try {
      const result = await execute.mutateAsync(preview.jobId);
      setImportResult(result);
      setStep('result');

      if (result.status === 'completed') {
        toast.success(`Imported ${result.importedRows} records`);
      } else {
        toast.error('Import completed with errors');
      }
    } catch (err: any) {
      toast.error(err.message || 'Import failed');
    }
  }, [preview, execute]);

  const handleReset = () => {
    setStep('entity');
    setEntityType(null);
    setPresetId(undefined);
    setSelectedFile(null);
    setPreview(null);
    setMapping({});
    setMappingConfidence(undefined);
    setMappingSource(undefined);
    setDuplicateStrategy('skip');
    setMappingResult(null);
    setImportResult(null);
  };

  const canGoNext = (): boolean => {
    if (step === 'entity') return !!entityType;
    if (step === 'mapping') return Object.keys(mapping).length > 0;
    return false;
  };

  const handleNext = () => {
    if (step === 'entity' && entityType) setStep('upload');
    else if (step === 'mapping') handleApplyMapping();
  };

  const handleBack = () => {
    const prev = STEP_ORDER[stepIndex - 1];
    if (prev && prev !== 'result') setStep(prev);
  };

  return (
    <div className="space-y-6">
      {/* Step indicators */}
      <div className="flex items-center gap-1">
        {STEP_ORDER.filter((s) => s !== 'result').map((s, i) => {
          const isActive = s === step;
          const isDone = STEP_ORDER.indexOf(s) < stepIndex;
          return (
            <div key={s} className="flex items-center gap-1">
              {i > 0 && <div className={`w-8 h-px ${isDone ? 'bg-primary' : 'bg-border'}`} />}
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : isDone
                      ? 'bg-primary/20 text-primary'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                <span>{i + 1}</span>
                <span className="hidden sm:inline">{STEP_LABELS[s]}</span>
              </div>
            </div>
          );
        })}
      </div>

      <Card>
        <CardContent className="pt-6">
          {step === 'entity' && (
            <EntitySelectStep
              value={entityType}
              onChange={setEntityType}
              presetId={presetId}
              onPresetChange={setPresetId}
            />
          )}
          {step === 'upload' && (
            <FileUploadStep
              onFileSelect={handleFileSelect}
              isUploading={upload.isPending}
              selectedFile={selectedFile}
            />
          )}
          {step === 'mapping' && preview && (
            <ColumnMappingStep
              headers={preview.headers}
              mapping={mapping}
              onMappingChange={setMapping}
              availableFields={preview.availableFields}
              duplicateStrategy={duplicateStrategy}
              onDuplicateStrategyChange={setDuplicateStrategy}
              mappingConfidence={mappingConfidence}
              mappingSource={mappingSource}
            />
          )}
          {step === 'preview' && preview && (
            <PreviewStep
              preview={mappingResult?.preview ?? preview.preview}
              totalRows={preview.totalRows}
              validRows={mappingResult?.validRows ?? preview.validRows}
              invalidRows={mappingResult?.invalidRows ?? preview.invalidRows}
              isExecuting={execute.isPending}
              onExecute={handleExecute}
              jobId={preview.jobId}
              analyzeMutation={analyze}
            />
          )}
          {step === 'result' && importResult && entityType && (
            <ResultStep
              result={importResult}
              entityType={entityType}
              onReset={handleReset}
            />
          )}

          {/* Navigation */}
          {step !== 'result' && step !== 'preview' && (
            <div className="flex justify-between mt-6 pt-4 border-t">
              <Button
                variant="ghost"
                onClick={handleBack}
                disabled={stepIndex === 0}
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
              {step !== 'upload' && (
                <Button
                  onClick={handleNext}
                  disabled={!canGoNext() || applyMapping.isPending}
                >
                  {applyMapping.isPending ? 'Validating...' : 'Next'}
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
