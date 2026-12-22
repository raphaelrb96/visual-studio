import React from 'react';
import { CodeGraphExplorer } from '@/components/admin/CodeGraphExplorer';

export default function AdminCodeGraphPage() {
  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto">
      <CodeGraphExplorer />
    </div>
  );
}
