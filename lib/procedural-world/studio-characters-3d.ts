import * as THREE from 'three';

export type Studio3DArchetype =
  | 'vt-director-chibi'
  | 'vt-robot-camera'
  | 'vt-fox-creator'
  | 'vt-clapper-play';

export interface Studio3DCharacterRig {
  root: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  mouth?: THREE.Mesh;
  tail?: THREE.Group;
  clapperTop?: THREE.Group;
}

function makeMat(color: number, roughness = 0.45, metalness = 0.1, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildStudio3DCharacter(archetype: Studio3DArchetype): Studio3DCharacterRig {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const leftArm = new THREE.Group();
  const leftForearm = new THREE.Group();
  const rightArm = new THREE.Group();
  const rightForearm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();

  torso.position.set(0, 0.05, 0);
  head.position.set(0, 0.62, 0);
  root.add(torso);
  torso.add(head);

  const goldMat = makeMat(0xe6b94d, 0.3, 0.55);
  const goldGlowMat = makeMat(0xf6d365, 0.2, 0.2, 0xf6d365, 0.85);
  const charcoalMat = makeMat(0x2b2e38, 0.55, 0.15);
  const charcoalDarkMat = makeMat(0x1a1c24, 0.6, 0.15);
  const creamMat = makeMat(0xf7f1e1, 0.5, 0.05);
  const blackEyeMat = makeMat(0x151210, 0.2, 0.1);
  const whiteMat = makeMat(0xffffff, 0.3, 0.05);

  let mouth: THREE.Mesh | undefined;
  let tail: THREE.Group | undefined;
  let clapperTop: THREE.Group | undefined;

  if (archetype === 'vt-director-chibi') {
    const skinMat = makeMat(0xf4c5a3, 0.55, 0.02);
    const hairMat = makeMat(0x6b422b, 0.65, 0.05);

    // Torso (Hoodie)
    addPart(torso, new THREE.CapsuleGeometry(0.24, 0.26, 8, 16), charcoalMat, [0, 0.14, 0]);
    addPart(torso, new THREE.CylinderGeometry(0.25, 0.26, 0.08, 16), goldMat, [0, -0.02, 0]);
    addPart(torso, new THREE.BoxGeometry(0.03, 0.34, 0.04), goldGlowMat, [0, 0.15, 0.23]);

    // Head
    addPart(head, new THREE.SphereGeometry(0.32, 24, 24), skinMat, [0, 0.24, 0]);
    // Ears
    addPart(head, new THREE.SphereGeometry(0.075, 12, 12), skinMat, [-0.31, 0.2, 0]);
    addPart(head, new THREE.SphereGeometry(0.075, 12, 12), skinMat, [0.31, 0.2, 0]);
    // Hair bangs
    addPart(head, new THREE.SphereGeometry(0.31, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.45), hairMat, [0, 0.27, 0.02], [-0.25, 0, 0]);
    // Eyes
    addPart(head, new THREE.SphereGeometry(0.045, 12, 12), blackEyeMat, [-0.11, 0.23, 0.29], [0, 0, 0], [0.85, 1.15, 0.6]);
    addPart(head, new THREE.SphereGeometry(0.045, 12, 12), blackEyeMat, [0.11, 0.23, 0.29], [0, 0, 0], [0.85, 1.15, 0.6]);
    addPart(head, new THREE.SphereGeometry(0.015, 8, 8), whiteMat, [-0.12, 0.25, 0.32]);
    addPart(head, new THREE.SphereGeometry(0.015, 8, 8), whiteMat, [0.1, 0.25, 0.32]);
    // Mouth
    mouth = addPart(head, new THREE.CapsuleGeometry(0.02, 0.06, 4, 8), makeMat(0x8a2e2e, 0.4, 0), [0, 0.11, 0.3], [0, 0, Math.PI / 2]);

    // Cap
    addPart(head, new THREE.SphereGeometry(0.335, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), charcoalDarkMat, [0, 0.3, 0], [-0.18, 0, 0]);
    addPart(head, new THREE.CylinderGeometry(0.24, 0.28, 0.04, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9), charcoalMat, [0.06, 0.31, 0.24], [0.15, 0.2, -0.05]);

    // Headphones over cap
    addPart(head, new THREE.TorusGeometry(0.36, 0.035, 10, 24, Math.PI), goldMat, [0, 0.26, 0]);
    addPart(head, new THREE.CylinderGeometry(0.09, 0.09, 0.07, 16), goldMat, [-0.36, 0.24, 0], [0, 0, Math.PI / 2]);
    addPart(head, new THREE.CylinderGeometry(0.09, 0.09, 0.07, 16), goldMat, [0.36, 0.24, 0], [0, 0, Math.PI / 2]);

    // Arms + Megaphone
    leftArm.position.set(-0.27, 0.32, 0);
    rightArm.position.set(0.27, 0.32, 0);
    addPart(leftArm, new THREE.CapsuleGeometry(0.065, 0.16, 6, 12), charcoalMat, [0, -0.1, 0]);
    leftForearm.position.set(0, -0.2, 0);
    addPart(leftForearm, new THREE.CapsuleGeometry(0.058, 0.14, 6, 12), charcoalMat, [0, -0.08, 0]);
    addPart(leftForearm, new THREE.SphereGeometry(0.06, 12, 12), skinMat, [0, -0.2, 0]);
    leftArm.add(leftForearm);

    addPart(rightArm, new THREE.CapsuleGeometry(0.065, 0.16, 6, 12), charcoalMat, [0, -0.1, 0]);
    rightForearm.position.set(0, -0.2, 0);
    addPart(rightForearm, new THREE.CapsuleGeometry(0.058, 0.14, 6, 12), charcoalMat, [0, -0.08, 0]);
    addPart(rightForearm, new THREE.SphereGeometry(0.06, 12, 12), skinMat, [0, -0.2, 0]);
    // Megaphone in right hand
    addPart(rightForearm, new THREE.ConeGeometry(0.14, 0.28, 16), creamMat, [0.14, -0.22, 0.08], [0, 0, -Math.PI * 0.45]);
    addPart(rightForearm, new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12), goldMat, [0.02, -0.22, 0.08], [0, 0, -Math.PI * 0.45]);
    rightArm.add(rightForearm);

    // Legs + Sneakers
    leftLeg.position.set(-0.11, -0.05, 0);
    rightLeg.position.set(0.11, -0.05, 0);
    addPart(leftLeg, new THREE.CapsuleGeometry(0.075, 0.2, 6, 12), charcoalDarkMat, [0, -0.15, 0]);
    addPart(leftLeg, new THREE.BoxGeometry(0.15, 0.09, 0.22), goldMat, [0, -0.32, 0.04]);
    addPart(leftLeg, new THREE.BoxGeometry(0.155, 0.035, 0.23), creamMat, [0, -0.36, 0.04]);
    addPart(rightLeg, new THREE.CapsuleGeometry(0.075, 0.2, 6, 12), charcoalDarkMat, [0, -0.15, 0]);
    addPart(rightLeg, new THREE.BoxGeometry(0.15, 0.09, 0.22), goldMat, [0, -0.32, 0.04]);
    addPart(rightLeg, new THREE.BoxGeometry(0.155, 0.035, 0.23), creamMat, [0, -0.36, 0.04]);
  } else if (archetype === 'vt-robot-camera') {
    const metalMat = makeMat(0x3a3e4c, 0.35, 0.65);

    // Torso
    addPart(torso, new THREE.BoxGeometry(0.46, 0.44, 0.32), metalMat, [0, 0.16, 0]);
    addPart(torso, new THREE.BoxGeometry(0.28, 0.16, 0.05), goldMat, [0, 0.22, 0.17]);
    addPart(torso, new THREE.SphereGeometry(0.09, 14, 14), goldMat, [-0.28, 0.32, 0]);
    addPart(torso, new THREE.SphereGeometry(0.09, 14, 14), goldMat, [0.28, 0.32, 0]);

    // Head Helmet
    addPart(head, new THREE.BoxGeometry(0.64, 0.52, 0.44), metalMat, [0, 0.26, 0]);
    addPart(head, new THREE.BoxGeometry(0.48, 0.32, 0.06), charcoalDarkMat, [0, 0.24, 0.22]);
    // Top camera lens + antennas
    addPart(head, new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16), charcoalDarkMat, [0, 0.54, 0.14], [Math.PI / 2, 0, 0]);
    addPart(head, new THREE.SphereGeometry(0.05, 12, 12), makeMat(0x38bdf8, 0.2, 0.4, 0x38bdf8, 0.5), [0, 0.54, 0.18]);
    addPart(head, new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), metalMat, [0, 0.62, 0]);
    addPart(head, new THREE.SphereGeometry(0.045, 10, 10), goldGlowMat, [0, 0.72, 0]);
    addPart(head, new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), metalMat, [0.34, 0.46, 0], [0, 0, -0.15]);
    addPart(head, new THREE.SphereGeometry(0.04, 10, 10), goldGlowMat, [0.36, 0.58, 0]);

    // Glowing gold eyes + mouth
    addPart(head, new THREE.CapsuleGeometry(0.04, 0.06, 6, 12), goldGlowMat, [-0.11, 0.26, 0.25]);
    addPart(head, new THREE.CapsuleGeometry(0.04, 0.06, 6, 12), goldGlowMat, [0.11, 0.26, 0.25]);
    mouth = addPart(head, new THREE.CapsuleGeometry(0.018, 0.07, 4, 8), goldGlowMat, [0, 0.15, 0.25], [0, 0, Math.PI / 2]);

    // Arms & Legs
    leftArm.position.set(-0.3, 0.32, 0);
    rightArm.position.set(0.3, 0.32, 0);
    addPart(leftArm, new THREE.CapsuleGeometry(0.06, 0.16, 6, 12), metalMat, [0, -0.1, 0]);
    leftForearm.position.set(0, -0.2, 0);
    addPart(leftForearm, new THREE.CapsuleGeometry(0.055, 0.14, 6, 12), charcoalDarkMat, [0, -0.08, 0]);
    leftArm.add(leftForearm);

    addPart(rightArm, new THREE.CapsuleGeometry(0.06, 0.16, 6, 12), metalMat, [0, -0.1, 0]);
    rightForearm.position.set(0, -0.2, 0);
    addPart(rightForearm, new THREE.CapsuleGeometry(0.055, 0.14, 6, 12), charcoalDarkMat, [0, -0.08, 0]);
    rightArm.add(rightForearm);

    leftLeg.position.set(-0.12, -0.06, 0);
    rightLeg.position.set(0.12, -0.06, 0);
    addPart(leftLeg, new THREE.CapsuleGeometry(0.07, 0.18, 6, 12), metalMat, [0, -0.14, 0]);
    addPart(leftLeg, new THREE.BoxGeometry(0.15, 0.09, 0.22), charcoalMat, [0, -0.3, 0.04]);
    addPart(leftLeg, new THREE.BoxGeometry(0.155, 0.035, 0.23), goldMat, [0, -0.34, 0.04]);
    addPart(rightLeg, new THREE.CapsuleGeometry(0.07, 0.18, 6, 12), metalMat, [0, -0.14, 0]);
    addPart(rightLeg, new THREE.BoxGeometry(0.15, 0.09, 0.22), charcoalMat, [0, -0.3, 0.04]);
    addPart(rightLeg, new THREE.BoxGeometry(0.155, 0.035, 0.23), goldMat, [0, -0.34, 0.04]);
  } else if (archetype === 'vt-fox-creator') {
    const foxMat = makeMat(0xe58a3c, 0.6, 0.02);

    // Torso (Hoodie)
    addPart(torso, new THREE.CapsuleGeometry(0.23, 0.25, 8, 16), charcoalMat, [0, 0.14, 0]);
    addPart(torso, new THREE.CylinderGeometry(0.24, 0.25, 0.07, 16), goldMat, [0, -0.02, 0]);

    // Fluffy Tail
    tail = new THREE.Group();
    tail.position.set(0.2, 0.02, -0.18);
    addPart(tail, new THREE.CapsuleGeometry(0.09, 0.26, 8, 12), foxMat, [0.12, 0.14, -0.05], [0, 0, -0.6]);
    addPart(tail, new THREE.SphereGeometry(0.095, 12, 12), creamMat, [0.24, 0.26, -0.05]);
    torso.add(tail);

    // Head inside hood
    addPart(head, new THREE.SphereGeometry(0.35, 22, 22), charcoalDarkMat, [0, 0.25, -0.03]);
    addPart(head, new THREE.SphereGeometry(0.31, 22, 22), foxMat, [0, 0.25, 0.03]);
    addPart(head, new THREE.SphereGeometry(0.24, 18, 16), creamMat, [0, 0.16, 0.14], [0, 0, 0], [1.1, 0.72, 0.85]);
    // Fox ears
    addPart(head, new THREE.ConeGeometry(0.11, 0.26, 12), foxMat, [-0.22, 0.56, 0], [0, 0, 0.2]);
    addPart(head, new THREE.ConeGeometry(0.11, 0.26, 12), foxMat, [0.22, 0.56, 0], [0, 0, -0.2]);
    // Eyes + Nose + Mouth
    addPart(head, new THREE.SphereGeometry(0.042, 12, 12), blackEyeMat, [-0.11, 0.25, 0.3]);
    addPart(head, new THREE.SphereGeometry(0.042, 12, 12), blackEyeMat, [0.11, 0.25, 0.3]);
    addPart(head, new THREE.SphereGeometry(0.015, 8, 8), whiteMat, [-0.12, 0.27, 0.33]);
    addPart(head, new THREE.SphereGeometry(0.015, 8, 8), whiteMat, [0.1, 0.27, 0.33]);
    addPart(head, new THREE.SphereGeometry(0.035, 10, 10), blackEyeMat, [0, 0.17, 0.34]);
    mouth = addPart(head, new THREE.CapsuleGeometry(0.018, 0.05, 4, 8), makeMat(0x4a251b, 0.4, 0), [0, 0.1, 0.33], [0, 0, Math.PI / 2]);

    // Headphones + Mic
    addPart(head, new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16), goldMat, [-0.36, 0.24, 0.02], [0, 0, Math.PI / 2]);
    addPart(head, new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16), goldMat, [0.36, 0.24, 0.02], [0, 0, Math.PI / 2]);

    // Arms & Legs
    leftArm.position.set(-0.26, 0.3, 0);
    rightArm.position.set(0.26, 0.3, 0);
    addPart(leftArm, new THREE.CapsuleGeometry(0.06, 0.16, 6, 12), charcoalMat, [0, -0.1, 0]);
    leftForearm.position.set(0, -0.18, 0);
    addPart(leftForearm, new THREE.SphereGeometry(0.055, 10, 10), foxMat, [0, -0.1, 0]);
    leftArm.add(leftForearm);

    addPart(rightArm, new THREE.CapsuleGeometry(0.06, 0.16, 6, 12), charcoalMat, [0, -0.1, 0]);
    rightForearm.position.set(0, -0.18, 0);
    addPart(rightForearm, new THREE.SphereGeometry(0.055, 10, 10), foxMat, [0, -0.1, 0]);
    rightArm.add(rightForearm);

    leftLeg.position.set(-0.1, -0.05, 0);
    rightLeg.position.set(0.1, -0.05, 0);
    addPart(leftLeg, new THREE.CapsuleGeometry(0.07, 0.18, 6, 12), charcoalDarkMat, [0, -0.14, 0]);
    addPart(leftLeg, new THREE.BoxGeometry(0.14, 0.08, 0.2), goldMat, [0, -0.3, 0.04]);
    addPart(leftLeg, new THREE.BoxGeometry(0.145, 0.03, 0.21), creamMat, [0, -0.34, 0.04]);
    addPart(rightLeg, new THREE.CapsuleGeometry(0.07, 0.18, 6, 12), charcoalDarkMat, [0, -0.14, 0]);
    addPart(rightLeg, new THREE.BoxGeometry(0.14, 0.08, 0.2), goldMat, [0, -0.3, 0.04]);
    addPart(rightLeg, new THREE.BoxGeometry(0.145, 0.03, 0.21), creamMat, [0, -0.34, 0.04]);
  } else {
    // vt-clapper-play
    head.position.set(0, 0.18, 0);
    addPart(torso, new THREE.BoxGeometry(0.68, 0.56, 0.22), charcoalMat, [0, 0.2, 0]);
    addPart(torso, new THREE.BoxGeometry(0.68, 0.1, 0.23), charcoalDarkMat, [0, 0.44, 0]);
    // Top clapper arm
    clapperTop = new THREE.Group();
    clapperTop.position.set(-0.34, 0.5, 0);
    addPart(clapperTop, new THREE.BoxGeometry(0.68, 0.1, 0.22), charcoalMat, [0.34, 0.05, 0]);
    for (let i = 0; i < 4; i++) {
      addPart(clapperTop, new THREE.BoxGeometry(0.08, 0.105, 0.225), goldMat, [0.1 + i * 0.16, 0.05, 0], [0, 0, -0.35]);
    }
    torso.add(clapperTop);

    // Eyes + Play Button
    addPart(torso, new THREE.SphereGeometry(0.075, 16, 16), whiteMat, [-0.16, 0.24, 0.11], [0, 0, 0], [0.85, 1.15, 0.4]);
    addPart(torso, new THREE.SphereGeometry(0.075, 16, 16), whiteMat, [0.16, 0.24, 0.11], [0, 0, 0], [0.85, 1.15, 0.4]);
    addPart(torso, new THREE.SphereGeometry(0.038, 12, 12), blackEyeMat, [-0.15, 0.24, 0.14]);
    addPart(torso, new THREE.SphereGeometry(0.038, 12, 12), blackEyeMat, [0.15, 0.24, 0.14]);
    addPart(torso, new THREE.ConeGeometry(0.11, 0.18, 3), goldGlowMat, [0, 0.12, 0.13], [0, 0, -Math.PI / 2]);

    // Arms with white gloves
    leftArm.position.set(-0.36, 0.24, 0);
    rightArm.position.set(0.36, 0.24, 0);
    addPart(leftArm, new THREE.CapsuleGeometry(0.045, 0.16, 6, 12), charcoalDarkMat, [0, -0.1, 0]);
    leftForearm.position.set(0, -0.18, 0);
    addPart(leftForearm, new THREE.SphereGeometry(0.075, 12, 12), creamMat, [0, -0.08, 0]);
    leftArm.add(leftForearm);

    addPart(rightArm, new THREE.CapsuleGeometry(0.045, 0.16, 6, 12), charcoalDarkMat, [0, -0.1, 0]);
    rightForearm.position.set(0, -0.18, 0);
    addPart(rightForearm, new THREE.SphereGeometry(0.075, 12, 12), creamMat, [0, -0.08, 0]);
    rightArm.add(rightForearm);

    // Legs + Sneakers
    leftLeg.position.set(-0.14, -0.06, 0);
    rightLeg.position.set(0.14, -0.06, 0);
    addPart(leftLeg, new THREE.CapsuleGeometry(0.05, 0.18, 6, 12), charcoalDarkMat, [0, -0.14, 0]);
    addPart(leftLeg, new THREE.BoxGeometry(0.14, 0.08, 0.2), charcoalDarkMat, [0, -0.3, 0.04]);
    addPart(leftLeg, new THREE.BoxGeometry(0.145, 0.03, 0.21), creamMat, [0, -0.34, 0.04]);
    addPart(rightLeg, new THREE.CapsuleGeometry(0.05, 0.18, 6, 12), charcoalDarkMat, [0, -0.14, 0]);
    addPart(rightLeg, new THREE.BoxGeometry(0.14, 0.08, 0.2), charcoalDarkMat, [0, -0.3, 0.04]);
    addPart(rightLeg, new THREE.BoxGeometry(0.145, 0.03, 0.21), creamMat, [0, -0.34, 0.04]);
  }

  torso.add(leftArm);
  torso.add(rightArm);
  torso.add(leftLeg);
  torso.add(rightLeg);

  return {
    root,
    head,
    torso,
    leftArm,
    leftForearm,
    rightArm,
    rightForearm,
    leftLeg,
    rightLeg,
    mouth,
    tail,
    clapperTop,
  };
}
