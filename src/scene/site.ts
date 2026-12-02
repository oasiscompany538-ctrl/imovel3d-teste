import * as THREE from 'three';
import { LARGURA, PROFUNDIDADE } from './constants';
import { criarRandom } from './random';
import { criarArvores, type Arvore } from './trees';

/** Limites do terreno do empreendimento (metros). */
export const LOTE = { xMin: -35, xMax: 35, zMin: -40, zMax: 40 };
export const RUA_LARGURA = 12;

function plano(w: number, d: number, cor: string, y: number, x = 0, z = 0, rough = 0.95): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: cor, roughness: rough }),
  );
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

/**
 * Terreno: gramado, calçadas, ruas, piscina, deck, quiosque gourmet,
 * playground simplificado e paisagismo.
 */
export function criarTerreno(): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.BoxGeometry(1, 1, 1);

  // chão da cidade (grande, recebe sombra)
  g.add(plano(3000, 3000, '#8c8a7f', -0.05));
  // terreno do condomínio
  const lw = LOTE.xMax - LOTE.xMin;
  const ld = LOTE.zMax - LOTE.zMin;
  g.add(plano(lw, ld, '#7fa35a', 0.0));
  // ruas ao redor do lote
  const asfalto = '#4a4c50';
  g.add(plano(RUA_LARGURA, 3000, asfalto, 0.01, LOTE.xMax + RUA_LARGURA / 2 + 2));
  g.add(plano(RUA_LARGURA, 3000, asfalto, 0.01, LOTE.xMin - RUA_LARGURA / 2 - 2));
  g.add(plano(3000, RUA_LARGURA, asfalto, 0.012, 0, LOTE.zMax + RUA_LARGURA / 2 + 2));
  g.add(plano(3000, RUA_LARGURA, asfalto, 0.012, 0, LOTE.zMin - RUA_LARGURA / 2 - 2));

  // piso em volta da torre e acesso
  g.add(plano(LARGURA + 12, PROFUNDIDADE + 10, '#d9d2c3', 0.02));
  g.add(plano(7, 15, '#d9d2c3', 0.02, 0, PROFUNDIDADE / 2 + 11));
  g.add(plano(6, 16, '#bdb6a8', 0.021, 22, 32)); // rampa da garagem

  // ---------- Área de lazer ao norte (onde bate mais sol no hemisfério sul) ----------
  const deck = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#b08a62', roughness: 0.8 }));
  deck.scale.set(30, 0.2, 14);
  deck.position.set(-2, 0.1, -28);
  deck.receiveShadow = true;
  g.add(deck);
  const borda = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.6 }));
  borda.scale.set(18, 0.3, 8);
  borda.position.set(-4, 0.15, -28);
  borda.receiveShadow = true;
  g.add(borda);
  const agua = new THREE.Mesh(
    new THREE.PlaneGeometry(16.6, 6.6).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#2fa6c9', roughness: 0.05, metalness: 0.3 }),
  );
  agua.position.set(-4, 0.31, -28);
  agua.receiveShadow = true;
  g.add(agua);

  // espreguiçadeiras
  const esp = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: '#f4f1ea' }), 6);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 6; i++) {
    m.compose(new THREE.Vector3(-11 + i * 3, 0.45, -22.8), new THREE.Quaternion(), new THREE.Vector3(0.8, 0.3, 2));
    esp.setMatrixAt(i, m);
  }
  esp.castShadow = true;
  g.add(esp);

  // quiosque gourmet com pergolado
  const quiosque = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#e6dccb' }));
  quiosque.scale.set(6, 3, 5);
  quiosque.position.set(14, 1.5, -29);
  quiosque.castShadow = quiosque.receiveShadow = true;
  g.add(quiosque);
  const telhado = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#7b5a3e' }));
  telhado.scale.set(8, 0.3, 7);
  telhado.position.set(14, 3.15, -29);
  telhado.castShadow = true;
  g.add(telhado);

  // playground (piso emborrachado + brinquedo)
  g.add(plano(10, 8, '#d0674a', 0.03, -24, 26));
  const brinquedo = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#f2c14e' }));
  brinquedo.scale.set(3, 2.5, 3);
  brinquedo.position.set(-24, 1.25, 26);
  brinquedo.castShadow = true;
  g.add(brinquedo);

  // cerca viva no perímetro
  const cerca = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: '#3f6b33', roughness: 1 }), 4);
  const pos: [number, number, number, number][] = [
    [0, LOTE.zMin + 0.6, lw, 1.2],
    [-0, LOTE.zMax - 0.6, lw, 1.2],
    [LOTE.xMin + 0.6, 0, 1.2, ld],
    [LOTE.xMax - 0.6, 0, 1.2, ld],
  ];
  pos.forEach(([x, z, sx, sz], i) => {
    m.compose(new THREE.Vector3(x, 0.8, z), new THREE.Quaternion(), new THREE.Vector3(sx, 1.6, sz));
    cerca.setMatrixAt(i, m);
  });
  cerca.castShadow = cerca.receiveShadow = true;
  g.add(cerca);

  // árvores do condomínio (com sombra)
  const r = criarRandom(42);
  const arvores: Arvore[] = [];
  for (let i = 0; i < 34; i++) {
    const lado = i % 4;
    const t = r.range(-1, 1);
    let x = 0, z = 0;
    if (lado === 0) { x = t * 31; z = LOTE.zMax - 4; }
    if (lado === 1) { x = t * 31; z = LOTE.zMin + 4; }
    if (lado === 2) { x = LOTE.xMin + 4; z = t * 34; }
    if (lado === 3) { x = LOTE.xMax - 4; z = t * 34; }
    // não colocar árvore na entrada nem na rampa
    if (lado === 0 && (Math.abs(x) < 6 || Math.abs(x - 22) < 5)) continue;
    arvores.push({ x, z, altura: r.range(6, 10), copa: r.range(2, 3.2) });
  }
  g.add(criarArvores(arvores, true));
  return g;
}
