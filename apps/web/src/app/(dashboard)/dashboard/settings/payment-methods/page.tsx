'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { CreditCard, Landmark, Banknote, FileCheck, Save, ArrowLeft } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Switch } from '@dl/ui/components/ui/switch';
import { Label } from '@dl/ui/components/ui/label';
import { Separator } from '@dl/ui/components/ui/separator';
import { useOrgPaymentMethodsQuery, useOfflinePaymentMutations } from '@dl/api';
import type { OrgPaymentMethodConfig, PaymentMethodType } from '@dl/api';
import Link from 'next/link';
import { AgentDots } from '@/components/ui/agent-loader';
import { ContentAssistButton } from '@/components/content-assist';
import { containerVariants, itemVariants } from '@/lib/motion';

interface MethodMeta {
  key: PaymentMethodType;
  label: string;
  icon: React.ReactNode;
  fields: string[];
}

const METHODS: MethodMeta[] = [
  {
    key: 'stripe_card',
    label: 'Credit/Debit Card',
    icon: <CreditCard className="h-4 w-4" />,
    fields: [],
  },
  {
    key: 'stripe_ach',
    label: 'ACH Bank Transfer',
    icon: <Landmark className="h-4 w-4" />,
    fields: [],
  },
  {
    key: 'zelle',
    label: 'Zelle',
    icon: <Banknote className="h-4 w-4" />,
    fields: ['accountIdentifier', 'instructions'],
  },
  {
    key: 'venmo',
    label: 'Venmo',
    icon: <Banknote className="h-4 w-4" />,
    fields: ['accountIdentifier', 'instructions'],
  },
  {
    key: 'paypal',
    label: 'PayPal',
    icon: <Banknote className="h-4 w-4" />,
    fields: ['accountIdentifier', 'instructions'],
  },
  { key: 'cash', label: 'Cash', icon: <Banknote className="h-4 w-4" />, fields: ['instructions'] },
  {
    key: 'check',
    label: 'Check',
    icon: <FileCheck className="h-4 w-4" />,
    fields: ['checkPayableTo', 'checkMailAddress', 'instructions'],
  },
];

type ConfigState = Record<
  PaymentMethodType,
  {
    enabled: boolean;
    displayName: string;
    instructions: string;
    accountIdentifier: string;
    checkPayableTo: string;
    checkMailAddress: string;
  }
>;

function buildInitialState(existing: OrgPaymentMethodConfig[]): ConfigState {
  const state: any = {};
  for (const m of METHODS) {
    const ex = existing.find((e) => e.method === m.key);
    state[m.key] = {
      enabled: ex?.enabled ?? m.key === 'stripe_card',
      displayName: ex?.displayName ?? '',
      instructions: ex?.instructions ?? '',
      accountIdentifier: ex?.accountIdentifier ?? '',
      checkPayableTo: ex?.checkPayableTo ?? '',
      checkMailAddress: ex?.checkMailAddress ?? '',
    };
  }
  return state;
}

