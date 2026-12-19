import { ModelAdminEditor } from '@/components/admin/studio/editors/ModelAdminEditor';

export default function AdminEditModelPage({ params }: { params: { id: string } }) {
  return <ModelAdminEditor id={decodeURIComponent(params.id)} />;
}
