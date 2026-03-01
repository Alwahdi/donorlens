'use client';

import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DonixButtonProps {
  isStreaming?: boolean;
  hasActivity?: boolean;
}

export function DonixButton({ isStreaming = false, hasActivity = false }: DonixButtonProps) {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push('/donix')}
      aria-label="Open Donix AI"
      className={cn(
        'fixed bottom-5 right-5 z-50 relative',
        'h-12 w-12 rounded-full',
        'bg-gradient-to-br from-violet-500 to-violet-600',
        'shadow-lg shadow-violet-500/20',
        'flex items-center justify-center',
        'transition-transform duration-150 hover:scale-105 active:scale-95',
        isStreaming && 'animate-orb-think'
      )}
    >
      <Sparkles className="h-5 w-5 text-white" />

      {hasActivity && (
        <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-violet-400" />
      )}
    </button>
  );
}
