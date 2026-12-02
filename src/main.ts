import * as THREE from 'three';
import './styles/main.css';
import type { Final } from './data/types';
import { getUnidade, passaFiltro, STATUS_INFO, unidadesDoAndar } from './data/unidades';
import { Building } from './scene/building';
import { CameraRig } from './scene/camera';
import { baseAndar, CORES, PE_DIREITO } from './scene/constants';
import { configurarPicking } from './scene/picking';
import { criarRenderer, IS_MOBILE } from './scene/renderer';
import { criarTerreno } from './scene/site';
import { Surroundings } from './scene/surroundings';
import { DECLINACAO, SunSystem } from './scene/sun';
import { store } from './state';
import { configurarFiltros } from './ui/filters';
import { configurarListaAndares } from './ui/floorList';
import { configurarPainel } from './ui/floorPanel';
import { abrirPlanta, configurarPlanta } from './ui/floorPlan';
import { configurarSol } from './ui/sunControls';
import { configurarBarraVista } from './ui/viewControls';
import type { Unidade } from './data/types';
import { montarInterface } from './ui/shell';

// ---------------- Interface ----------------
montarInterface(document.getElementById('ui')!);

// ---------------- Cena ----------------
const canvas = document.getElementById('cena') as HTMLCanvasElement;
const renderer = criarRenderer(canvas);
const scene = new THREE.Scene();
const rig = new CameraRig(canvas, canvas.clientWidth / canvas.clientHeight);
const predio = new Building();
const entorno = new Surroundings(IS_MOBILE);
scene.add(predio.group, criarTerreno(), entorno.group);
const sol = new SunSystem(scene, IS_MOBILE);

let sujo = true;
const redesenhar = () => (sujo = true);
rig.onChange = redesenhar;

// ---------------- Cores das unidades ----------------
const corStatus = Object.fromEntries(
  Object.entries(STATUS_INFO).map(([k, v]) => [k, new THREE.Color(v.cor)]),
) as Record<string, THREE.Color>;
const corNeutra = new THREE.Color(CORES.neutroUnidade);
const corFora = new THREE.Color(CORES.foraFiltro);
const branco = new THREE.Color('#ffffff');
const tmp = new THREE.Color();

function pintar() {
  const s = store.get();
  predio.pintarUnidades((andar, final) => {
    const u = getUnidade(`${andar}${String(final).padStart(2, '0')}`)!;
    if (!passaFiltro(u, s.filtros)) return tmp.copy(corFora);
    if (!s.mostrarStatus) return tmp.copy(corNeutra);
    return tmp.copy(corStatus[u.status]).lerp(branco, 0.18);
  });
  redesenhar();
}

// ---------------- Etiqueta do hover ----------------
const etiqueta = document.getElementById('etiqueta')!;
function mostrarEtiqueta(andar: number | null, e: PointerEvent | null) {
  if (andar === null || !e) {
    etiqueta.hidden = true;
    return;
  }
  const disp = unidadesDoAndar(andar).filter((u) => u.status === 'disponivel').length;
  etiqueta.textContent = `${andar}º andar · ${disp} disponíve${disp === 1 ? 'l' : 'is'} — clique para ver`;
  etiqueta.style.left = `${e.clientX}px`;
  etiqueta.style.top = `${e.clientY}px`;
  etiqueta.hidden = false;
}

configurarPicking({
  dom: canvas,
  camera: rig.camera,
  alvos: predio.pickers,
  ativo: () => rig.modo === 'orbital',
  onHover: (a, e) => {
    predio.destacarAndar(a);
    mostrarEtiqueta(a, e);
    redesenhar();
  },
  onClick: (a) => {
    const atual = store.get().andarSelecionado;
    store.set({ andarSelecionado: atual === a ? null : a, unidadeSelecionada: null });
  },
});

