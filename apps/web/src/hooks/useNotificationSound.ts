'use client';

import { useCallback, useRef, useEffect } from 'react';
import type { NotificationType } from '@dl/api';

type SoundVariant = 'default' | 'success' | 'urgent';

const TYPE_SOUND_MAP: Partial<Record<NotificationType, SoundVariant>> = {
  donation_failed: 'urgent',
  donation_refunded: 'urgent',
  task_overdue: 'urgent',
  subscription_payment_failed: 'urgent',
  verification_rejected: 'urgent',
  workflow_failed: 'urgent',
  goal_reached: 'success',
  verification_approved: 'success',
  stripe_connected: 'success',
  task_completed: 'success',
  offline_payment_confirmed: 'success',
};

function createOscillator(
  ctx: AudioContext,
  frequency: number,
  startTime: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  g.gain.setValueAtTime(gain, startTime);
  g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

function playDefaultSound(ctx: AudioContext) {
  const t = ctx.currentTime;
  createOscillator(ctx, 880, t, 0.12, 0.15);
  createOscillator(ctx, 1100, t + 0.08, 0.15, 0.12);
}

function playSuccessSound(ctx: AudioContext) {
  const t = ctx.currentTime;
  createOscillator(ctx, 660, t, 0.1, 0.12);
  createOscillator(ctx, 880, t + 0.1, 0.1, 0.12);
  createOscillator(ctx, 1100, t + 0.2, 0.15, 0.1);
}

function playUrgentSound(ctx: AudioContext) {
  const t = ctx.currentTime;
  createOscillator(ctx, 440, t, 0.08, 0.18, 'square');
  createOscillator(ctx, 520, t + 0.1, 0.08, 0.18, 'square');
  createOscillator(ctx, 440, t + 0.2, 0.08, 0.15, 'square');
}

const SOUND_PLAYERS: Record<SoundVariant, (ctx: AudioContext) => void> = {
  default: playDefaultSound,
  success: playSuccessSound,
  urgent: playUrgentSound,
};

const STORAGE_KEY = 'dl:notification-sound-enabled';

export function useNotificationSound() {
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      ctxRef.current?.close();
    };
  }, []);

  const getContext = useCallback(() => {
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioContext();
    }
    return ctxRef.current;
  }, []);

  const isSoundEnabled = useCallback(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {}
  }, []);

  const play = useCallback(
    (notificationType?: NotificationType) => {
      if (!isSoundEnabled()) return;

      try {
        const ctx = getContext();
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const variant = (notificationType && TYPE_SOUND_MAP[notificationType]) || 'default';
        SOUND_PLAYERS[variant](ctx);
      } catch {}
    },
    [getContext, isSoundEnabled]
  );

  return { play, isSoundEnabled, setSoundEnabled };
}
