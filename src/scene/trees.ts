import * as THREE from 'three';

export interface Arvore {
  x: number;
  z: number;
  altura: number;
  copa: number;
}

/**
 * Árvores com 2 InstancedMesh (tronco + copa). Centenas de árvores
 * custam só 2 draw calls.
 */
export function criarArvores(arvores: Arvore[], sombras: boolean): THREE.Group {
  const g = new THREE.Group();
  const tronco = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1, 6).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 1 }),
    arvores.length,
  );
  const copa = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }),
    arvores.length,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const verdes = ['#4f7d3a', '#5e8c3f', '#3f6e35', '#6a9446', '#58803c'].map((c) => new THREE.Color(c));
  arvores.forEach((a, i) => {
    const hTronco = a.altura * 0.45;
    m.compose(new THREE.Vector3(a.x, 0, a.z), q, new THREE.Vector3(1, hTronco, 1));
    tronco.setMatrixAt(i, m);
    m.compose(
      new THREE.Vector3(a.x, hTronco + a.copa * 0.7, a.z),
      q,
      new THREE.Vector3(a.copa, a.copa * 0.85, a.copa),
    );
    copa.setMatrixAt(i, m);
    copa.setColorAt(i, verdes[i % verdes.length]);
  });
  tronco.castShadow = copa.castShadow = sombras;
  copa.receiveShadow = sombras;
  g.add(tronco, copa);
  return g;
}
