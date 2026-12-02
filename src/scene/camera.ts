import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ALTURA_COBERTURA } from './constants';
import type { PontoDeVista } from './building';

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface Transicao {
  dePos: THREE.Vector3;
  deAlvo: THREE.Vector3;
  paraPos: THREE.Vector3;
  paraAlvo: THREE.Vector3;
  t: number;
  duracao: number;
  aoTerminar?: () => void;
}

/**
 * Controla a câmera em dois modos:
 *  - orbital: OrbitControls com limites (não passa sob o chão, não se afasta demais);
 *  - vista: câmera parada na varanda; arrastar gira o olhar (±70° / ±25°).
 * A troca entre modos é uma interpolação suave de posição e alvo.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  modo: 'orbital' | 'vista' | 'transicao' = 'orbital';
  onChange: () => void = () => {};

  private transicao: Transicao | null = null;
  private orbitalSalvo = { pos: new THREE.Vector3(), alvo: new THREE.Vector3() };
  private vista: PontoDeVista | null = null;
  private yaw = 0;
  private pitch = 0;
  private arrastando: { x: number; y: number; yaw: number; pitch: number } | null = null;

  constructor(dom: HTMLElement, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.5, 4000);
    this.camera.position.set(95, 55, 105);
    this.ajustarAspecto(aspect);

    const c = new OrbitControls(this.camera, dom);
    c.target.set(0, 22, 0);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.minDistance = 30;
    c.maxDistance = 320;
    c.maxPolarAngle = Math.PI / 2 - 0.06; // nunca abaixo do horizonte
    c.minPolarAngle = 0.15;
    c.screenSpacePanning = true;
    c.addEventListener('change', () => {
      // limita o alvo a uma região próxima do prédio
      const t = c.target;
      t.y = THREE.MathUtils.clamp(t.y, 2, ALTURA_COBERTURA);
      const r = Math.hypot(t.x, t.z);
      if (r > 60) {
        t.x *= 60 / r;
        t.z *= 60 / r;
      }
      if (this.camera.position.y < 1.5) this.camera.position.y = 1.5;
      this.onChange();
    });
    c.update();
    this.controls = c;

    dom.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
  }

  /**
   * Em tela "em pé" (celular) aumentamos o campo de visão vertical em vez de
   * afastar a câmera: assim a torre cabe sem que prédios vizinhos entrem na frente.
   */
  ajustarAspecto(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = aspect >= 1 ? 45 : Math.min(66, 45 / Math.pow(aspect, 0.55));
    this.camera.updateProjectionMatrix();
  }

  get emTransicao(): boolean {
    return this.transicao !== null;
  }

  /** Centraliza a órbita na altura de um andar, mantendo o ângulo atual. */
  focarAltura(y: number): void {
    if (this.modo !== 'orbital') return;
    const alvo = new THREE.Vector3(this.controls.target.x, y, this.controls.target.z);
    const desloc = alvo.clone().sub(this.controls.target);
    this.animar(this.camera.position.clone().add(desloc), alvo, 0.9);
  }

  entrarVista(pv: PontoDeVista, aoTerminar?: () => void): void {
    const jaNaVista = this.modo === 'vista';
    if (this.modo === 'orbital') {
      this.orbitalSalvo.pos.copy(this.camera.position);
      this.orbitalSalvo.alvo.copy(this.controls.target);
    }
    this.vista = pv;
    this.yaw = 0;
    this.pitch = 0;
    this.controls.enabled = false;
    this.modo = 'transicao';
    this.camera.near = 0.1;
    this.camera.updateProjectionMatrix();
    const alvo = pv.posicao.clone().add(pv.direcao.clone().multiplyScalar(10));
    this.animar(pv.posicao.clone(), alvo, jaNaVista ? 1.0 : 1.8, () => {
      this.modo = 'vista';
      aoTerminar?.();
    });
  }

  sairVista(aoTerminar?: () => void): void {
    if (this.modo === 'orbital') return;
    this.modo = 'transicao';
    this.animar(this.orbitalSalvo.pos.clone(), this.orbitalSalvo.alvo.clone(), 1.6, () => {
      this.modo = 'orbital';
      this.vista = null;
      this.camera.near = 0.5;
      this.camera.updateProjectionMatrix();
      this.controls.enabled = true;
      this.controls.update();
      aoTerminar?.();
    });
  }

  private animar(pos: THREE.Vector3, alvo: THREE.Vector3, duracao: number, aoTerminar?: () => void) {
    const alvoAtual = this.modo === 'orbital' ? this.controls.target.clone() : this.alvoAtual();
    this.transicao = {
      dePos: this.camera.position.clone(),
      deAlvo: alvoAtual,
      paraPos: pos,
      paraAlvo: alvo,
      t: 0,
      duracao,
      aoTerminar,
    };
  }

  private alvoAtual(): THREE.Vector3 {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return this.camera.position.clone().add(d.multiplyScalar(10));
  }

  /** Retorna true se algo mudou e é preciso redesenhar. */
  update(dt: number): boolean {
    if (this.transicao) {
      const tr = this.transicao;
      tr.t = Math.min(1, tr.t + dt / tr.duracao);
      const k = ease(tr.t);
      this.camera.position.lerpVectors(tr.dePos, tr.paraPos, k);
      const alvo = new THREE.Vector3().lerpVectors(tr.deAlvo, tr.paraAlvo, k);
      this.camera.lookAt(alvo);
      if (this.controls.enabled) this.controls.target.copy(alvo);
      if (tr.t >= 1) {
        this.transicao = null;
        if (this.modo === 'orbital') this.controls.target.copy(tr.paraAlvo);
        tr.aoTerminar?.();
      }
      return true;
    }
    if (this.modo === 'orbital') {
      return this.controls.update(); // amortecimento (damping) da órbita
    }
    return false;
  }

  // ---------- olhar ao redor no modo vista ----------
  private onDown = (e: PointerEvent) => {
    if (this.modo !== 'vista') return;
    this.arrastando = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch };
  };
  private onMove = (e: PointerEvent) => {
    if (!this.arrastando || this.modo !== 'vista' || !this.vista) return;
    const s = 0.25 * (Math.PI / 180);
    this.yaw = THREE.MathUtils.clamp(this.arrastando.yaw + (e.clientX - this.arrastando.x) * s, -1.2, 1.2);
    this.pitch = THREE.MathUtils.clamp(this.arrastando.pitch + (e.clientY - this.arrastando.y) * s, -0.45, 0.45);
    const dir = this.vista.direcao.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    dir.y += Math.tan(this.pitch);
    this.camera.lookAt(this.camera.position.clone().add(dir));
    this.onChange();
  };
  private onUp = () => {
    this.arrastando = null;
  };
}