export default function PaymentMethodsSettingsPage() {
  const { data: methods = [], isLoading } = useOrgPaymentMethodsQuery();
  const { upsertPaymentMethods } = useOfflinePaymentMutations();
  const [configs, setConfigs] = useState<ConfigState | null>(null);

  useEffect(() => {
    if (methods && !configs) {
      setConfigs(buildInitialState(methods));
    }
  }, [methods]);

  if (isLoading || !configs) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  const updateField = (method: PaymentMethodType, field: string, value: any) => {
    setConfigs((prev) =>
      prev
        ? {
            ...prev,
            [method]: { ...prev[method], [field]: value },
          }
        : prev
    );
  };

  const handleSave = async () => {
    if (!configs) return;
    const configsArr = METHODS.map((m) => ({
      method: m.key,
      enabled: configs[m.key].enabled,
      displayName: configs[m.key].displayName || undefined,
      instructions: configs[m.key].instructions || undefined,
      accountIdentifier: configs[m.key].accountIdentifier || undefined,
      checkPayableTo: configs[m.key].checkPayableTo || undefined,
      checkMailAddress: configs[m.key].checkMailAddress || undefined,
      sortOrder: METHODS.indexOf(m),
    }));

    upsertPaymentMethods.mutate(configsArr, {
      onSuccess: () => toast.success('Payment methods saved'),
      onError: () => toast.error('Failed to save payment methods'),
    });
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="max-w-2xl space-y-6"
    >
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Link href="/dashboard/settings">
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold">Payment Methods</h1>
          <p className="text-sm text-muted-foreground">
            Configure which payment methods donors can use
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="space-y-4">
        {METHODS.map((m) => {
          const c = configs[m.key];
          return (
            <div key={m.key} className="rounded-xl border bg-card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="text-muted-foreground">{m.icon}</div>
                  <div>
                    <p className="text-sm font-medium">{m.label}</p>
                    {m.key.startsWith('stripe_') && (
                      <p className="text-xs text-muted-foreground">Powered by Stripe</p>
                    )}
                  </div>
                </div>
                <Switch
                  checked={c.enabled}
                  onCheckedChange={(v) => updateField(m.key, 'enabled', v)}
                />
              </div>

              {c.enabled && m.fields.length > 0 && (
                <div className="border-t px-4 py-3 space-y-3 bg-muted/30">
                  {m.fields.includes('accountIdentifier') && (
                    <div className="space-y-1">
                      <Label className="text-[12px]">
                        {m.key === 'zelle'
                          ? 'Zelle Email or Phone'
                          : m.key === 'venmo'
                            ? 'Venmo @Username'
                            : m.key === 'paypal'
                              ? 'PayPal Email'
                              : 'Account'}
                      </Label>
                      <Input
                        className="h-8 text-[13px]"
                        placeholder={
                          m.key === 'zelle'
                            ? 'donations@org.com or (555) 123-4567'
                            : m.key === 'venmo'
                              ? '@OrgName'
                              : m.key === 'paypal'
                                ? 'donations@org.com'
                                : ''
                        }
                        value={c.accountIdentifier}
                        onChange={(e) => updateField(m.key, 'accountIdentifier', e.target.value)}
                      />
                    </div>
                  )}
                  {m.fields.includes('checkPayableTo') && (
                    <div className="space-y-1">
                      <Label className="text-[12px]">Make check payable to</Label>
                      <Input
                        className="h-8 text-[13px]"
                        placeholder="Organization Name Inc."
                        value={c.checkPayableTo}
                        onChange={(e) => updateField(m.key, 'checkPayableTo', e.target.value)}
                      />
                    </div>
                  )}
                  {m.fields.includes('checkMailAddress') && (
                    <div className="space-y-1">
                      <Label className="text-[12px]">Mailing address</Label>
                      <Textarea
                        className="text-[13px] min-h-[60px] resize-none"
                        placeholder="123 Main St&#10;Suite 100&#10;City, ST 12345"
                        value={c.checkMailAddress}
                        onChange={(e) => updateField(m.key, 'checkMailAddress', e.target.value)}
                      />
                    </div>
                  )}
                  {m.fields.includes('instructions') && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-[12px]">Instructions for donors</Label>
                        <ContentAssistButton
                          recipeId="payment-instructions"
                          context={{ methodName: m.label }}
                          onAccept={(text) => updateField(m.key, 'instructions', text)}
                        />
                      </div>
                      <Textarea
                        className="text-[13px] min-h-[60px] resize-none"
                        placeholder="Additional instructions..."
                        value={c.instructions}
                        onChange={(e) => updateField(m.key, 'instructions', e.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </motion.div>

      <Separator />

      <motion.div variants={itemVariants} className="flex justify-end">
        <Button onClick={handleSave} disabled={upsertPaymentMethods.isPending}>
          {upsertPaymentMethods.isPending ? (
            <AgentDots size="sm" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Save Changes
        </Button>
      </motion.div>
    </motion.div>
  );
}
