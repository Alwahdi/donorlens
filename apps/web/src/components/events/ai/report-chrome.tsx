'use client';

import { motion } from 'framer-motion';
import { Sparkles, Download, Calendar, MapPin, Globe } from 'lucide-react';
import { Button } from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { formatDate } from '@/lib/format';

// ─── Animated SVG Neural Mesh ────────────────────────────────────────────────

const NODES = [
  { cx: 80, cy: 40 },
  { cx: 200, cy: 30 },
  { cx: 340, cy: 55 },
  { cx: 460, cy: 25 },
  { cx: 580, cy: 50 },
  { cx: 700, cy: 35 },
  { cx: 140, cy: 90 },
  { cx: 270, cy: 80 },
  { cx: 400, cy: 95 },
  { cx: 530, cy: 75 },
  { cx: 650, cy: 100 },
  { cx: 100, cy: 140 },
  { cx: 230, cy: 130 },
  { cx: 370, cy: 145 },
  { cx: 500, cy: 125 },
  { cx: 620, cy: 150 },
  { cx: 160, cy: 180 },
  { cx: 310, cy: 170 },
  { cx: 450, cy: 190 },
  { cx: 570, cy: 175 },
];

const EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [0, 6],
  [1, 7],
  [2, 8],
  [3, 9],
  [4, 10],
  [6, 7],
  [7, 8],
  [8, 9],
  [9, 10],
  [6, 11],
  [7, 12],
  [8, 13],
  [9, 14],
  [10, 15],
  [11, 12],
  [12, 13],
  [13, 14],
  [14, 15],
  [11, 16],
  [12, 17],
  [13, 18],
  [14, 19],
  [16, 17],
  [17, 18],
  [18, 19],
];

function NeuralMesh() {
  return (
    <svg
      viewBox="0 0 760 210"
      className="absolute inset-0 w-full h-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <radialGradient id="nn-glow-event" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.15" />
          <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
        </radialGradient>
      </defs>
      {EDGES.map(([a, b], i) => (
        <motion.line
          key={`e${i}`}
          x1={NODES[a].cx}
          y1={NODES[a].cy}
          x2={NODES[b].cx}
          y2={NODES[b].cy}
          stroke="hsl(var(--primary))"
          strokeOpacity={0.08}
          strokeWidth={0.8}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, delay: i * 0.03, ease: 'easeOut' }}
        />
      ))}
      {NODES.map((n, i) => (
        <motion.circle
          key={`n${i}`}
          cx={n.cx}
          cy={n.cy}
          r={2}
          fill="hsl(var(--primary))"
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0.15, 0.4, 0.15], scale: 1 }}
          transition={{
            opacity: { duration: 3, repeat: Infinity, delay: i * 0.15 },
            scale: { duration: 0.4, delay: 0.6 + i * 0.03 },
          }}
        />
      ))}
    </svg>
  );
}

// ─── AI Avatar ───────────────────────────────────────────────────────────────

function AIAvatar() {
  return (
    <div className="relative h-16 w-16 shrink-0">
      <motion.div
        className="absolute inset-0 rounded-full border border-primary/20"
        animate={{ scale: [1, 1.4, 1.4], opacity: [0.6, 0, 0] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut' }}
      />
      <motion.div
        className="absolute inset-0 rounded-full border border-primary/15"
        animate={{ scale: [1, 1.25, 1.25], opacity: [0.4, 0, 0] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut', delay: 0.8 }}
      />
      <div className="absolute inset-[-4px] rounded-full bg-primary/[0.06] blur-md" />
      <motion.div
        className="relative h-full w-full rounded-full bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 border border-primary/20 flex items-center justify-center backdrop-blur-sm"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-7 w-7 text-primary"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" className="fill-primary/20" />
          <path d="M12 2v4m0 12v4M2 12h4m12 0h4" />
          <path
            d="M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"
            strokeOpacity={0.5}
          />
          <motion.circle
            cx="12"
            cy="12"
            r="8"
            fill="none"
            strokeDasharray="4 6"
            strokeOpacity={0.3}
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: 'center' }}
          />
        </svg>
        <motion.div
          className="absolute h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_6px_hsl(var(--primary))]"
          animate={{ rotate: 360 }}
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '32px 32px', top: '2px', left: '50%', marginLeft: '-3px' }}
        />
      </motion.div>
    </div>
  );
}

// ─── Report Hero ─────────────────────────────────────────────────────────────

interface EventReportHeroProps {
  eventName: string;
  eventType?: string;
  startDate?: string;
  endDate?: string;
  venueName?: string;
  isVirtual: boolean;
  attendeeCount: number;
  invitationCount: number;
  daysUntilEvent: number;
  healthScore: number;
  onBack: () => void;
  onDownload: () => void;
}

