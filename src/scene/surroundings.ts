import * as THREE from 'three';
import { criarRandom } from './random';
import { LOTE, RUA_LARGURA } from './site';
import { criarArvores, type Arvore } from './trees';

/**
 * Entorno procedural: quadras com prédios de 1 a 25 pavimentos (3 m cada),
 * um parque a leste e um anel de silhuetas distantes no horizonte.
 *
 * Todos os prédios são UM InstancedMesh (um draw call). As janelas não são
 * geometria: um pequeno trecho de shader desenha a grade de janelas a partir
 * da posição no mundo (andares a cada 3 m), por isso a textura nunca "estica"
 * quando o prédio é mais alto ou mais largo.
 */
export class Surroundings {
  readonly group = new THREE.Group();
  private uNoite = { value: 0 };

  constructor(mobile: boolean) {
    const r = criarRandom(1569);
    const passoX = LOTE.xMax - LOTE.xMin + RUA_LARGURA + 4; // 86 m
    const passoZ = LOTE.zMax - LOTE.zMin + RUA_LARGURA + 4; // 96 m
    const predios: { x: number; z: number; w: number; d: number; h: number }[] = [];
    const arvoresParque: Arvore[] = [];
    const parques: THREE.Mesh[] = [];

    const N = 3;
    for (let i = -N; i <= N; i++) {
      for (let j = -N; j <= N; j++) {
        if (i === 0 && j === 0) continue; // nosso terreno
        const cx = i * passoX;
        const cz = j * passoZ;
        const hw = (LOTE.xMax - LOTE.xMin) / 2;
        const hd = (LOTE.zMax - LOTE.zMin) / 2;

        // Parque a leste: quadras i >= 2 viram área verde com lago
        if (i >= 2 && Math.abs(j) <= 2) {
          const g = new THREE.Mesh(
            new THREE.PlaneGeometry(hw * 2 + RUA_LARGURA + 4, hd * 2 + RUA_LARGURA + 4).rotateX(-Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: '#6f9a4c', roughness: 1 }),
          );
          g.position.set(cx, 0.015, cz);
          g.receiveShadow = true;
          parques.push(g);
          for (let k = 0; k < 38; k++) {
            arvoresParque.push({
              x: cx + r.range(-hw, hw),
              z: cz + r.range(-hd, hd),
              altura: r.range(9, 16),
              copa: r.range(3, 5.5),
            });
          }
          continue;
        }

        // Quadra urbana: 2x2 lotes, alguns vazios ou com casas baixas
        const proximidade = Math.max(Math.abs(i), Math.abs(j));
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            if (r.next() < 0.12) continue;
            const w = r.range(14, 28);
            const d = r.range(14, 30);
            const x = cx + sx * (hw / 2) + r.range(-4, 4);
            const z = cz + sz * (hd / 2) + r.range(-4, 4);
            let pav: number;
            // primeira quadra a leste (do outro lado da rua): prédios médios,
            // que tapam a vista dos andares baixos mas não dos altos
            if (i === 1 && j === 1) pav = r.int(1, 3); // casas: corredor livre para a câmera inicial
            else if (i === 1 && Math.abs(j) <= 1) pav = r.int(5, 11);
            else if (r.next() < 0.25) pav = r.int(1, 3); // casas e comércio
            // quadras vizinhas: até 12 pavimentos (36 m), abaixo dos andares altos
            // da torre (piso do 15º a 46,5 m); mais longe, até 25 pavimentos
            else pav = r.int(4, proximidade <= 1 ? 12 : 25);
            predios.push({ x, z, w, d, h: pav * 3 + 1 });
          }
        }
      }
    }

    // Anel distante de silhuetas (horizonte)
    for (let k = 0; k < 170; k++) {
      const ang = r.range(0, Math.PI * 2);
      // a leste (parque) o horizonte é mais baixo e mais distante
      const leste = Math.cos(ang) > 0.6;
      const raio = r.range(380, 750) + (leste ? 150 : 0);
      predios.push({
        x: Math.cos(ang) * raio,
        z: Math.sin(ang) * raio,
        w: r.range(18, 40),
        d: r.range(18, 40),
        h: (leste ? r.int(3, 10) : r.int(4, 26)) * 3,
      });
    }

    // ---------- Prédios (1 InstancedMesh) ----------
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    const uNoite = this.uNoite;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNoite = uNoite;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 wp = vec4(transformed, 1.0);
          vec3 wn = objectNormal;
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
            wn = mat3(instanceMatrix) * wn;
          #endif
          vWPos = (modelMatrix * wp).xyz;
          vWNormal = normalize(mat3(modelMatrix) * wn);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\nuniform float uNoite;\nfloat janela = 0.0;\nfloat acesa = 0.0;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (abs(vWNormal.y) < 0.5) {
            float hcoord = abs(vWNormal.x) > abs(vWNormal.z) ? vWPos.z : vWPos.x;
            float fx = fract(hcoord / 2.6);
            float fy = fract(vWPos.y / 3.0);
            janela = step(0.22, fx) * step(fx, 0.78) * step(0.32, fy) * step(fy, 0.82) * step(3.0, vWPos.y);
            vec2 cel = floor(vec2(hcoord / 2.6, vWPos.y / 3.0));
            acesa = step(0.62, fract(sin(dot(cel, vec2(12.9898, 78.233))) * 43758.5453));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.25), janela * 0.85);
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(1.0, 0.78, 0.45) * janela * acesa * uNoite * 0.8;`,
        );
    };
    const inst = new THREE.InstancedMesh(geo, mat, predios.length);
    const cores = ['#d8d2c6', '#c9cdd2', '#e3dccf', '#b9b2a6', '#d6c8b4', '#a9b4bc', '#e8e4dc', '#c4b9a8'].map(
      (c) => new THREE.Color(c),
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    predios.forEach((p, k) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0);
      m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(p.w, p.h, p.d));
      inst.setMatrixAt(k, m);
      inst.setColorAt(k, cores[k % cores.length]);
    });
    inst.castShadow = true;
    inst.receiveShadow = !mobile;
    this.group.add(inst, ...parques);

    // ---------- Lago no parque ----------
    const lago = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#3d8fb0', roughness: 0.1, metalness: 0.2 }),
    );
    lago.scale.set(55, 1, 32);
    lago.position.set(passoX * 2.6, 0.03, -20);
    this.group.add(lago);
    const longeDoLago = arvoresParque.filter(
      (a) => ((a.x - lago.position.x) / 60) ** 2 + ((a.z - lago.position.z) / 37) ** 2 > 1,
    );
    this.group.add(criarArvores(longeDoLago, false));

    // árvores de calçada nas ruas próximas
    const calcada: Arvore[] = [];
    for (let k = -6; k <= 6; k++) {
      for (const x of [LOTE.xMax + RUA_LARGURA + 4.5, LOTE.xMin - RUA_LARGURA - 4.5]) {
        calcada.push({ x, z: k * 14 + r.range(-2, 2), altura: r.range(6, 9), copa: r.range(2, 3) });
      }
    }
    this.group.add(criarArvores(calcada, false));
  }

  /** 0 = dia, 1 = noite: acende janelas aleatórias da cidade. */
  setNoite(f: number): void {
    this.uNoite.value = f;
  }
}
