'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@dl/ui/lib/utils';

interface AnimatedCardProps {
  children: ReactNode;
  className?: string;
  hoverScale?: boolean;
  hoverGlow?: boolean;
  onClick?: () => void;
}

export function AnimatedCard({
  children,
  className,
  hoverScale = true,
  hoverGlow = true,
  onClick,
}: AnimatedCardProps) {
  const isClickable = !!onClick;

  return (
    <motion.div
      whileHover={hoverScale ? { scale: 1.02, y: -4 } : undefined}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={cn(
        'bg-card border border-border rounded-lg p-6 transition-all duration-200',
        hoverGlow && 'hover:shadow-glow hover:border-primary/30',
        isClickable && 'cursor-pointer',
        className
      )}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedCardGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            staggerChildren: 0.1,
          },
        },
      }}
      className={cn('grid gap-6', className)}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedCardItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.5,
            ease: [0.25, 0.1, 0.25, 1],
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
