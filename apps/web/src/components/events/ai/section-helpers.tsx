'use client';

import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

export function N({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('font-semibold text-foreground tabular-nums', className)}>
      {children}
    </span>
  );
}

export function SectionHeader({
  icon: Icon,
  label,
  badge,
}: {
  icon: React.ElementType;
  label: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5 pb-3 border-b border-border/50">
      <Icon className="h-4 w-4 text-muted-foreground/70" />
      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {label}
      </span>
      {badge && <>{badge}</>}
    </div>
  );
}

export function Divider() {
  return <hr className="border-border/30 print:border-border/50" />;
}

export function AnalyzingState({ name }: { name: string }) {
  return (
    <div className="mx-auto max-w-3xl flex flex-col items-center justify-center py-32 gap-4">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
      >
        <Sparkles className="h-8 w-8 text-primary" />
      </motion.div>
      <p className="text-[14px] font-medium text-foreground">Analyzing {name}...</p>
      <p className="text-[12px] text-muted-foreground">Running intelligence engine</p>
    </div>
  );
}

export const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.2 } },
};

export const fadeUp = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] } },
};