export function EventReportHero({
  eventName,
  eventType,
  startDate,
  endDate,
  venueName,
  isVirtual,
  attendeeCount,
  invitationCount,
  daysUntilEvent,
  healthScore,
  onBack,
  onDownload,
}: EventReportHeroProps) {
  return (
    <motion.div
      className="relative overflow-hidden rounded-2xl border border-primary/[0.08] bg-gradient-to-br from-primary/[0.03] via-background to-primary/[0.02]"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="absolute inset-0 overflow-hidden opacity-60 print:hidden">
        <NeuralMesh />
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-primary/[0.04] blur-3xl print:hidden" />

      <div className="relative z-10 px-6 pt-5 pb-6">
        <div className="flex items-center justify-between mb-6 print-hide">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground text-[12px]"
            onClick={onBack}
          >
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 12L6 8l4-4" />
            </svg>
            Back to event
          </Button>
          <Button size="sm" variant="outline" onClick={onDownload} className="gap-1.5 text-[12px]">
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </div>

        <div className="flex items-start gap-5">
          <AIAvatar />
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex items-center gap-2">
              <motion.div
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/15"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
              >
                <Sparkles className="h-3 w-3 text-primary" />
                <span className="text-[11px] font-semibold text-primary tracking-wide">
                  Event Intelligence Report
                </span>
              </motion.div>
              <motion.span
                className={cn(
                  'text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-full',
                  healthScore >= 70
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : healthScore >= 45
                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                )}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                Health {healthScore}/100
              </motion.span>
            </div>

            <motion.h1
              className="text-[22px] font-bold tracking-tight text-foreground leading-tight"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15, duration: 0.4 }}
            >
              {eventName}
            </motion.h1>

            <motion.div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
            >
              {eventType && (
                <span className="font-medium capitalize">{eventType.replace('_', '/')}</span>
              )}
              {startDate && (
                <>
                  {eventType && <span className="text-border">·</span>}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDate(startDate)}
                    {endDate && <> – {formatDate(endDate)}</>}
                  </span>
                </>
              )}
              {venueName && (
                <>
                  <span className="text-border">·</span>
                  <span className="inline-flex items-center gap-1">
                    {isVirtual ? <Globe className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                    {venueName}
                  </span>
                </>
              )}
            </motion.div>

            <motion.div
              className="flex flex-wrap items-center gap-2 pt-1"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              {[
                { label: 'attendees', value: attendeeCount },
                { label: 'invitations', value: invitationCount },
                ...(daysUntilEvent > 0 && daysUntilEvent !== Infinity
                  ? [{ label: 'days until event', value: daysUntilEvent }]
                  : []),
              ].map((chip) => (
                <span
                  key={chip.label}
                  className="inline-flex items-center gap-1.5 rounded-md bg-muted/40 px-2 py-0.5 text-[11px]"
                >
                  <span className="font-bold tabular-nums text-foreground">{chip.value}</span>
                  <span className="text-muted-foreground">{chip.label}</span>
                </span>
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-background/80 to-transparent print:hidden" />
    </motion.div>
  );
}

// ─── Report Shell ────────────────────────────────────────────────────────────

export function ReportShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen">
      <div className="fixed inset-0 pointer-events-none print:hidden" aria-hidden>
        <div
          className="absolute inset-0 opacity-[0.025] dark:opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(circle, hsl(var(--primary)) 0.8px, transparent 0.8px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-primary/[0.03] blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-primary/[0.02] blur-3xl" />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

// ─── Report Footer ───────────────────────────────────────────────────────────

interface ReportFooterProps {
  analyzedAt: Date | null;
  attendeeCount: number;
  invitationCount: number;
  onAskStream: () => void;
}

export function ReportFooter({
  analyzedAt,
  attendeeCount,
  invitationCount,
  onAskStream,
}: ReportFooterProps) {
  return (
    <motion.div
      className="relative overflow-hidden rounded-xl border border-primary/[0.06] bg-gradient-to-r from-primary/[0.02] via-background to-primary/[0.02] px-6 py-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
    >
      <div className="relative z-10 flex flex-col items-center gap-3">
        <div className="relative h-8 w-8">
          <motion.div
            className="absolute inset-0 rounded-full border border-primary/20"
            animate={{ scale: [1, 1.3, 1.3], opacity: [0.4, 0, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
          />
          <div className="h-full w-full rounded-full bg-primary/10 border border-primary/15 flex items-center justify-center">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground text-center">
          Generated by{' '}
          <span className="font-semibold text-foreground">DonorLens Intelligence Engine</span>
          {analyzedAt && <> · {formatDate(analyzedAt.toISOString())}</>} · {attendeeCount} attendee
          {attendeeCount !== 1 ? 's' : ''} · {invitationCount} invitation
          {invitationCount !== 1 ? 's' : ''} analyzed
        </p>
        <button
          onClick={onAskStream}
          className="inline-flex items-center gap-2 rounded-full bg-primary/10 hover:bg-primary/15 border border-primary/15 px-4 py-1.5 text-[12px] font-semibold text-primary transition-colors print-hide"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Ask Donix for an action plan
          <svg
            viewBox="0 0 16 16"
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 4l4 4-4 4" />
          </svg>
        </button>
      </div>
    </motion.div>
  );
}
