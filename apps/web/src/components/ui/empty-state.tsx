'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={cn('flex flex-col items-center justify-center py-16 px-4 text-center', className)}
    >
      {Icon && (
        <div className="mb-4 rounded-full bg-muted/50 p-6 float">
          <Icon className="h-12 w-12 text-muted-foreground/60" />
        </div>
      )}

      <h3 className="text-lg font-semibold mb-2">{title}</h3>

      {description && <p className="text-sm text-muted-foreground max-w-md mb-6">{description}</p>}

      {action && <div>{action}</div>}
    </motion.div>
  );
}
