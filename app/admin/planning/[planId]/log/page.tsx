'use client';

import React, { Suspense } from 'react';
import PlanGenerationLogView from '@/components/studio/PlanGenerationLogView';

export default function AdminPlanGenerationLogPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Carregando log...</div>}>
      <PlanGenerationLogView scope="admin" />
    </Suspense>
  );
}
