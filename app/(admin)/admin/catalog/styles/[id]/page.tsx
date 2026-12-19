import { StyleAdminEditor } from '@/components/admin/studio/editors/StyleAdminEditor';

export default function AdminEditStylePage({ params }: { params: { id: string } }) {
  return <StyleAdminEditor id={decodeURIComponent(params.id)} />;
}
