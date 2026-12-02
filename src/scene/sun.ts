import * as THREE from 'three';

export const LATITUDE = -15.6; // Cuiabá-MT
const DEG = Math.PI / 180;

/**
 * Declinação solar nos solstícios. No hemisfério sul, o verão acontece no
 * solstício de dezembro, quando o Sol está sobre o Trópico de Capricórnio (δ = -23,44°).
 */
export const DECLINACAO = { verao: -23.44, inverno: 23.44 } as const;

export interface PosicaoSolar {
  /** vetor unitário apontando para o Sol (x = leste, y = cima, z = sul) */
  direcao: THREE.Vector3;
  altitude: number; // graus
  azimute: number; // graus, a partir do norte, sentido horário
}

/**
 * Posição do Sol pela fórmula clássica de astronomia esférica.
 * hora = hora solar local (12h = Sol no meridiano).
 * Ângulo horário H = 15° por hora a partir do meio-dia.
 *   leste = -cos δ · sen H
 *   norte =  cos φ · sen δ − sen φ · cos δ · cos H
 *   cima  =  sen φ · sen δ + cos φ · cos δ · cos H
 */
export function posicaoSolar(hora: number, declinacao: number, latitude = LATITUDE): PosicaoSolar {
  const H = (hora - 12) * 15 * DEG;
  const d = declinacao * DEG;
  const f = latitude * DEG;
  const leste = -Math.cos(d) * Math.sin(H);
  const norte = Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(H);
  const cima = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H);
  const direcao = new THREE.Vector3(leste, cima, -norte).normalize();
  const altitude = Math.asin(THREE.MathUtils.clamp(cima, -1, 1)) / DEG;
  let azimute = Math.atan2(leste, norte) / DEG;
  if (azimute < 0) azimute += 360;
  return { direcao, altitude, azimute };
}

/** Paletas por altitude do Sol (graus). Entre duas chaves, interpolamos. */
interface Chave {
  alt: number;
  topo: string;
  horizonte: string;
  sol: string;
  solInt: number;
  hemiCeu: string;
  hemiChao: string;
  hemiInt: number;
}
const CHAVES: Chave[] = [
  { alt: -12, topo: '#070c1c', horizonte: '#141c34', sol: '#000000', solInt: 0, hemiCeu: '#34416a', hemiChao: '#14161e', hemiInt: 0.55 },
  { alt: -3, topo: '#17244a', horizonte: '#8c4f5c', sol: '#ff6a3a', solInt: 0, hemiCeu: '#7a7aa6', hemiChao: '#35302e', hemiInt: 0.95 },
  { alt: 3, topo: '#36578c', horizonte: '#f39a5c', sol: '#ff8c4a', solInt: 1.4, hemiCeu: '#c2b2c6', hemiChao: '#5e4c3e', hemiInt: 1.05 },
  { alt: 12, topo: '#4a7fbf', horizonte: '#f2c79a', sol: '#ffcf9a', solInt: 2.4, hemiCeu: '#b5c4d8', hemiChao: '#5d5446', hemiInt: 0.95 },
  { alt: 30, topo: '#3f7ad0', horizonte: '#bcd5ec', sol: '#fff1dc', solInt: 3.0, hemiCeu: '#c9daef', hemiChao: '#6b6556', hemiInt: 1.1 },
  { alt: 90, topo: '#2e6dcc', horizonte: '#b3d0ee', sol: '#ffffff', solInt: 3.3, hemiCeu: '#d4e3f5', hemiChao: '#706a5b', hemiInt: 1.2 },
];

const cA = new THREE.Color();
const cB = new THREE.Color();
function mixHex(a: string, b: string, t: number, alvo: THREE.Color) {
  return alvo.copy(cA.set(a)).lerp(cB.set(b), t);
}

/**
 * Sistema de iluminação: luz direcional (Sol) com sombras, luz hemisférica
 * (céu + reflexo do chão) e uma cúpula de céu com degradê e disco solar.
 */
export class SunSystem {
  readonly luz: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly ceu: THREE.Mesh;
  /** 0 = dia pleno, 1 = noite */
  noite = 0;
  altitude = 0;
  private ceuMat: THREE.ShaderMaterial;