// ---------------- UI ----------------
configurarFiltros();
configurarListaAndares();
configurarSol();
// ---------------- Vista por andar ----------------
function verVista(u: Unidade) {
  store.set({ modo: 'vista', andarSelecionado: u.andar, unidadeSelecionada: u.id });
  rig.entrarVista(predio.pontoDeVista(u.andar, u.final));
}
function voltarOrbital() {
  if (store.get().modo !== 'vista') return;
  rig.sairVista(() => {
    // devolve o foco ao botão que abriu a vista (acessibilidade)
    const id = store.get().unidadeSelecionada;
    document.querySelector<HTMLElement>(`[data-id="${id}"] [data-acao="vista"]`)?.focus();
  });
  store.set({ modo: 'orbital' });
}

configurarPainel({
  verVista,
  abrirPlanta,
});
configurarBarraVista({ irPara: verVista, voltar: voltarOrbital });
configurarPlanta();

// ---------------- Reações ao estado ----------------
store.subscribe((s, a) => {
  if (s.filtros !== a.filtros || s.mostrarStatus !== a.mostrarStatus) pintar();
  if (s.andarSelecionado !== a.andarSelecionado || s.unidadeSelecionada !== a.unidadeSelecionada || s.modo !== a.modo) {
    // no modo vista a câmera está DENTRO da caixa de destaque: escondemos os contornos
    const orbital = s.modo === 'orbital';
    const u = s.unidadeSelecionada ? getUnidade(s.unidadeSelecionada) : undefined;
    predio.selecionarAndar(orbital ? s.andarSelecionado : null);
    predio.selecionarUnidade(orbital ? (u?.andar ?? null) : null, orbital ? ((u?.final as Final) ?? null) : null);
    if (!orbital) predio.destacarAndar(null);
    document.body.classList.toggle('modo-vista', !orbital);
    if (orbital && s.andarSelecionado !== null && s.andarSelecionado !== a.andarSelecionado) {
      rig.focarAltura(baseAndar(s.andarSelecionado) + PE_DIREITO / 2);
    }
    redesenhar();
  }
  if (s.hora !== a.hora || s.estacao !== a.estacao) atualizarSol();
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (store.get().modo === 'vista') return voltarOrbital();
  if (store.get().andarSelecionado !== null) store.set({ andarSelecionado: null, unidadeSelecionada: null });
});

function atualizarSol() {
  const s = store.get();
  sol.atualizar(s.hora, DECLINACAO[s.estacao]);
  predio.setNoite(sol.noite);
  entorno.setNoite(sol.noite);
  redesenhar();
}

pintar();
atualizarSol();

// ---------------- Enquadramento ----------------
// Quando o painel abre, deslocamos a projeção da câmera (setViewOffset) para o
// prédio não ficar escondido atrás dele: à esquerda no computador, para cima
// no celular. É só um deslocamento da "janela" da câmera, sem mexer na órbita.
const offset = { x: 0, y: 0 };
function offsetAlvo() {
  const s = store.get();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (s.modo !== 'orbital' || s.andarSelecionado === null) return { x: 0, y: 0 };
  return w > 760 ? { x: 190, y: 0 } : { x: 0, y: h * 0.25 };
}
function aplicarOffset() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  rig.camera.setViewOffset(w, h, offset.x, offset.y, w, h);
}
function animarOffset(dt: number): boolean {
  const alvo = offsetAlvo();
  const dx = alvo.x - offset.x;
  const dy = alvo.y - offset.y;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
    if (dx === 0 && dy === 0) return false;
    offset.x = alvo.x;
    offset.y = alvo.y;
  } else {
    const k = 1 - Math.exp(-dt * 8);
    offset.x += dx * k;
    offset.y += dy * k;
  }
  aplicarOffset();
  return true;
}

// ---------------- Loop ----------------
function redimensionar() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  rig.ajustarAspecto(w / h);
  aplicarOffset();
  redesenhar();
}
window.addEventListener('resize', redimensionar);

const relogio = new THREE.Timer();
relogio.connect(document);
renderer.setAnimationLoop(() => {
  relogio.update();
  const dt = Math.min(relogio.getDelta(), 0.1);
  if (rig.update(dt)) sujo = true;
  if (animarOffset(dt)) sujo = true;
  if (!sujo) return; // só desenha quando algo mudou: economiza bateria
  sujo = false;
  renderer.render(scene, rig.camera);
});
