'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Settings, Globe, DollarSign, Shield, Wrench, Save, Loader2 } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useAdminSettings, useUpdateSettings } from '@/hooks/useAdminQuery';

type SettingValue = string | number | boolean;

interface SettingConfig {
  key: string;
  label: string;
  type: 'text' | 'number' | 'toggle';
  description?: string;
}

interface SettingGroup {
  title: string;
  icon: React.ElementType;
  settings: SettingConfig[];
}

const SETTING_GROUPS: SettingGroup[] = [
  {
    title: 'General',
    icon: Globe,
    settings: [
      { key: 'platform_name', label: 'Platform Name', type: 'text' },
      { key: 'support_email', label: 'Support Email', type: 'text' },
      { key: 'signup_enabled', label: 'Signup Enabled', type: 'toggle' },
      { key: 'require_email_verification', label: 'Require Email Verification', type: 'toggle' },
    ],
  },
  {
    title: 'Financial',
    icon: DollarSign,
    settings: [{ key: 'platform_fee_percent', label: 'Platform Fee (%)', type: 'number' }],
  },
  {
    title: 'Limits',
    icon: Shield,
    settings: [{ key: 'max_orgs_per_user', label: 'Max Organizations per User', type: 'number' }],
  },
  {
    title: 'Maintenance',
    icon: Wrench,
    settings: [
      { key: 'maintenance_mode', label: 'Maintenance Mode', type: 'toggle' },
      { key: 'maintenance_message', label: 'Maintenance Message', type: 'text' },
    ],
  },
];

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-emerald-500' : 'bg-muted-foreground/30'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

export default function AdminSettingsPage() {
  const { data: settings, isLoading } = useAdminSettings();
  const updateSettings = useUpdateSettings();
  const [localValues, setLocalValues] = useState<Record<string, SettingValue>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!settings) return;
    const values: Record<string, SettingValue> = {};
    for (const [key, entry] of Object.entries(settings)) {
      values[key] = entry.value as SettingValue;
    }
    setLocalValues(values);
    setDirty(false);
  }, [settings]);

  const setValue = useCallback((key: string, value: SettingValue) => {
    setLocalValues((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }, []);

  const handleSave = () => {
    if (!settings) return;
    const changed: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(localValues)) {
      const original = settings[key]?.value;
      if (value !== original) {
        changed[key] = value;
      }
    }
    if (Object.keys(changed).length === 0) return;
    updateSettings.mutate(changed, {
      onSuccess: () => setDirty(false),
    });
  };

  const getDescription = (key: string): string | undefined => {
    return settings?.[key]?.description;
  };

  const getUpdatedAt = (key: string): string | undefined => {
    return settings?.[key]?.updatedAt;
  };

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Platform Settings
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Configure global platform behavior and defaults
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={!dirty || updateSettings.isPending}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
        >
          {updateSettings.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          Save Changes
        </button>
      </motion.div>

      {isLoading ? (
        <motion.div variants={itemVariants} className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-40 agent-shimmer rounded-lg border border-border/40" />
          ))}
        </motion.div>
      ) : (
        SETTING_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <motion.div key={group.title} variants={itemVariants}>
              <Card className="border-border/70 shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    {group.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="divide-y divide-border/50">
                    {group.settings.map((setting) => {
                      const value = localValues[setting.key];
                      const description = getDescription(setting.key);
                      const updatedAt = getUpdatedAt(setting.key);

                      return (
                        <div
                          key={setting.key}
                          className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-medium text-foreground">
                              {setting.label}
                            </div>
                            {description && (
                              <div className="mt-0.5 text-[12px] text-muted-foreground">
                                {description}
                              </div>
                            )}
                            {updatedAt && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground/70">
                                Last updated:{' '}
                                {new Date(updatedAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            )}
                          </div>
                          <div className="shrink-0">
                            {setting.type === 'toggle' ? (
                              <ToggleSwitch
                                checked={!!value}
                                onChange={(v) => setValue(setting.key, v)}
                              />
                            ) : setting.type === 'number' ? (
                              <input
                                type="number"
                                value={value !== undefined ? String(value) : ''}
                                onChange={(e) =>
                                  setValue(
                                    setting.key,
                                    e.target.value === '' ? 0 : Number(e.target.value)
                                  )
                                }
                                className="h-8 w-28 rounded-md border border-border bg-background px-2.5 text-[13px] tabular-nums text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                                step={setting.key === 'platform_fee_percent' ? '0.1' : '1'}
                              />
                            ) : (
                              <input
                                type="text"
                                value={value !== undefined ? String(value) : ''}
                                onChange={(e) => setValue(setting.key, e.target.value)}
                                className="h-8 w-64 rounded-md border border-border bg-background px-2.5 text-[13px] text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })
      )}
    </motion.div>
  );
}
