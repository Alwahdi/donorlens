'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Checkbox } from '@dl/ui/components/ui/checkbox';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@dl/ui/components/ui/card';
import { Webhook, Save } from 'lucide-react';
import { toast } from 'sonner';
import { containerVariants, itemVariants } from '@/lib/motion';

const STORAGE_KEY = 'dl_support_webhook_config';

const EVENT_TYPES = [
  { id: 'new_ticket', label: 'New Ticket', description: 'When a new support ticket is created' },
  {
    id: 'ticket_escalated',
    label: 'Ticket Escalated',
    description: 'When a ticket is escalated to a higher priority',
  },
  {
    id: 'sla_breach',
    label: 'SLA Breach',
    description: 'When a ticket breaches its SLA response time',
  },
] as const;

type EventType = (typeof EVENT_TYPES)[number]['id'];

interface WebhookConfig {
  url: string;
  events: EventType[];
}

function loadConfig(): WebhookConfig {
  if (typeof window === 'undefined') return { url: '', events: [] };
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return { url: '', events: [] };
}

export default function WebhooksPage() {
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<EventType[]>([]);

  useEffect(() => {
    const config = loadConfig();
    setUrl(config.url);
    setEvents(config.events);
  }, []);

  const toggleEvent = (eventId: EventType) => {
    setEvents((prev) =>
      prev.includes(eventId) ? prev.filter((e) => e !== eventId) : [...prev, eventId]
    );
  };

  const handleSave = () => {
    const config: WebhookConfig = { url, events };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    toast.success('Webhook configuration saved');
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
          Webhook Configuration
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Configure Slack or other webhook integrations for support notifications.
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-[15px]">Slack Webhook</CardTitle>
            </div>
            <CardDescription className="text-[13px]">
              Enter your Slack incoming webhook URL and select which events should trigger
              notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="webhook-url" className="text-[13px]">
                Webhook URL
              </Label>
              <Input
                id="webhook-url"
                type="url"
                placeholder="https://hooks.slack.com/services/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="text-[13px]"
              />
            </div>

            <div className="space-y-3">
              <Label className="text-[13px]">Event Types</Label>
              {EVENT_TYPES.map((event) => (
                <div key={event.id} className="flex items-start gap-3">
                  <Checkbox
                    id={event.id}
                    checked={events.includes(event.id)}
                    onCheckedChange={() => toggleEvent(event.id)}
                    className="mt-0.5"
                  />
                  <div>
                    <label
                      htmlFor={event.id}
                      className="text-[13px] font-medium cursor-pointer text-foreground"
                    >
                      {event.label}
                    </label>
                    <p className="text-[12px] text-muted-foreground">{event.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <Button onClick={handleSave} className="gap-1.5">
              <Save className="h-3.5 w-3.5" />
              Save Configuration
            </Button>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
