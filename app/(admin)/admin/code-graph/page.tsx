import React from 'react';
import { CodeGraphExplorer } from '@/components/admin/CodeGraphExplorer';

export default function AdminCodeGraphPage() {
  return (
    <div className="w-screen h-screen overflow-hidden bg-[#050508]">
      <CodeGraphExplorer />
    </div>
  );
}
