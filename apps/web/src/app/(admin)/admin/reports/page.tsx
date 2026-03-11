'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { FileDown, Users, DollarSign, Building2, TrendingUp, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { containerVariants, itemVariants } from '@/lib/motion';
import { adminApi } from '@/api/admin';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface ReportDefinition {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  endpoint: string;
  filename: string;
}

const reports: ReportDefinition[] = [
  {
    id: 'users',
    name: 'Users Export',
    description: 'All platform users with email, roles, and last login date.',
    icon: Users,
    color: 'text-blue-500',
    endpoint: '/api/admin/users/export',
    filename: 'donorlens-users.csv',
  },
  {
    id: 'organizations',
    name: 'Organizations Export',
    description: 'All organizations with verification status, member count, and donation volume.',
    icon: Building2,
    color: 'text-purple-500',
    endpoint: '/api/admin/organizations/export',
    filename: 'donorlens-organizations.csv',
  },
  {
    id: 'donations',
    name: 'Donations Export',
    description: 'All donations with amount, donor, organization, and date.',
    icon: DollarSign,
    color: 'text-emerald-500',
    endpoint: '/api/admin/donations/export',
    filename: 'donorlens-donations.csv',
  },
  {
    id: 'revenue',
    name: 'Revenue Report',
    description: 'Monthly revenue summary, platform fees, and transaction counts.',
    icon: TrendingUp,
    color: 'text-amber-500',
    endpoint: '/api/admin/revenue/export',
    filename: 'donorlens-revenue.csv',
  },
];

export default function AdminReportsPage() {
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleDownload = async (report: ReportDefinition) => {
    setDownloading(report.id);
    try {
      const url = `${API_BASE_URL}${report.endpoint}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = report.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
      toast.success(`${report.name} downloaded`);
    } catch (err: any) {
      toast.error(err.message || 'Download failed');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
          Reports & Exports
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Download platform data as CSV files.
        </p>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2">
        {reports.map((report) => {
          const Icon = report.icon;
          const isDownloading = downloading === report.id;

          return (
            <Card key={report.id} className="border-border/70 shadow-none">
              <CardContent className="flex items-start gap-4 p-5">
                <div className="rounded-lg border bg-muted/50 p-2.5">
                  <Icon className={`h-5 w-5 ${report.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[14px] font-semibold text-foreground">{report.name}</h3>
                    <Badge variant="secondary" size="sm">
                      CSV
                    </Badge>
                  </div>
                  <p className="mt-1 text-[12px] text-muted-foreground leading-relaxed">
                    {report.description}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3 gap-1.5"
                    onClick={() => handleDownload(report)}
                    disabled={isDownloading}
                  >
                    {isDownloading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5" />
                    )}
                    {isDownloading ? 'Downloading...' : 'Download CSV'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </motion.div>
    </motion.div>
  );
}
