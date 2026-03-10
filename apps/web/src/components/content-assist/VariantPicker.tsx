'use client';

interface VariantPickerProps {
  variants: string[];
  activeIndex: number;
  onChange: (index: number) => void;
}

export function VariantPicker({ variants, activeIndex, onChange }: VariantPickerProps) {
  if (variants.length <= 1) return null;

  return (
    <div className="flex gap-1">
      {variants.map((_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i)}
          className={`rounded px-2 py-0.5 text-xs font-medium transition-colors ${
            activeIndex === i
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >
          {String.fromCharCode(65 + i)}
        </button>
      ))}
    </div>
  );
}
