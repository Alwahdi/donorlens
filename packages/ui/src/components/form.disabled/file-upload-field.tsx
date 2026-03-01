'use client';

import {
  Box,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material';
import {
  CloudUpload as CloudUploadIcon,
  Close as CloseIcon,
  InsertDriveFile as FileIcon,
} from '@mui/icons-material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { useCallback, useRef, useState } from 'react';

export interface FileUploadFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> {
  name: TName;
  control: Control<TFieldValues>;
  label?: string;
  helperText?: string;
  required?: boolean;
  accept?: string;
  multiple?: boolean;
  maxSize?: number; // in bytes
  maxFiles?: number;
  onUpload?: (files: File[]) => Promise<string[] | void>; // Returns URLs or handles upload
  sx?: SxProps<Theme>;
  disabled?: boolean;
}

interface FileWithProgress {
  file: File;
  progress: number;
  error?: string;
  url?: string;
}

/**
 * File upload field with drag-and-drop support
 */
export function FileUploadField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  label,
  helperText,
  required,
  accept,
  multiple = false,
  maxSize = 10 * 1024 * 1024, // 10MB default
  maxFiles = 5,
  onUpload,
  sx,
  disabled,
}: FileUploadFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  const [files, setFiles] = useState<FileWithProgress[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const validateFiles = useCallback(
    (fileList: FileList | File[]): { valid: File[]; errors: string[] } => {
      const valid: File[] = [];
      const errors: string[] = [];
      const fileArray = Array.from(fileList);

      for (const file of fileArray) {
        if (maxSize && file.size > maxSize) {
          errors.push(`${file.name} exceeds maximum size of ${formatFileSize(maxSize)}`);
          continue;
        }
        if (accept) {
          const acceptedTypes = accept.split(',').map((t) => t.trim().toLowerCase());
          const fileType = file.type.toLowerCase();
          const fileExt = `.${file.name.split('.').pop()?.toLowerCase()}`;
          const isAccepted = acceptedTypes.some(
            (t) =>
              t === fileType ||
              t === fileExt ||
              (t.endsWith('/*') && fileType.startsWith(t.slice(0, -1)))
          );
          if (!isAccepted) {
            errors.push(`${file.name} is not an accepted file type`);
            continue;
          }
        }
        valid.push(file);
      }

      if (!multiple && valid.length > 1) {
        return { valid: [valid[0]], errors };
      }

      if (maxFiles && valid.length > maxFiles) {
        return {
          valid: valid.slice(0, maxFiles),
          errors: [...errors, `Maximum ${maxFiles} files allowed`],
        };
      }

      return { valid, errors };
    },
    [accept, maxFiles, maxSize, multiple]
  );

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const { valid, errors } = validateFiles(fileList);

      if (errors.length > 0) {
        console.warn('File validation errors:', errors);
      }

      if (valid.length === 0) return;

      const newFiles: FileWithProgress[] = valid.map((file) => ({
        file,
        progress: 0,
      }));

      setFiles((prev) => (multiple ? [...prev, ...newFiles] : newFiles));

      if (onUpload) {
        setUploading(true);
        try {
          const urls = await onUpload(valid);
          if (urls) {
            const updatedFiles = newFiles.map((f, i) => ({
              ...f,
              progress: 100,
              url: urls[i],
            }));
            setFiles((prev) =>
              multiple
                ? prev.map((pf) => updatedFiles.find((uf) => uf.file === pf.file) || pf)
                : updatedFiles
            );
            field.onChange(multiple ? urls : urls[0]);
          }
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'Upload failed';
          setFiles((prev) =>
            prev.map((f) => ({
              ...f,
              error: errorMsg,
            }))
          );
        } finally {
          setUploading(false);
        }
      } else {
        // No upload handler - just store files locally
        setFiles((prev) => prev.map((f) => ({ ...f, progress: 100 })));
        field.onChange(multiple ? valid : valid[0]);
      }
    },
    [validateFiles, multiple, onUpload, field]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled || uploading) return;
      handleFiles(e.dataTransfer.files);
    },
    [disabled, uploading, handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        handleFiles(e.target.files);
      }
    },
    [handleFiles]
  );

  const handleRemove = useCallback(
    (index: number) => {
      setFiles((prev) => {
        const updated = prev.filter((_, i) => i !== index);
        if (onUpload) {
          const urls = updated.filter((f) => f.url).map((f) => f.url!);
          field.onChange(multiple ? (urls.length ? urls : null) : null);
        } else {
          const remainingFiles = updated.map((f) => f.file);
          field.onChange(multiple ? (remainingFiles.length ? remainingFiles : null) : null);
        }
        return updated;
      });
    },
    [field, multiple, onUpload]
  );

  return (
    <FormControl fullWidth error={error} required={required} sx={sx}>
      {label && (
        <FormLabel sx={{ mb: 1, fontSize: '0.875rem', fontWeight: 500 }}>
          {label}
          {required && (
            <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>
              *
            </Box>
          )}
        </FormLabel>
      )}

      <Paper
        variant="outlined"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        sx={{
          p: 3,
          textAlign: 'center',
          cursor: disabled || uploading ? 'not-allowed' : 'pointer',
          bgcolor: isDragging ? 'action.hover' : 'background.default',
          borderStyle: 'dashed',
          borderColor: isDragging ? 'primary.main' : error ? 'error.main' : 'divider',
          opacity: disabled ? 0.5 : 1,
          transition: 'all 0.2s',
          '&:hover': {
            borderColor: disabled || uploading ? undefined : 'primary.main',
            bgcolor: disabled || uploading ? undefined : 'action.hover',
          },
        }}
        onClick={() => !disabled && !uploading && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleInputChange}
          disabled={disabled || uploading}
          style={{ display: 'none' }}
        />
        <CloudUploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
        <Typography variant="body1" gutterBottom>
          Drag and drop files here, or click to browse
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {accept ? `Accepted: ${accept}` : 'All file types accepted'}
          {maxSize && ` (max ${formatFileSize(maxSize)})`}
        </Typography>
      </Paper>

      {files.length > 0 && (
        <Stack spacing={1} sx={{ mt: 2 }}>
          {files.map((file, index) => (
            <Paper key={index} variant="outlined" sx={{ p: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <FileIcon color="action" />
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap>
                    {file.file.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatFileSize(file.file.size)}
                  </Typography>
                </Box>
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(index);
                  }}
                  disabled={uploading}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
              {file.progress < 100 && !file.error && (
                <LinearProgress variant="determinate" value={file.progress} sx={{ mt: 1 }} />
              )}
              {file.error && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                  {file.error}
                </Typography>
              )}
            </Paper>
          ))}
        </Stack>
      )}

      {(errorMessage || helperText) && (
        <FormHelperText>{errorMessage || helperText}</FormHelperText>
      )}
    </FormControl>
  );
}
