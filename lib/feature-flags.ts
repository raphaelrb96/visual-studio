/**
 * Feature Flags do Visual Studio
 *
 * `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS`:
 * Arquiva e oculta da interface os módulos experimentais de Mundos/Cenários, Personagens e Objetos 2D/3D,
 * preservando 100% da estrutura, motores, rotas, APIs e coleções no código para reativação futura.
 */
export const SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS = false;

export const ARCHIVED_PROCEDURAL_EFFECT_IDS = new Set<string>([
  'stage-2d-character-story',
  'stage-3d-world-camera',
]);
