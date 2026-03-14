'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Input } from '@dl/ui/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { cn } from '@dl/ui/lib/utils';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw } from 'lucide-react';
import { addressApi, type AddressInput, type AddressValidationResult } from '@/api/address';
import { US_STATES } from '@/lib/us-states';

export type { AddressInput };

interface AddressFormProps {
  value: AddressInput;
  onChange: (address: AddressInput) => void;
  errors?: Record<string, string>;
  /** If true, renders compact labels suitable for side-by-side use */
  compact?: boolean;
  /** If true, country field is hidden (US only) */
  usOnly?: boolean;
}

type ValidationState = 'idle' | 'loading' | 'valid' | 'warning' | 'error';

export function AddressForm({
  value,
  onChange,
  errors = {},
  compact = false,
  usOnly = false,
}: AddressFormProps) {
  const [validationState, setValidationState] = useState<ValidationState>('idle');
  const [validationResult, setValidationResult] = useState<AddressValidationResult | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const labelClass = compact ? 'text-[12px] font-medium' : 'text-sm font-medium';
  const inputClass = compact ? 'h-8 text-[13px]' : 'h-10';

  const runValidation = useCallback(async (addr: AddressInput) => {
    if (!addr.street1 || addr.street1.length < 3) return;
    if (!addr.city || addr.city.length < 2) return;
    if (!addr.state || addr.state.length !== 2) return;
    const country = addr.country ?? 'US';
    if (country === 'US' && !/^\d{5}(-\d{4})?$/.test(addr.zip ?? '')) return;

    setValidationState('loading');
    try {
      const res = await addressApi.validate(addr);
      const result = res.data;
      setValidationResult(result);
      if (!result.valid) {
        setValidationState('error');
      } else if (result.warnings.length > 0) {
        setValidationState('warning');
      } else {
        setValidationState('valid');
      }
    } catch {
      setValidationState('idle');
      setValidationResult(null);
    }
  }, []);

  // Debounce validation on field changes
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runValidation(value);
    }, 600);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, runValidation]);

  // When zip reaches 5 digits, trigger immediately
  const handleZipChange = (zip: string) => {
    const next = { ...value, zip };
    onChange(next);
    if (/^\d{5}$/.test(zip) || /^\d{5}-\d{4}$/.test(zip)) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      runValidation(next);
    }
  };

  const acceptSuggestion = (suggestion: { city: string; stateAbbr: string }) => {
    onChange({ ...value, city: suggestion.city, state: suggestion.stateAbbr });
    setValidationState('idle');
    setValidationResult(null);
  };

  const acceptNormalized = () => {
    if (validationResult?.normalized) {
      onChange(validationResult.normalized);
      setValidationState('valid');
      setValidationResult({ ...validationResult, warnings: [], suggestions: undefined });
    }
  };

  return (
    <div className="space-y-3">
      {/* Street 1 */}
      <div className="space-y-1.5">
        <label className={cn(labelClass, 'block text-foreground')}>
          Street address <span className="text-destructive">*</span>
        </label>
        <Input
          placeholder="123 Main St"
          className={cn(inputClass, errors.street1 && 'border-destructive')}
          autoComplete="street-address"
          aria-invalid={!!errors.street1}
          aria-describedby={errors.street1 ? 'error-street1' : undefined}
          value={value.street1}
          onChange={(e) => onChange({ ...value, street1: e.target.value })}
        />
        {errors.street1 && (
          <p id="error-street1" role="alert" className="text-[11px] text-destructive">
            {errors.street1}
          </p>
        )}
      </div>

      {/* Street 2 */}
      <div className="space-y-1.5">
        <label className={cn(labelClass, 'block text-foreground')}>Suite / Unit</label>
        <Input
          placeholder="Suite 100"
          className={inputClass}
          value={value.street2 ?? ''}
          onChange={(e) => onChange({ ...value, street2: e.target.value || undefined })}
        />
      </div>

      {/* City + State */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className={cn(labelClass, 'block text-foreground')}>
            City <span className="text-destructive">*</span>
          </label>
          <Input
            placeholder="San Francisco"
            className={cn(inputClass, errors.city && 'border-destructive')}
            autoComplete="address-level2"
            aria-invalid={!!errors.city}
            aria-describedby={errors.city ? 'error-city' : undefined}
            value={value.city}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
          />
          {errors.city && (
            <p id="error-city" role="alert" className="text-[11px] text-destructive">
              {errors.city}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className={cn(labelClass, 'block text-foreground')}>
            State <span className="text-destructive">*</span>
          </label>
          <Select value={value.state} onValueChange={(v) => onChange({ ...value, state: v })}>
            <SelectTrigger
              className={cn(inputClass, errors.state && 'border-destructive')}
              aria-invalid={!!errors.state}
              aria-describedby={errors.state ? 'error-state' : undefined}
            >
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {US_STATES.map((s) => (
                <SelectItem key={s.abbr} value={s.abbr} className="text-[13px]">
                  {s.abbr} — {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.state && (
            <p id="error-state" role="alert" className="text-[11px] text-destructive">
              {errors.state}
            </p>
          )}
        </div>
      </div>

      {/* ZIP + Country */}
      <div className={cn('grid gap-3', usOnly ? 'grid-cols-1' : 'grid-cols-2')}>
        <div className="space-y-1.5">
          <label className={cn(labelClass, 'block text-foreground')}>
            ZIP code <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            <Input
              placeholder="94103"
              className={cn(inputClass, 'pr-8 tabular-nums', errors.zip && 'border-destructive')}
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={10}
              aria-invalid={!!errors.zip}
              aria-describedby={errors.zip ? 'error-zip' : undefined}
              value={value.zip}
              onChange={(e) => handleZipChange(e.target.value)}
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
              {validationState === 'loading' && (
                <RefreshCw className="h-3.5 w-3.5 text-muted-foreground animate-spin" />
              )}
              {validationState === 'valid' && (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              )}
              {validationState === 'warning' && (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              )}
              {validationState === 'error' && <XCircle className="h-3.5 w-3.5 text-destructive" />}
            </div>
          </div>
          {errors.zip && (
            <p id="error-zip" role="alert" className="text-[11px] text-destructive">
              {errors.zip}
            </p>
          )}
        </div>

        {!usOnly && (
          <div className="space-y-1.5">
            <label className={cn(labelClass, 'block text-foreground')}>Country</label>
            <Input
              placeholder="US"
              className={inputClass}
              autoComplete="country"
              value={value.country ?? 'US'}
              onChange={(e) => onChange({ ...value, country: e.target.value })}
            />
          </div>
        )}
      </div>

      {/* Validation feedback */}
      {validationState === 'error' && validationResult && validationResult.errors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 space-y-1"
        >
          {validationResult.errors.map((e, i) => (
            <p key={i} className="text-[12px] text-destructive flex items-start gap-1.5">
              <XCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              {e}
            </p>
          ))}
        </div>
      )}

      {validationState === 'warning' &&
        validationResult &&
        validationResult.warnings.length > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 px-3 py-2.5 space-y-2"
          >
            {validationResult.warnings.map((w, i) => (
              <p
                key={i}
                className="text-[12px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5"
              >
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                {w}
              </p>
            ))}

            {validationResult.suggestions && validationResult.suggestions.length > 0 && (
              <div className="pt-1">
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mb-1.5">
                  Suggested correction:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {validationResult.suggestions.slice(0, 3).map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => acceptSuggestion(s)}
                      className="text-[12px] px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-200 dark:hover:bg-amber-800/60 transition-colors"
                    >
                      {s.city}, {s.stateAbbr}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {validationResult.normalized && (
              <button
                type="button"
                onClick={acceptNormalized}
                className="text-[12px] text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:no-underline"
              >
                Accept normalized address
              </button>
            )}
          </div>
        )}

      {validationState === 'valid' && (
        <div
          role="status"
          className="flex items-center gap-1.5 text-[12px] text-emerald-600 dark:text-emerald-400"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Address verified
        </div>
      )}
    </div>
  );
}
