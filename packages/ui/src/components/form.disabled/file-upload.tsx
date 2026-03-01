'use client';

/**
 * FileUpload Component
 *
 * Drag-and-drop file upload with preview.
 * Supports images, documents, and custom file types.
 *
 * Features:
 * - Drag and drop
 * - Click to browse
 * - File type validation
 * - Size validation
 * - Image preview
 * - Multiple files support
 * - Progress indicator (for async uploads)
 *
 * Usage:
 * ```tsx
 * <FileUpload
 *   value={files}
 *   onChange={(files) => setFiles(files)}
 *   accept="image/*"
 *   maxSize={5 * 1024 * 1024} // 5MB
 *   maxFiles={1}
 * />
 * ```
 */

import { useCallback, useState } from 'react';
import { Upload, X, File, Image as ImageIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

// =============================================================================
// Types
// =============================================================================

export interface FileUploadProps {
  /**
   * Current files
   */
  value?: File[];

  /**
   * Called when files change
   */
  onChange?: (files: File[]) => void;

  /**
   * Accepted file types (e.g., "image/*", ".pdf,.doc")
   */
  accept?: string;

  /**
   * Maximum file size in bytes
   */
  maxSize?: number;

  /**
   * Maximum number of files
   */
  maxFiles?: number;

  /**
   * Disabled state
   */
  disabled?: boolean;

  /**
   * Custom upload handler (for async uploads)
   * Return URL or error
   */
  onUpload?: (file: File) => Promise<string>;

  /**
   * Show preview for images
   */
  showPreview?: boolean;

  /**
   * Custom empty state message
   */
  emptyMessage?: string;

  /**
   * CSS class name
   */
  className?: string;
}

// =============================================================================
// Component
// =============================================================================

export function FileUpload({
  value = [],
  onChange,
  accept,
  maxSize,
  maxFiles = 1,
  disabled = false,
  onUpload: _onUpload,
  showPreview = true,
  emptyMessage = 'Drag and drop files here, or click to browse',
  className,
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const validateFile = (file: File): string | null => {
    // Check file size
    if (maxSize && file.size > maxSize) {
      return `File "${file.name}" is too large. Max size: ${(maxSize / 1024 / 1024).toFixed(1)}MB`;
    }

    // Check file type
    if (accept) {
      const acceptedTypes = accept.split(',').map((t) => t.trim());
      const fileExtension = `.${file.name.split('.').pop()}`;
      const fileType = file.type;

      const isAccepted = acceptedTypes.some((acceptedType) => {
        if (acceptedType.startsWith('.')) {
          return fileExtension.toLowerCase() === acceptedType.toLowerCase();
        }
        if (acceptedType.endsWith('/*')) {
          const category = acceptedType.split('/')[0];
          return fileType.startsWith(category + '/');
        }
        return fileType === acceptedType;
      });

      if (!isAccepted) {
        return `File "${file.name}" is not an accepted file type. Accepted: ${accept}`;
      }
    }

    return null;
  };

  const handleFiles = useCallback(
    (newFiles: FileList | File[]) => {
      const fileArray = Array.from(newFiles);
      const validationErrors: string[] = [];
      const validFiles: File[] = [];

      // Validate each file
      for (const file of fileArray) {
        const error = validateFile(file);
        if (error) {
          validationErrors.push(error);
        } else {
          validFiles.push(file);
        }
      }

      // Check max files
      const totalFiles = value.length + validFiles.length;
      if (totalFiles > maxFiles) {
        validationErrors.push(`Maximum ${maxFiles} file(s) allowed`);
        setErrors(validationErrors);
        return;
      }

      setErrors(validationErrors);

      // Add valid files
      if (validFiles.length > 0 && onChange) {
        const newFileList = maxFiles === 1 ? validFiles : [...value, ...validFiles];
        onChange(newFileList);
      }
    },
    [value, onChange, maxFiles, accept, maxSize]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      if (disabled) return;

      const files = e.dataTransfer.files;
      if (files.length > 0) {
        handleFiles(files);
      }
    },
    [disabled, handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleClick = useCallback(() => {
    if (disabled) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept || '';
    input.multiple = maxFiles > 1;
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      if (target.files) {
        handleFiles(target.files);
      }
    };
    input.click();
  }, [disabled, accept, maxFiles, handleFiles]);

  const handleRemove = useCallback(
    (index: number) => {
      if (onChange) {
        const newFiles = value.filter((_, i) => i !== index);
        onChange(newFiles);
      }
    },
    [value, onChange]
  );

  const isImage = (file: File) => file.type.startsWith('image/');

  return (
    <div className={cn('space-y-4', className)}>
      {/* Drop zone */}
      <div
        className={cn(
          'relative rounded-lg border-2 border-dashed p-8 text-center transition-colors',
          isDragging && 'border-primary bg-primary/5',
          !isDragging && 'border-border hover:border-primary/50',
          disabled && 'cursor-not-allowed opacity-50'
        )}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
        role="button"
        tabIndex={disabled ? -1 : 0}
      >
        <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-sm text-foreground mb-1">{emptyMessage}</p>
        {maxSize && (
          <p className="text-xs text-muted-foreground">
            Max file size: {(maxSize / 1024 / 1024).toFixed(1)}MB
          </p>
        )}
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <div className="space-y-1">
          {errors.map((error, index) => (
            <p key={index} className="text-sm text-destructive">
              {error}
            </p>
          ))}
        </div>
      )}

      {/* File list */}
      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-3 rounded-lg border border-border bg-background p-3"
            >
              {/* Preview/Icon */}
              <div className="flex-shrink-0">
                {showPreview && isImage(file) ? (
                  <div className="h-12 w-12 rounded overflow-hidden bg-muted">
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-muted">
                    {isImage(file) ? (
                      <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    ) : (
                      <File className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                )}
              </div>

              {/* File info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
              </div>

              {/* Remove button */}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(index);
                }}
                disabled={disabled}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
