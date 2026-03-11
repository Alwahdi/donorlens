'use client';

import { useEffect, useMemo } from 'react';
import { useSocket } from '@/providers/SocketProvider';

export function usePresence(entityType: string, entityId: string | undefined) {
  const { presence, viewEntity, leaveEntity } = useSocket();

  useEffect(() => {
    if (!entityId) return;
    viewEntity(entityType, entityId);
    return () => leaveEntity();
  }, [entityType, entityId, viewEntity, leaveEntity]);

  const viewers = useMemo(() => {
    if (!entityId) return [];
    return presence[`${entityType}:${entityId}`] ?? [];
  }, [presence, entityType, entityId]);

  return viewers;
}
