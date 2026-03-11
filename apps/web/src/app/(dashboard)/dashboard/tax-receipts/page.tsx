'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Button,
  Input,
  Textarea,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@dl/ui/components/ui';
import {
  Receipt,
  Settings,
  FileText,
  Calendar,
  Send,
  Download,
  Play,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { ContentAssistButton } from '@/components/content-assist';
import { toast } from 'sonner';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import {
  useReceiptSettingsQuery,
  useReceiptLogQuery,
  useYearEndPreviewQuery,
  useBatchStatusQuery,
  useTaxReceiptMutations,
  taxReceiptApi,
} from '@dl/api';

export default function TaxReceiptsPage() {
  const [tab, setTab] = useState('settings');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear() - 1);
  const [batchId, setBatchId] = useState<string | undefined>();

  const { data: settings, isLoading: settingsLoading } = useReceiptSettingsQuery();
  const { data: log = [], isLoading: logLoading } = useReceiptLogQuery({});
  const { data: preview } = useYearEndPreviewQuery(selectedYear);
  const { data: batchStatus } = useBatchStatusQuery(selectedYear, batchId);
  const { updateSettings, sendReceipt, sendYearEndReceipt, startBatch } = useTaxReceiptMutations();

  const [formState, setFormState] = useState<Record<string, string>>({});

  const handleSaveSettings = async () => {
    await updateSettings.mutateAsync({
      receiptPrefix: formState.receiptPrefix || undefined,
      orgLegalName: formState.orgLegalName || undefined,
      orgEin: formState.orgEin || undefined,
      orgAddress: formState.orgAddress || undefined,
      signatureName: formState.signatureName || undefined,
      signatureTitle: formState.signatureTitle || undefined,
      footerText: formState.footerText || undefined,
    });
  };

  const handleStartBatch = async () => {
    const result = await startBatch.mutateAsync({ year: selectedYear });
    setBatchId(result.batchId);
  };

  // Initialize form state from settings
  const s = settings as any;
  const initField = (key: string) => formState[key] ?? s?.[key] ?? '';

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-lg font-semibold tracking-tight">Tax Receipts</h1>
        <p className="text-xs text-muted-foreground">
          Generate and manage IRS-compliant tax receipts for donors
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList variant="underline" className="w-full justify-start">
            <TabsTrigger value="settings" variant="underline">
              <Settings className="mr-1.5 h-3.5 w-3.5" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="log" variant="underline">
              <FileText className="mr-1.5 h-3.5 w-3.5" />
              Receipt Log
            </TabsTrigger>
            <TabsTrigger value="year-end" variant="underline">
              <Calendar className="mr-1.5 h-3.5 w-3.5" />
              Year-End
            </TabsTrigger>
          </TabsList>

          {/* Settings */}
          <TabsContent value="settings" className="space-y-5">
            {settingsLoading ? (
              <div className="flex h-32 items-center justify-center">
                <AgentDots size="sm" className="text-muted-foreground" />
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Organization Details
                  </p>
                  <div className="space-y-3">
                    <SettingsField
                      label="Legal Name"
                      value={initField('orgLegalName')}
                      onChange={(v) => setFormState((p) => ({ ...p, orgLegalName: v }))}
                    />
                    <SettingsField
                      label="EIN / Tax ID"
                      value={initField('orgEin')}
                      onChange={(v) => setFormState((p) => ({ ...p, orgEin: v }))}
                      placeholder="XX-XXXXXXX"
                    />
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Address</label>
                      <Textarea
                        className="mt-1 text-sm"
                        rows={2}
                        value={initField('orgAddress')}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, orgAddress: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Receipt Configuration
                  </p>
                  <div className="space-y-3">
                    <SettingsField
                      label="Receipt Prefix"
                      value={initField('receiptPrefix')}
                      onChange={(v) => setFormState((p) => ({ ...p, receiptPrefix: v }))}
                      placeholder="RCP"
                    />
                    <SettingsField
                      label="Signature Name"
                      value={initField('signatureName')}
                      onChange={(v) => setFormState((p) => ({ ...p, signatureName: v }))}
                    />
                    <SettingsField
                      label="Signature Title"
                      value={initField('signatureTitle')}
                      onChange={(v) => setFormState((p) => ({ ...p, signatureTitle: v }))}
                      placeholder="Executive Director"
                    />
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-muted-foreground">
                          Footer Text
                        </label>
                        <ContentAssistButton
                          recipeId="tax-receipt-footer"
                          context={{ orgName: initField('orgLegalName') || 'Our Organization' }}
                          onAccept={(text) => setFormState((p) => ({ ...p, footerText: text }))}
                          disabled={!initField('orgLegalName')}
                        />
                      </div>
                      <Textarea
                        className="mt-1 text-sm"
                        rows={2}
                        value={initField('footerText')}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, footerText: e.target.value }))
                        }
                        placeholder="No goods or services were provided in exchange..."
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <Button onClick={handleSaveSettings} disabled={updateSettings.isPending}>
                    {updateSettings.isPending ? <AgentDots size="sm" /> : null}
                    Save Settings
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          {/* Receipt Log */}
          <TabsContent value="log" className="space-y-4">
            {logLoading ? (
              <div className="flex h-32 items-center justify-center">
                <AgentDots size="sm" className="text-muted-foreground" />
              </div>
            ) : log.length > 0 ? (
              <div className="rounded-lg border border-border/60 bg-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/40 bg-muted/30">
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                          Receipt #
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                          Type
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                          Amount
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                          Year
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                          Sent To
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                          Sent At
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                      {log.map((entry: any) => (
                        <tr key={entry.id} className="hover:bg-muted/20">
                          <td className="px-4 py-2.5 font-mono text-xs">{entry.receiptNumber}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={cn(
                                'inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                                entry.receiptType === 'individual'
                                  ? 'bg-blue-500/10 text-blue-700 border-blue-500/20'
                                  : 'bg-violet-500/10 text-violet-700 border-violet-500/20'
                              )}
                            >
                              {entry.receiptType}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums font-medium">
                            {formatCurrency(entry.amount)}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums">{entry.fiscalYear ?? '—'}</td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            {entry.sentTo ?? '—'}
                          </td>
                          <td className="px-4 py-2.5 text-xs tabular-nums">
                            {entry.sentAt ? formatDate(entry.sentAt) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Receipt}
                title="No receipts generated yet"
                description="Generate individual or year-end receipts for your donors"
              />
            )}
          </TabsContent>

          {/* Year-End */}
          <TabsContent value="year-end" className="space-y-5">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium">Fiscal Year:</label>
              <select
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
              >
                {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 - i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {preview ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatCard
                    title="Total Donors"
                    value={preview.totalDonors}
                    accent="blue"
                    delay={0}
                  />
                  <StatCard
                    title="Total Amount"
                    value={formatCurrency(preview.totalAmount)}
                    accent="emerald"
                    delay={0.05}
                  />
                  <StatCard title="Year" value={preview.year} accent="violet" delay={0.1} />
                </div>

                <div className="flex items-center gap-3">
                  <Button onClick={handleStartBatch} disabled={startBatch.isPending}>
                    <Play className="mr-1.5 h-3.5 w-3.5" />
                    Generate & Send All ({preview.totalDonors})
                  </Button>
                </div>

                {batchStatus && (
                  <div className="rounded-lg border border-border/60 bg-card p-4">
                    <div className="flex items-center gap-3 mb-2">
                      {batchStatus.status === 'processing' ? (
                        <AgentDots size="sm" className="text-blue-500" />
                      ) : batchStatus.status === 'completed' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : null}
                      <p className="text-sm font-medium capitalize">{batchStatus.status}</p>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{
                          width: `${batchStatus.total > 0 ? (batchStatus.completed / batchStatus.total) * 100 : 0}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {batchStatus.completed} / {batchStatus.total} completed
                      {batchStatus.failed > 0 && ` · ${batchStatus.failed} failed`}
                    </p>
                  </div>
                )}

                {/* Donor Preview Table */}
                <div className="rounded-lg border border-border/60 bg-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border/40 bg-muted/30">
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                            Donor
                          </th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                            Email
                          </th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                            Gifts
                          </th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                            Total
                          </th>
                          <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/30">
                        {(preview.donors ?? []).slice(0, 20).map((d: any) => (
                          <tr key={d.contactId} className="hover:bg-muted/20">
                            <td className="px-4 py-2.5 font-medium">
                              {d.firstName} {d.lastName}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-muted-foreground">{d.email}</td>
                            <td className="px-4 py-2.5 tabular-nums">{d.giftCount}</td>
                            <td className="px-4 py-2.5 tabular-nums font-medium">
                              {formatCurrency(d.totalAmount)}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs"
                                  onClick={async () => {
                                    try {
                                      const url = await taxReceiptApi.downloadYearEndReceipt(
                                        selectedYear,
                                        d.contactId
                                      );
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = `year-end-receipt-${selectedYear}-${d.firstName}-${d.lastName}.pdf`;
                                      a.click();
                                      URL.revokeObjectURL(url);
                                    } catch {
                                      toast.error('Failed to download receipt');
                                    }
                                  }}
                                >
                                  <Download className="mr-1 h-3 w-3" />
                                  PDF
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs"
                                  onClick={async () => {
                                    try {
                                      const result = await sendYearEndReceipt.mutateAsync({
                                        year: selectedYear,
                                        contactId: d.contactId,
                                      });
                                      toast.success(`Receipt emailed to ${result.sentTo}`);
                                    } catch (err: any) {
                                      toast.error(err?.message || 'Failed to send receipt');
                                    }
                                  }}
                                  disabled={sendYearEndReceipt.isPending}
                                >
                                  <Send className="mr-1 h-3 w-3" />
                                  Email
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex h-32 items-center justify-center">
                <AgentDots size="sm" className="text-muted-foreground" />
              </div>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}

function SettingsField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Input
        className="mt-1 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
