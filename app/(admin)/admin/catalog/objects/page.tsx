import { CatalogSectionView } from '@/components/admin/catalog/CatalogSectionView';

export default function AdminCatalogObjectsPage() {
  return (
    <CatalogSectionView
      collection="procedural_objects"
      title="Catálogo v8.0 — Objetos 2D & 3D"
      subtitle="Gerencie objetos procedurais, modelos GLTF/GLB e recortes."
    />
  );
}
