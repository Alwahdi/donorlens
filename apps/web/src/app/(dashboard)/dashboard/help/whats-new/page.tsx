'use client';

import Link from 'next/link';
import { ArrowLeft, Sparkles, Wrench, Bug } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';

const typeConfig = {
  feature: { label: 'Feature', icon: Sparkles, variant: 'default' as const },
  improvement: { label: 'Improvement', icon: Wrench, variant: 'secondary' as const },
  fix: { label: 'Fix', icon: Bug, variant: 'outline' as const },
};

const changelog = [
  {
    date: '2026-03-10',
    title: 'AI-Powered Support Chatbot',
    type: 'feature' as const,
    description:
      'Our support chat now includes an AI assistant powered by Claude. Get instant answers to common questions, with seamless handoff to human agents for complex issues.',
  },
  {
    date: '2026-03-08',
    title: 'Knowledge Base',
    type: 'feature' as const,
    description:
      'Browse our new knowledge base for self-service help. Articles cover everything from getting started to advanced campaign management. Search across all articles instantly.',
  },
  {
    date: '2026-03-05',
    title: 'File Attachments in Support Tickets',
    type: 'feature' as const,
    description:
      'You can now attach screenshots, PDFs, and documents to support tickets. Up to 5 files per ticket, 10MB each.',
  },
  {
    date: '2026-03-03',
    title: 'Real-Time Chat',
    type: 'improvement' as const,
    description:
      'Support chat is now powered by WebSocket for instant message delivery. Includes typing indicators and read receipts.',
  },
  {
    date: '2026-03-01',
    title: 'Email Notifications for Support',
    type: 'improvement' as const,
    description:
      'Receive email notifications when your support ticket gets a reply or status update. Never miss an important update from our team.',
  },
  {
    date: '2026-02-28',
    title: 'Dashboard Performance',
    type: 'fix' as const,
    description:
      'Fixed an issue where the dashboard could be slow to load for organizations with large donor lists. Load times improved by 60%.',
  },
];

export default function WhatsNewPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href="/dashboard/help">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Help
          </Link>
        </Button>
        <h1 className="text-2xl font-bold text-foreground">What's New</h1>
        <p className="text-muted-foreground mt-1">Latest updates and improvements to DonorLens</p>
      </div>

      <div className="space-y-4">
        {changelog.map((entry, index) => {
          const config = typeConfig[entry.type];
          const Icon = config.icon;
          return (
            <Card key={index}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-4">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    {entry.title}
                  </CardTitle>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={config.variant}>{config.label}</Badge>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {new Date(entry.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{entry.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
