'use client';

import * as React from 'react';
import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@dl/ui/lib/utils';

interface FloatingActionButtonProps {
  children: ReactNode;
  onClick?: () => void;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function FloatingActionButton({
  children,
  onClick,
  position = 'bottom-right',
  className,
  size = 'md',
}: FloatingActionButtonProps) {
  const positions = {
    'bottom-right': 'bottom-6 right-6',
    'bottom-left': 'bottom-6 left-6',
    'top-right': 'top-6 right-6',
    'top-left': 'top-6 left-6',
  };

  const sizes = {
    sm: 'w-12 h-12',
    md: 'w-14 h-14',
    lg: 'w-16 h-16',
  };

  return (
    <motion.button
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 20,
      }}
      onClick={onClick}
      className={cn(
        'fixed z-50 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:shadow-xl transition-shadow',
        positions[position],
        sizes[size],
        className
      )}
    >
      {children}
    </motion.button>
  );
}

export function FloatingActionMenu({
  trigger,
  items,
  position = 'bottom-right',
}: {
  trigger: ReactNode;
  items: Array<{ icon: ReactNode; label: string; onClick: () => void }>;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
}) {
  const [isOpen, setIsOpen] = React.useState(false);

  const positions = {
    'bottom-right': 'bottom-6 right-6',
    'bottom-left': 'bottom-6 left-6',
    'top-right': 'top-6 right-6',
    'top-left': 'top-6 left-6',
  };

  return (
    <div className={cn('fixed z-50', positions[position])}>
      {/* Menu Items */}
      <motion.div
        className="absolute bottom-16 right-0 flex flex-col-reverse gap-3"
        initial={false}
        animate={isOpen ? 'open' : 'closed'}
      >
        {items.map((item, index) => (
          <motion.div
            key={index}
            variants={{
              open: {
                opacity: 1,
                y: 0,
                transition: {
                  delay: index * 0.05,
                },
              },
              closed: {
                opacity: 0,
                y: 20,
              },
            }}
            className="flex items-center gap-3"
          >
            <span className="bg-card border border-border px-3 py-1.5 rounded-lg text-sm font-medium shadow-sm whitespace-nowrap">
              {item.label}
            </span>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={item.onClick}
              className="w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center"
            >
              {item.icon}
            </motion.button>
          </motion.div>
        ))}
      </motion.div>

      {/* Main Button */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center relative"
      >
        <motion.div animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.2 }}>
          {trigger}
        </motion.div>
      </motion.button>
    </div>
  );
}
