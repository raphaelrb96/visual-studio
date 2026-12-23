'use client';

import React from 'react';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/app/lib/AuthContext';
import SuperVideoEditor from './editor/SuperVideoEditor';

/**
 * JobVideoEditorWorkspace (v13.0) — Promovido ao SuperVideoEditor flagship.
 * Alimenta tanto `/admin/engine/[jobId]/editor` quanto `/engine/[jobId]/editor`
 * com o mesmo motor Obsidian & Gold 2D/2.5D/3D, Super Timeline, Web Audio Multi-Bus e Variantes MP4.
 */
export default function JobVideoEditorWorkspace() {
  const pathname = usePathname();
  const params = useParams<{ jobId: string }>();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const isAdmin = pathname?.startsWith('/admin') ?? false;
  const jobId = params?.jobId || '';
  const brandId = searchParams.get('brandId') || 'default';
  const targetUid = (isAdmin && searchParams.get('uid')) || user?.uid || '';

  return (
    <SuperVideoEditor
      mode={isAdmin ? 'admin' : 'user'}
      uid={targetUid}
      brandId={brandId}
      jobId={jobId}
      backHref={isAdmin ? '/admin/jobs' : '/engine'}
    />
  );
}
