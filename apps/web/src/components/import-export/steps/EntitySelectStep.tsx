'use client';

import { useState } from 'react';
import { Users, DollarSign, Megaphone, CalendarDays, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useImportPresetsQuery } from '@dl/api';
import type { ImportEntityType } from '@dl/api';

const ENTITY_OPTIONS: { type: ImportEntityType; label: string; description: string; icon: React.ReactNode }[] = [
  { type: 'contacts', label: 'Contacts', description: 'Donors, supporters, and other contacts', icon: <Users className="h-6 w-6" /> },
  { type: 'donations', label: 'Donations', description: 'Gift and donation records', icon: <DollarSign className="h-6 w-6" /> },
  { type: 'campaigns', label: 'Campaigns', description: 'Fundraising campaigns', icon: <Megaphone className="h-6 w-6" /> },
  { type: 'events', label: 'Events', description: 'Events and gatherings', icon: <CalendarDays className="h-6 w-6" /> },
];

interface Props {
  value: ImportEntityType | null;
  onChange: (type: ImportEntityType) => void;
  presetId?: string;
  onPresetChange: (presetId: string | undefined) => void;
}

export function EntitySelectStep({ value, onChange, presetId, onPresetChange }: Props) {
  const [showPresets, setShowPresets] = useState(!!presetId);
  const { data: presets } = useImportPresetsQuery();

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">What would you like to import?</h3>
        <p className="text-sm text-muted-foreground mt-1">Select the type of data you are importing</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {ENTITY_OPTIONS.map((opt) => (
          <button
            key={opt.type}
            onClick={() => onChange(opt.type)}
            className={`flex items-start gap-4 rounded-lg border p-4 text-left transition-colors hover:bg-accent/50 ${
              value === opt.type ? 'border-primary bg-accent/30 ring-1 ring-primary' : 'border-border'
            }`}
          >
            <div className={`mt-0.5 ${value === opt.type ? 'text-primary' : 'text-muted-foreground'}`}>
              {opt.icon}
            </div>
            <div>
              <p className="font-medium">{opt.label}</p>
              <p className="text-sm text-muted-foreground">{opt.description}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Platform Presets */}
      <div className="pt-2">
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
                onClick={() => onPresetChange(undefined)}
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
                  onClick={() => onPresetChange(preset.id === presetId ? undefined : preset.id)}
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
