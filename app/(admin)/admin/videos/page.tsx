'use client';

import React, { Suspense } from 'react';
import VideosWorkspaceView from '@/components/studio/VideosWorkspaceView';

export default function AdminVideosPage() {
  return (
    <Suspense fallback={null}>
      <VideosWorkspaceView scope="admin" />
    </Suspense>
  );
}
