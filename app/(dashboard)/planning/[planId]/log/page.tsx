'use client';

import React, { Suspense } from 'react';
import PlanGenerationLogView from '@/components/studio/PlanGenerationLogView';

export default function PlanGenerationLogPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Carregando log...</div>}>
      <PlanGenerationLogView scope="user" />
    </Suspense>
  );
}
