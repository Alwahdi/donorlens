'use client';

import { useState, useRef, useEffect } from 'react';
import { Input } from '../../input';
import { KEYS } from '../utils/keyboard-utils';

// ---------------------------------------------------------------------------
// Editable cell wrapper component
// ---------------------------------------------------------------------------

interface DataTableInlineCellProps {
  value: unknown;
  isEditing: boolean;
  onStartEdit: () => void;
  onCommit: (value: unknown) => void;
  onCancel: () => void;
  children: React.ReactNode;
}

export function DataTableInlineCell({
  value,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  children,
}: DataTableInlineCellProps) {
  const [editValue, setEditValue] = useState(String(value ?? ''));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      setEditValue(String(value ?? ''));
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing, value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === KEYS.ENTER) {
      e.preventDefault();
      onCommit(editValue);
    }
    if (e.key === KEYS.ESCAPE) {
      e.preventDefault();
      onCancel();
    }
    // Prevent event propagation to table keyboard navigation
    e.stopPropagation();
  };

  if (isEditing) {
    return (
      <Input
        ref={inputRef}
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => onCommit(editValue)}
        className="h-7 text-xs px-1.5 -my-0.5"
      />
    );
  }

  return (
    <div onDoubleClick={onStartEdit} className="cursor-text">
      {children}
    </div>
  );
}
