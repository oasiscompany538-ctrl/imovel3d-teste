import * as THREE from 'three';

interface OpcoesPicking {
  dom: HTMLElement;
  camera: THREE.Camera;
  alvos: THREE.Object3D[];
  ativo: () => boolean;
  onHover: (andar: number | null, e: PointerEvent | null) => void;
  onClick: (andar: number) => void;
}

/**
 * Raycast apenas contra 15 caixas invisíveis (uma por andar), e não contra
 * a geometria completa do prédio: é muito mais barato e o resultado é o mesmo.
 * Um clique só conta se o ponteiro não "arrastou" (senão era um giro de câmera).
 */
export function configurarPicking(o: OpcoesPicking): void {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let inicio: { x: number; y: number } | null = null;
  let hoverAtual: number | null = null;

  const andarSob = (e: PointerEvent): number | null => {
    const r = o.dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, o.camera);
    const hit = ray.intersectObjects(o.alvos, false)[0];
    return hit ? (hit.object.userData.andar as number) : null;
  };

  const setHover = (a: number | null, e: PointerEvent | null) => {
    if (a === hoverAtual) {
      if (a !== null) o.onHover(a, e); // atualiza posição da etiqueta
      return;
    }
    hoverAtual = a;
    o.dom.style.cursor = a !== null ? 'pointer' : '';
    o.onHover(a, e);
  };

  o.dom.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0 || !o.ativo()) {
      if (hoverAtual !== null && e.buttons === 0) setHover(null, null);
      return;
    }
    setHover(andarSob(e), e);
  });
  o.dom.addEventListener('pointerleave', () => setHover(null, null));
  o.dom.addEventListener('pointerdown', (e) => {
    inicio = { x: e.clientX, y: e.clientY };
  });
  o.dom.addEventListener('pointerup', (e) => {
    if (!inicio || !o.ativo()) return;
    const moveu = Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 6;
    inicio = null;
    if (moveu) return;
    const a = andarSob(e);
    if (a !== null) o.onClick(a);
  });
}
