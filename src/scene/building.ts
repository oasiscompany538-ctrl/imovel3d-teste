import * as THREE from 'three';
import type { Final } from '../data/types';
import {
  ANDARES, ALTURA_COBERTURA, ALTURA_OLHOS, CORES, FINAIS, LAJE, LARGURA, PE_DIREITO,
  PROFUNDIDADE, TERREO_ALTURA, VARANDA_LARG, VARANDA_PROF, baseAndar, geometriaUnidade,
} from './constants';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

function setInst(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  mesh.setMatrixAt(i, _m);
}

/** Índice da unidade dentro dos InstancedMesh (0..59). */
export const idxUnidade = (andar: number, final: Final) => (andar - 1) * 4 + (final - 1);

export interface PontoDeVista {
  posicao: THREE.Vector3;
  direcao: THREE.Vector3;
}

/**
 * Torre procedural. Tudo que se repete (painéis de fachada, janelas,
 * varandas, lajes) usa InstancedMesh: um único "draw call" desenha
 * dezenas ou centenas de cópias, o que é essencial no celular.
 */
export class Building {
  readonly group = new THREE.Group();
  /** Volumes invisíveis, um por andar, usados só para o raycast (mouse/toque). */
  readonly pickers: THREE.Mesh[] = [];

  private paineis: THREE.InstancedMesh; // 2 por unidade (fachada principal + lateral)
  private vidroAceso: THREE.InstancedMesh;
  private vidroApagado: THREE.InstancedMesh;
  private hoverBox: THREE.Mesh;
  private selBox: THREE.LineSegments;
  private unidadeBox: THREE.LineSegments;
  private vidroAcesoMat: THREE.MeshStandardMaterial;

