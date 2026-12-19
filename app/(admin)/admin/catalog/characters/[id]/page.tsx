import { CharacterAdminEditor } from '@/components/admin/studio/editors/CharacterAdminEditor';

export default function AdminEditCharacterPage({ params }: { params: { id: string } }) {
  return <CharacterAdminEditor id={decodeURIComponent(params.id)} />;
}
