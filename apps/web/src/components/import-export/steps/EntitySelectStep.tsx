'use client';

import { Users, DollarSign, Megaphone, CalendarDays } from 'lucide-react';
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
}

export function EntitySelectStep({ value, onChange }: Props) {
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
    </div>
  );
}
