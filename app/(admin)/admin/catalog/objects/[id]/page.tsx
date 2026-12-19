import { ObjectAdminEditor } from '@/components/admin/studio/editors/ObjectAdminEditor';

export default function AdminEditObjectPage({ params }: { params: { id: string } }) {
  return <ObjectAdminEditor id={decodeURIComponent(params.id)} />;
}
