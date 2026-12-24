'use client';

import React, { Suspense } from 'react';
import PlanningQueueWorkspaceView from '@/components/studio/PlanningQueueWorkspaceView';

export default function AdminPlanningQueuePage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Carregando fila...</div>}>
      <PlanningQueueWorkspaceView scope="admin" />
    </Suspense>
  );
}
