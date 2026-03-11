'use client';

import { useState, useCallback } from 'react';
import { useDropzone, type Accept } from 'react-dropzone';
import { Upload, X, ImageIcon, Loader2 } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { toast } from 'sonner';
import { useUploadMutations, type UploadPurpose } from '@dl/api';

const DEFAULT_ACCEPT: Accept = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
};

const FAVICON_ACCEPT: Accept = {
  ...DEFAULT_ACCEPT,
  'image/svg+xml': ['.svg'],
  'image/x-icon': ['.ico'],
};

interface ImageUploadProps {
  value?: string | null;
  onChange: (url: string | null) => void;
  purpose?: UploadPurpose;
  entityId?: string;
  maxSize?: number;
  className?: string;
  aspectRatio?: string;
  placeholder?: string;
  compact?: boolean;
}

export function ImageUpload({
  value,
  onChange,
  purpose,
  entityId,
  maxSize = 5 * 1024 * 1024,
  className,
  aspectRatio,
  placeholder = 'Drop image here or click to browse',
  compact = false,
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const { upload } = useUploadMutations();

  const onDrop = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;

      if (file.size > maxSize) {
        toast.error(`File too large. Max ${Math.round(maxSize / 1024 / 1024)} MB.`);
        return;
      }

      setUploading(true);
      try {
        const result = await upload.mutateAsync({ file, purpose, entityId });
        onChange(result.url);
      } catch (err: any) {
        toast.error(err.message || 'Upload failed');
      } finally {
        setUploading(false);
      }
    },
    [upload, purpose, entityId, maxSize, onChange]
  );

  const accept = purpose === 'branding_favicon' ? FAVICON_ACCEPT : DEFAULT_ACCEPT;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    maxFiles: 1,
    disabled: uploading,
  });

  const handleRemove = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange(null);
    },
    [onChange]
  );

  if (value) {
    return (
      <div
        className={cn(
          'group relative rounded-lg border border-border/60 bg-muted/20 overflow-hidden',
          className
        )}
      >
        <div
          className="flex items-center justify-center"
          style={aspectRatio ? { aspectRatio } : { minHeight: compact ? 80 : 120 }}
        >
          <img
            src={value}
            alt="Uploaded image preview"
            className="max-h-full max-w-full object-contain"
            style={
              aspectRatio ? { aspectRatio, objectFit: 'cover', width: '100%', height: '100%' } : {}
            }
          />
        </div>
        <button
          type="button"
          onClick={handleRemove}
          className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-background/80 text-muted-foreground shadow-sm backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity hover:text-foreground hover:bg-background"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={cn(
        'relative cursor-pointer rounded-lg border-2 border-dashed transition-colors',
        isDragActive
          ? 'border-primary bg-primary/5'
          : 'border-border/60 bg-muted/10 hover:border-border hover:bg-muted/20',
        uploading && 'pointer-events-none opacity-60',
        className
      )}
    >
      <input {...getInputProps()} />
      <div
        className="flex flex-col items-center justify-center gap-2 p-4"
        style={aspectRatio ? { aspectRatio } : { minHeight: compact ? 80 : 120 }}
      >
        {uploading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="text-[11px] text-muted-foreground">Uploading...</span>
          </>
        ) : (
          <>
            {isDragActive ? (
              <Upload className="h-5 w-5 text-primary" />
            ) : (
              <ImageIcon className="h-5 w-5 text-muted-foreground/60" />
            )}
            <span className="text-[11px] text-muted-foreground text-center leading-relaxed">
              {isDragActive ? 'Drop to upload' : placeholder}
            </span>
            <span className="text-[10px] text-muted-foreground/50">
              PNG, JPG, WebP · Max {Math.round(maxSize / 1024 / 1024)} MB
            </span>
          </>
        )}
      </div>
    </div>
  );
}
