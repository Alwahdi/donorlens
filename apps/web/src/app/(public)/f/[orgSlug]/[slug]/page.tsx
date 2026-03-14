'use client';

import { useParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { publicFormApi } from '@dl/api';
import type { Form, FormField } from '@dl/api';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Loader2, CheckCircle2, Heart } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

function RenderField({
  field,
  value,
  onChange,
  error,
}: {
  field: FormField;
  value: string;
  onChange: (val: string) => void;
  error?: string;
}) {
  const id = `field-${field.id}`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {field.label}
        {field.required && <span className="text-red-500 ml-0.5">*</span>}
      </Label>

      {field.type === 'textarea' ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none min-h-[80px] focus:outline-none focus:ring-2 focus:ring-ring"
        />
      ) : field.type === 'select' ? (
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm h-10 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">{field.placeholder || 'Select...'}</option>
          {(field.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : field.type === 'checkbox' ? (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            id={id}
            type="checkbox"
            checked={value === 'true'}
            onChange={(e) => onChange(String(e.target.checked))}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            className="h-4 w-4 rounded border-input"
          />
          <label htmlFor={id} className="text-sm text-muted-foreground">
            {field.placeholder}
          </label>
        </div>
      ) : (
        <Input
          id={id}
          type={
            field.type === 'email'
              ? 'email'
              : field.type === 'phone'
                ? 'tel'
                : field.type === 'number'
                  ? 'number'
                  : field.type === 'date'
                    ? 'date'
                    : 'text'
          }
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10"
        />
      )}

      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

export default function PublicFormPage() {
  const { orgSlug, slug } = useParams<{ orgSlug: string; slug: string }>();
  const [form, setForm] = useState<Form | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [donorEmail, setDonorEmail] = useState('');
  const [donorName, setDonorName] = useState('');

  useEffect(() => {
    if (!slug) return;
    (async () => {
      try {
        const data = await publicFormApi.getBySlug(orgSlug, slug);
        setForm(data);
        publicFormApi.trackView(orgSlug, slug).catch(() => {});
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [orgSlug, slug]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    for (const field of form?.fields ?? []) {
      if (field.required && !values[field.id]?.trim()) {
        newErrors[field.id] = 'This field is required';
      }
      if (
        field.type === 'email' &&
        values[field.id] &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values[field.id]!)
      ) {
        newErrors[field.id] = 'Enter a valid email address';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !validate()) return;

    setSubmitting(true);
    try {
      const fieldData: Record<string, string> = {};
      if (donorName) fieldData['Name'] = donorName;
      if (donorEmail) fieldData['Email'] = donorEmail;
      for (const field of form.fields) {
        if (values[field.id]) fieldData[field.label] = values[field.id]!;
      }
      await publicFormApi.submit(orgSlug, slug, {
        fields: fieldData,
        donorEmail: donorEmail || undefined,
        donorName: donorName || undefined,
      });
      setSubmitted(true);
    } catch (err: any) {
      if (err?.status === 422 && err?.details) {
        const fieldErrors: Record<string, string> = {};
        for (const fe of err.details.fieldErrors ?? []) {
          fieldErrors[fe.field] = fe.message;
        }
        setErrors(
          Object.keys(fieldErrors).length > 0
            ? fieldErrors
            : { _form: 'Please check your input and try again.' }
        );
      } else if (err?.message?.toLowerCase().includes('network') || err?.name === 'TypeError') {
        setErrors({ _form: 'Network error. Please check your connection and try again.' });
      } else {
        setErrors({ _form: err?.message || 'Something went wrong. Please try again.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (notFound || !form) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background gap-3">
        <p className="text-lg font-semibold text-foreground">Form not found</p>
        <p className="text-sm text-muted-foreground">
          This form may have been removed or is no longer active.
        </p>
      </div>
    );
  }

  const primaryColor = form.branding?.primaryColor || '#6366f1';

  if (submitted) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="max-w-md w-full mx-auto px-6 text-center space-y-4">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
            style={{ backgroundColor: `${primaryColor}15` }}
          >
            <CheckCircle2 className="h-7 w-7" style={{ color: primaryColor }} />
          </div>
          <h1 className="text-xl font-semibold text-foreground">Thank you!</h1>
          <p className="text-sm text-muted-foreground">
            {form.settings?.thankYouMessage ||
              'Your submission has been received. We appreciate your response!'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      {form.branding?.headerImageUrl && (
        <div className="w-full h-48 relative overflow-hidden">
          <img src={form.branding.headerImageUrl} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
        </div>
      )}

      <div className="max-w-lg mx-auto px-6 py-10">
        {/* Logo */}
        {form.branding?.logoUrl && (
          <div className="mb-6 flex justify-center">
            <img
              src={form.branding.logoUrl}
              alt={`${form.name} logo`}
              className="h-10 w-auto object-contain"
            />
          </div>
        )}

        {/* Title */}
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-foreground">{form.name}</h1>
          {form.description && (
            <p className="mt-2 text-sm text-muted-foreground">{form.description}</p>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Contact info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="donor-name" className="text-sm font-medium">
                Name
              </Label>
              <Input
                id="donor-name"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Your name"
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="donor-email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                id="donor-email"
                type="email"
                value={donorEmail}
                onChange={(e) => setDonorEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10"
              />
            </div>
          </div>

          {form.fields.length > 0 && <hr className="border-border/50" />}

          {/* Dynamic fields */}
          {form.fields.map((field) => (
            <RenderField
              key={field.id}
              field={field}
              value={values[field.id] ?? ''}
              onChange={(val) => {
                setValues((prev) => ({ ...prev, [field.id]: val }));
                if (errors[field.id])
                  setErrors((prev) => {
                    const n = { ...prev };
                    delete n[field.id];
                    return n;
                  });
              }}
              error={errors[field.id]}
            />
          ))}

          {errors._form && (
            <p role="alert" className="text-sm text-red-500 text-center">
              {errors._form}
            </p>
          )}

          <Button
            type="submit"
            className="w-full h-11 text-sm font-semibold"
            style={{ backgroundColor: primaryColor }}
            disabled={submitting}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {form.branding?.buttonText || 'Submit'}
          </Button>
        </form>

        {/* Footer */}
        <div className="mt-10 text-center">
          <p className="text-xs text-muted-foreground/50 flex items-center justify-center gap-1">
            Powered by <Heart className="h-2.5 w-2.5 fill-current" /> DonorLens
          </p>
        </div>
      </div>
    </div>
  );
}
