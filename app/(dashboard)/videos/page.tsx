'use client';

import React, { Suspense } from 'react';
import VideosWorkspaceView from '@/components/studio/VideosWorkspaceView';

export default function VideosPage() {
  return (
    <Suspense fallback={null}>
      <VideosWorkspaceView scope="user" />
    </Suspense>
  );
}
