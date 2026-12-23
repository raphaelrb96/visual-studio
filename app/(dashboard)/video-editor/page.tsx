'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import SuperVideoEditor from '@/components/studio/editor/SuperVideoEditor';

function VideoEditorInner() {
  const { user } = useAuth();
  const { activeBrand } = useActiveBrand();
  const searchParams = useSearchParams();

  const jobId = searchParams.get('jobId') || undefined;
  const brandId = searchParams.get('brandId') || activeBrand?.id || 'default';

  return (
    <SuperVideoEditor
      mode="user"
      uid={user?.uid || ''}
      brandId={brandId}
      jobId={jobId}
      backHref="/dashboard"
    />
  );
}

export default function VideoEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen bg-[#050505] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
        </div>
      }
    >
      <VideoEditorInner />
    </Suspense>
  );
}