  constructor(private scene: THREE.Scene, mobile: boolean) {
    this.luz = new THREE.DirectionalLight('#ffffff', 3);
    this.luz.castShadow = true;
    // mapa de sombra moderado: 1024 no celular, 2048 no computador
    const tam = mobile ? 1024 : 2048;
    this.luz.shadow.mapSize.set(tam, tam);
    const cam = this.luz.shadow.camera;
    cam.left = -75;
    cam.right = 75;
    cam.top = 75;
    cam.bottom = -75;
    cam.near = 10;
    cam.far = 400;
    this.luz.shadow.bias = -0.0004;
    this.luz.shadow.normalBias = 0.04;
    this.luz.target.position.set(0, 0, -5);
    scene.add(this.luz, this.luz.target);

    this.hemi = new THREE.HemisphereLight('#cfe0f5', '#6b6556', 1);
    scene.add(this.hemi);

    this.ceuMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopo: { value: new THREE.Color() },
        uHorizonte: { value: new THREE.Color() },
        uSolDir: { value: new THREE.Vector3(0, 1, 0) },
        uSolCor: { value: new THREE.Color() },
        uSolVis: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww; // sempre no fundo
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopo, uHorizonte, uSolDir, uSolCor;
        uniform float uSolVis;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 cor = mix(uHorizonte, uTopo, pow(h, 0.55));
          if (d.y < 0.0) cor = uHorizonte * 0.92;
          float c = max(dot(d, normalize(uSolDir)), 0.0);
          cor += uSolCor * (pow(c, 900.0) * 6.0 + pow(c, 12.0) * 0.35) * uSolVis;
          gl_FragColor = linearToOutputTexel(vec4(cor, 1.0));
        }`,
    });
    this.ceu = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), this.ceuMat);
    this.ceu.frustumCulled = false;
    this.ceu.renderOrder = -1;
    scene.add(this.ceu);

    scene.fog = new THREE.Fog('#bcd5ec', 350, 1500);
  }

  atualizar(hora: number, declinacao: number): PosicaoSolar {
    const p = posicaoSolar(hora, declinacao);
    this.altitude = p.altitude;

    // escolhe as duas chaves de paleta que envolvem a altitude atual
    let i = 0;
    while (i < CHAVES.length - 2 && p.altitude > CHAVES[i + 1].alt) i++;
    const a = CHAVES[i];
    const b = CHAVES[i + 1];
    const t = THREE.MathUtils.clamp((p.altitude - a.alt) / (b.alt - a.alt), 0, 1);

    const u = this.ceuMat.uniforms;
    mixHex(a.topo, b.topo, t, u.uTopo.value);
    mixHex(a.horizonte, b.horizonte, t, u.uHorizonte.value);
    mixHex(a.sol, b.sol, t, this.luz.color);
    u.uSolCor.value.copy(this.luz.color);
    u.uSolDir.value.copy(p.direcao);
    u.uSolVis.value = THREE.MathUtils.smoothstep(p.altitude, -2, 1);

    // abaixo do horizonte não há luz direta (nem sombra)
    const solInt = THREE.MathUtils.lerp(a.solInt, b.solInt, t);
    this.luz.intensity = p.altitude > 0 ? solInt : 0;
    this.luz.castShadow = p.altitude > 0.5;

    mixHex(a.hemiCeu, b.hemiCeu, t, this.hemi.color);
    mixHex(a.hemiChao, b.hemiChao, t, this.hemi.groundColor);
    this.hemi.intensity = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, t);

    (this.scene.fog as THREE.Fog).color.copy(u.uHorizonte.value);

    // A "câmera de sombra" cobre só 150 x 150 m. Com o Sol baixo a sombra da
    // torre fica longa, então deslocamos o centro dessa área para o lado oposto
    // ao Sol: assim a sombra inteira (ou quase) cabe no mapa.
    const dir = p.altitude > 0 ? p.direcao : p.direcao.clone().setY(0.05).normalize();
    const horiz = new THREE.Vector3(dir.x, 0, dir.z);
    const comprimento = Math.min(25 / Math.tan(Math.max(p.altitude, 3) * DEG), 55);
    if (horiz.lengthSq() > 1e-6) horiz.normalize().multiplyScalar(-comprimento);
    this.luz.target.position.set(horiz.x, 0, horiz.z - 5);
    this.luz.target.updateMatrixWorld();
    this.luz.position.copy(this.luz.target.position).addScaledVector(dir, 200);

    this.noite = 1 - THREE.MathUtils.smoothstep(p.altitude, -4, 8);
    return p;
  }
}
