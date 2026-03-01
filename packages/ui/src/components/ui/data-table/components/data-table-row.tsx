'use client';

import { motion } from 'framer-motion';
import { type Row } from '@tanstack/react-table';
import { cn } from '../../../../lib/utils';
import { DataTableCell } from './data-table-cell';
import type { DataTableDensity, RowWithId } from '../types';

// Entrance animation: fast spring, capped stagger so page doesn't feel slow
const ROW_STAGGER_MS = 25;
const ROW_STAGGER_CAP_MS = 220;

interface DataTableRowProps<TData extends RowWithId> {
  row: Row<TData>;
  index: number;
  density?: DataTableDensity;
  highlightClass?: string;
  isFocused?: boolean;
  onClick?: (row: TData) => void;
  onDoubleClick?: (row: TData) => void;
  onHover?: (row: TData) => void;
  onContextMenu?: (event: React.MouseEvent, row: TData) => void;
}

export function DataTableRow<TData extends RowWithId>({
  row,
  index,
  density = 'compact',
  highlightClass,
  isFocused,
  onClick,
  onDoubleClick,
  onHover,
  onContextMenu,
}: DataTableRowProps<TData>) {
  const delay = Math.min(index * ROW_STAGGER_MS, ROW_STAGGER_CAP_MS) / 1000;

  return (
    <motion.tr
      // Entrance animation — each row slides up from 6px with spring easing
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.18,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={cn(
        'border-b border-border/50 bg-card transition-colors duration-100',
        'hover:bg-muted/50',
        onClick && 'cursor-pointer hover:bg-primary/[0.06]',
        row.getIsSelected() && 'bg-primary/[0.05] hover:bg-primary/[0.08]',
        isFocused && 'ring-2 ring-inset ring-primary/40',
        highlightClass
      )}
      data-state={row.getIsSelected() ? 'selected' : undefined}
      onClick={() => onClick?.(row.original)}
      onDoubleClick={() => onDoubleClick?.(row.original)}
      onMouseEnter={() => onHover?.(row.original)}
      onContextMenu={(e) => onContextMenu?.(e, row.original)}
    >
      {row.getVisibleCells().map((cell) => (
        <DataTableCell key={cell.id} cell={cell} density={density} />
      ))}
    </motion.tr>
  );
}
