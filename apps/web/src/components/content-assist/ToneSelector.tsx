'use client';

import type { ContentAssistTone } from '@dl/api';

const TONE_LABELS: Record<ContentAssistTone, string> = {
  professional: 'Professional',
  warm: 'Warm',
  casual: 'Casual',
  urgent: 'Urgent',
  grateful: 'Grateful',
};

interface ToneSelectorProps {
  tones: ContentAssistTone[];
  value: ContentAssistTone;
  onChange: (tone: ContentAssistTone) => void;
}

export function ToneSelector({ tones, value, onChange }: ToneSelectorProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tones.map((tone) => (
        <button
          key={tone}
          type="button"
          onClick={() => onChange(tone)}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
            value === tone
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >
          {TONE_LABELS[tone]}
        </button>
      ))}
    </div>
  );
}