  constructor() {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const concreto = new THREE.MeshStandardMaterial({ color: CORES.concreto, roughness: 0.85 });
    const estrutura = new THREE.MeshStandardMaterial({ color: CORES.estrutura, roughness: 0.7 });

    // ---------- Núcleo (volume interno que evita frestas) ----------
    const alturaTorre = ALTURA_COBERTURA - TERREO_ALTURA;
    const nucleo = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9 }));
    nucleo.scale.set(LARGURA - 0.6, alturaTorre, PROFUNDIDADE - 0.6);
    nucleo.position.set(0, TERREO_ALTURA + alturaTorre / 2, 0);
    nucleo.castShadow = true;
    nucleo.receiveShadow = true;
    this.group.add(nucleo);

    // ---------- Lajes (bordas salientes em cada pavimento) ----------
    const lajes = new THREE.InstancedMesh(box, estrutura, ANDARES + 1);
    for (let n = 1; n <= ANDARES + 1; n++) {
      setInst(lajes, n - 1, 0, baseAndar(n) + LAJE / 2, 0, LARGURA + 0.5, LAJE, PROFUNDIDADE + 0.5);
    }
    lajes.castShadow = lajes.receiveShadow = true;
    this.group.add(lajes);

    // ---------- Pilares de fachada (cantos e meios das fachadas) ----------
    const pilaresPos: [number, number][] = [];
    for (const x of [-LARGURA / 2, 0, LARGURA / 2]) for (const z of [-PROFUNDIDADE / 2, 0, PROFUNDIDADE / 2]) {
      if (x === 0 && z === 0) continue;
      pilaresPos.push([x, z]);
    }
    const pilares = new THREE.InstancedMesh(box, estrutura, pilaresPos.length);
    pilaresPos.forEach(([x, z], i) => setInst(pilares, i, x, TERREO_ALTURA + alturaTorre / 2, z, 0.7, alturaTorre, 0.7));
    pilares.castShadow = pilares.receiveShadow = true;
    this.group.add(pilares);

    // ---------- Painéis de fachada (coloridos por status) ----------
    const painelMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
    this.paineis = new THREE.InstancedMesh(box, painelMat, ANDARES * 4 * 2);
    const alturaPainel = PE_DIREITO - LAJE;
    const esp = 0.25;

    // ---------- Janelas: geometria única, escalada por instância ----------
    type Janela = [number, number, number, number, number, number];
    const janelas: Janela[] = [];

    // ---------- Varandas ----------
    const nVar = ANDARES * 4;
    const varLaje = new THREE.InstancedMesh(box, estrutura, nVar);
    const varVidro = new THREE.InstancedMesh(
      box,
      new THREE.MeshStandardMaterial({ color: '#a9cbe0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }),
      nVar,
    );
    const varCorrimao = new THREE.InstancedMesh(box, estrutura, nVar);

    for (let andar = 1; andar <= ANDARES; andar++) {
      const y0 = baseAndar(andar) + LAJE;
      const yc = y0 + alturaPainel / 2;
      for (const final of FINAIS) {
        const g = geometriaUnidade(final);
        const i = idxUnidade(andar, final);
        const xFach = g.lado * (LARGURA / 2 - esp / 2);
        const comp = g.zMax - g.zMin;
        // painel da fachada principal (leste/oeste)
        setInst(this.paineis, i * 2, xFach, yc, g.zCentro, esp, alturaPainel, comp);
        // painel da fachada lateral (norte/sul)
        const zLat = g.lateral * (PROFUNDIDADE / 2 - esp / 2);
        setInst(this.paineis, i * 2 + 1, (g.lado * LARGURA) / 4, yc, zLat, LARGURA / 2, alturaPainel, esp);

        // janelas da fachada principal: porta da varanda + 2 janelas
        const xj = g.lado * (LARGURA / 2 + 0.03);
        janelas.push([xj, y0 + 1.2, g.zCentro, 0.08, 2.4, 4.6]);
        for (const dz of [-4.0, 4.0]) janelas.push([xj, y0 + 1.55, g.zCentro + dz, 0.08, 1.4, 1.6]);
        // janelas da lateral
        const zj = g.lateral * (PROFUNDIDADE / 2 + 0.03);
        for (const dx of [3.2, 7.4, 11.4]) janelas.push([g.lado * dx, y0 + 1.55, zj, 1.8, 1.4, 0.08]);

        // varanda
        const xv = g.lado * (LARGURA / 2 + VARANDA_PROF / 2);
        setInst(varLaje, i, xv, baseAndar(andar) + LAJE / 2, g.zCentro, VARANDA_PROF, LAJE, VARANDA_LARG);
        const xg = g.lado * (LARGURA / 2 + VARANDA_PROF - 0.04);
        setInst(varVidro, i, xg, y0 + 0.55, g.zCentro, 0.04, 1.1, VARANDA_LARG);
        setInst(varCorrimao, i, xg, y0 + 1.12, g.zCentro, 0.08, 0.06, VARANDA_LARG);
      }
    }
    this.paineis.castShadow = this.paineis.receiveShadow = true;
    for (let i = 0; i < this.paineis.count; i++) this.paineis.setColorAt(i, new THREE.Color(CORES.neutroUnidade));
    this.group.add(this.paineis);
    varLaje.castShadow = varLaje.receiveShadow = true;
    varCorrimao.castShadow = true;
    this.group.add(varLaje, varVidro, varCorrimao);

    // Divide as janelas em "acesas" e "apagadas" para a noite parecer habitada.
    const vidroBase = { color: '#3d5868', roughness: 0.15, metalness: 0.35 };
    this.vidroAcesoMat = new THREE.MeshStandardMaterial({ ...vidroBase, emissive: '#ffcf8a', emissiveIntensity: 0 });
    let semente = 7;
    const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
    const acesas = janelas.filter(() => rnd() < 0.55);
    const apagadas = janelas.filter((j) => !acesas.includes(j));
    this.vidroAceso = new THREE.InstancedMesh(box, this.vidroAcesoMat, acesas.length);
    this.vidroApagado = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial(vidroBase), apagadas.length);
    acesas.forEach((j, i) => setInst(this.vidroAceso, i, ...j));
    apagadas.forEach((j, i) => setInst(this.vidroApagado, i, ...j));
    this.group.add(this.vidroAceso, this.vidroApagado);

    // ---------- Cobertura ----------
    const yCob = ALTURA_COBERTURA + LAJE;
    const plat = new THREE.InstancedMesh(box, concreto, 6);
    setInst(plat, 0, 0, yCob + 0.55, -PROFUNDIDADE / 2, LARGURA + 0.5, 1.1, 0.3);
    setInst(plat, 1, 0, yCob + 0.55, PROFUNDIDADE / 2, LARGURA + 0.5, 1.1, 0.3);
    setInst(plat, 2, -LARGURA / 2, yCob + 0.55, 0, 0.3, 1.1, PROFUNDIDADE + 0.5);
    setInst(plat, 3, LARGURA / 2, yCob + 0.55, 0, 0.3, 1.1, PROFUNDIDADE + 0.5);
    setInst(plat, 4, 0, yCob + 1.75, 0, 9, 3.5, 7); // casa de máquinas
    setInst(plat, 5, 0, yCob + 4.5, 0, 6, 2.0, 4.5); // caixa d'água
    plat.castShadow = plat.receiveShadow = true;
    this.group.add(plat);

    // ---------- Térreo: pilotis, hall envidraçado e marquise ----------
    const colGeo = new THREE.CylinderGeometry(0.4, 0.4, TERREO_ALTURA, 16);
    const colPos: [number, number][] = [];
    for (const x of [-12, -4, 4, 12]) for (const z of [-9, 0, 9]) if (!(Math.abs(x) === 4 && z === 0)) colPos.push([x, z]);
    const colunas = new THREE.InstancedMesh(colGeo, estrutura, colPos.length);
    colPos.forEach(([x, z], i) => setInst(colunas, i, x, TERREO_ALTURA / 2, z, 1, 1, 1));
    colunas.castShadow = colunas.receiveShadow = true;
    this.group.add(colunas);

    const hall = new THREE.Mesh(
      box,
      new THREE.MeshStandardMaterial({ color: '#8fb3c4', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45 }),
    );
    hall.scale.set(14, TERREO_ALTURA - 0.1, 9);
    hall.position.set(0, TERREO_ALTURA / 2, 1);
    this.group.add(hall);
    const elevadores = new THREE.Mesh(box, concreto);
    elevadores.scale.set(5, TERREO_ALTURA, 4);
    elevadores.position.set(0, TERREO_ALTURA / 2, -1);
    elevadores.castShadow = elevadores.receiveShadow = true;
    this.group.add(elevadores);
    const marquise = new THREE.Mesh(box, estrutura);
    marquise.scale.set(8, 0.3, 6);
    marquise.position.set(0, 3.6, PROFUNDIDADE / 2 + 2.2);
    marquise.castShadow = true;
    this.group.add(marquise);

    // ---------- Volumes de seleção (invisíveis) ----------
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let andar = 1; andar <= ANDARES; andar++) {
      const m = new THREE.Mesh(box, pickMat);
      m.scale.set(LARGURA + VARANDA_PROF * 2, PE_DIREITO, PROFUNDIDADE + 0.6);
      m.position.set(0, baseAndar(andar) + PE_DIREITO / 2, 0);
      m.userData.andar = andar;
      this.pickers.push(m);
      this.group.add(m);
    }

    // ---------- Destaques ----------
    this.hoverBox = new THREE.Mesh(
      box,
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false }),
    );
    this.hoverBox.scale.set(LARGURA + VARANDA_PROF * 2 + 0.4, PE_DIREITO + 0.1, PROFUNDIDADE + 0.9);
    this.hoverBox.visible = false;
    this.hoverBox.renderOrder = 2;
    this.group.add(this.hoverBox);

    const edges = new THREE.EdgesGeometry(box);
    this.selBox = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#ffb000' }));
    this.selBox.scale.copy(this.hoverBox.scale);
    this.selBox.visible = false;
    this.group.add(this.selBox);

    this.unidadeBox = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#1d6fd8' }));
    this.unidadeBox.visible = false;
    this.group.add(this.unidadeBox);
  }

  /** Pinta as unidades (painéis das duas fachadas). */
  pintarUnidades(cor: (andar: number, final: Final) => THREE.Color): void {
    for (let andar = 1; andar <= ANDARES; andar++) {
      for (const final of FINAIS) {
        const i = idxUnidade(andar, final);
        const c = cor(andar, final);
        this.paineis.setColorAt(i * 2, c);
        this.paineis.setColorAt(i * 2 + 1, c);
      }
    }
    this.paineis.instanceColor!.needsUpdate = true;
  }

  destacarAndar(andar: number | null): void {
    this.hoverBox.visible = andar !== null;
    if (andar !== null) this.hoverBox.position.set(0, baseAndar(andar) + PE_DIREITO / 2, 0);
  }

  selecionarAndar(andar: number | null): void {
    this.selBox.visible = andar !== null;
    if (andar !== null) this.selBox.position.set(0, baseAndar(andar) + PE_DIREITO / 2, 0);
  }

  selecionarUnidade(andar: number | null, final: Final | null): void {
    if (andar === null || final === null) {
      this.unidadeBox.visible = false;
      return;
    }
    const g = geometriaUnidade(final);
    this.unidadeBox.visible = true;
    this.unidadeBox.scale.set(LARGURA / 2 + VARANDA_PROF + 0.3, PE_DIREITO - 0.1, g.zMax - g.zMin + 0.3);
    this.unidadeBox.position.set((g.lado * (LARGURA / 2 + VARANDA_PROF)) / 2, baseAndar(andar) + PE_DIREITO / 2, g.zCentro);
  }

  /** 0 = dia, 1 = noite: acende parte das janelas. */
  setNoite(f: number): void {
    this.vidroAcesoMat.emissiveIntensity = f * 0.9;
  }

  /** Posição dos olhos de quem está na varanda da unidade, olhando para fora. */
  pontoDeVista(andar: number, final: Final): PontoDeVista {
    const g = geometriaUnidade(final);
    return {
      posicao: new THREE.Vector3(g.lado * (LARGURA / 2 + 0.9), baseAndar(andar) + LAJE + ALTURA_OLHOS, g.zCentro),
      direcao: new THREE.Vector3(g.lado, -0.03, 0).normalize(),
    };
  }
}
