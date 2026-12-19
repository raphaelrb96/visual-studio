import { WorldAdminEditor } from '@/components/admin/studio/editors/WorldAdminEditor';

export default function AdminEditWorldPage({ params }: { params: { id: string } }) {
  return <WorldAdminEditor id={decodeURIComponent(params.id)} />;
}
