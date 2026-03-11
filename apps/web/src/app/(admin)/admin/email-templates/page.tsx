'use client';

export const dynamic = 'force-dynamic';

import { motion } from 'framer-motion';
import { Mail, Pencil, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminEmailTemplates, useResetEmailTemplate } from '@/hooks/useAdminQuery';

export default function EmailTemplatesPage() {
  const { data: templates, isLoading } = useAdminEmailTemplates();
  const resetMutation = useResetEmailTemplate();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Email Templates</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage email templates used across the platform.
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <AgentDots />
        </div>
      ) : !templates || templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Mail className="h-10 w-10 mb-3 opacity-40" />
          <p className="text-sm">No email templates found.</p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="rounded-lg border border-border overflow-hidden"
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Name</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Key</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Subject</th>
                <th className="text-center font-medium text-muted-foreground px-4 py-3">Status</th>
                <th className="text-left font-medium text-muted-foreground px-4 py-3">Updated</th>
                <th className="text-right font-medium text-muted-foreground px-4 py-3 w-36" />
              </tr>
            </thead>
            <tbody>
              {templates.map((template: any) => (
                <motion.tr
                  key={template.key}
                  variants={itemVariants}
                  className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                >
                  <td className="px-4 py-3 font-medium">{template.name}</td>
                  <td className="px-4 py-3 text-muted-foreground font-mono text-xs">
                    {template.key}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground truncate max-w-[200px]">
                    {template.subject}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      variant={template.is_default ? 'secondary' : 'default'}
                      className="text-[10px]"
                    >
                      {template.is_default ? 'Default' : 'Customized'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {formatRelativeDate(template.updated_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="sm" className="h-7" asChild>
                        <Link href={`/admin/email-templates/${template.key}`}>
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          Edit
                        </Link>
                      </Button>
                      {!template.is_default && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-muted-foreground"
                          disabled={resetMutation.isPending}
                          onClick={() => resetMutation.mutate(template.key)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      )}
    </div>
  );
}
