'use client';

import { usePresence } from '@/hooks/usePresence';
import { useAuth } from '@/providers/AuthProvider';

interface PresenceAvatarsProps {
  entityType: string;
  entityId: string | undefined;
}

export function PresenceAvatars({ entityType, entityId }: PresenceAvatarsProps) {
  const viewers = usePresence(entityType, entityId);
  const { user } = useAuth();

  const others = viewers.filter((v) => v.userId !== user?.id);

  if (others.length === 0) return null;

  return (
    <div className="flex items-center gap-1">
      <div className="flex -space-x-2">
        {others.slice(0, 5).map((v) => (
          <div
            key={v.userId}
            className="h-7 w-7 rounded-full bg-blue-500 border-2 border-white dark:border-zinc-900 flex items-center justify-center text-[10px] font-medium text-white"
            title={v.userName}
          >
            {v.userName.charAt(0).toUpperCase()}
          </div>
        ))}
      </div>
      <span className="text-xs text-zinc-500 ml-1">
        {others.length === 1
          ? `${others[0].userName} is viewing`
          : `${others.length} others viewing`}
      </span>
    </div>
  );
}
