'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import DOMPurify from 'dompurify';
import { ArrowLeft, Save, RotateCcw, Code } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants } from '@/lib/motion';
import {
  useAdminEmailTemplate,
  useUpdateEmailTemplate,
  useResetEmailTemplate,
} from '@/hooks/useAdminQuery';

export default function EditEmailTemplatePage() {
  const params = useParams();
  const router = useRouter();
  const key = params.key as string;

  const { data: template, isLoading } = useAdminEmailTemplate(key);
  const updateMutation = useUpdateEmailTemplate();
  const resetMutation = useResetEmailTemplate();

  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [bodyText, setBodyText] = useState('');

  useEffect(() => {
    if (template) {
      setSubject(template.subject);
      setBodyHtml(template.body_html);
      setBodyText(template.body_text);
    }
  }, [template]);

  const handleSave = () => {
    updateMutation.mutate({
      key,
      data: { subject, body_html: bodyHtml, body_text: bodyText },
    });
  };

  const handleReset = () => {
    resetMutation.mutate(key, {
      onSuccess: () => router.push('/admin/email-templates'),
    });
  };

  const isDirty =
    template &&
    (subject !== template.subject ||
      bodyHtml !== template.body_html ||
      bodyText !== template.body_text);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <p className="text-sm">Template not found.</p>
        <Button variant="ghost" size="sm" className="mt-3" asChild>
          <Link href="/admin/email-templates">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to templates
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/email-templates">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{template.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-mono text-muted-foreground">{template.key}</span>
              <Badge
                variant={template.is_default ? 'secondary' : 'default'}
                className="text-[10px]"
              >
                {template.is_default ? 'Default' : 'Customized'}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!template.is_default && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={resetMutation.isPending}
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Reset to Default
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={!isDirty || updateMutation.isPending}>
            <Save className="h-3.5 w-3.5 mr-1" />
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">HTML Body</label>
            <textarea
              value={bodyHtml}
              onChange={(e) => setBodyHtml(e.target.value)}
              rows={14}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-y"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">Plain Text Body</label>
            <textarea
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              rows={6}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-y"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 mb-3">
              <Code className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-medium">Available Variables</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Use double curly braces to insert variables into the template.
            </p>
            <div className="space-y-1.5">
              {(template.variables as string[]).map((v: string) => (
                <div
                  key={v}
                  className="flex items-center justify-between rounded bg-muted/50 px-2.5 py-1.5"
                >
                  <code className="text-xs font-mono text-foreground">{`{{${v}}}`}</code>
                  <button
                    type="button"
                    className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => {
                      navigator.clipboard.writeText(`{{${v}}}`);
                    }}
                  >
                    Copy
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-medium mb-2">Preview</h3>
            <div
              className="rounded bg-white p-3 text-xs text-gray-800 max-h-60 overflow-y-auto border"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(bodyHtml) }}
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
