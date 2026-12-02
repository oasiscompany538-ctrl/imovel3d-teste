import type { Unidade } from '../data/types';
import { getUnidade, TOTAL_ANDARES } from '../data/unidades';
import { baseAndar } from '../scene/constants';
import { store } from '../state';

export interface AcoesVista {
  irPara: (u: Unidade) => void;
  voltar: () => void;
}

/** Barra exibida no modo "vista": identifica a unidade e permite subir/descer andares. */
export function configurarBarraVista(acoes: AcoesVista): void {
  const barra = document.getElementById('barra-vista')!;

  const render = () => {
    const s = store.get();
    const u = s.unidadeSelecionada ? getUnidade(s.unidadeSelecionada) : undefined;
    barra.hidden = s.modo !== 'vista' || !u;
    if (barra.hidden || !u) return;
    const fachada = u.fachada === 'leste' ? 'nascente · leste' : 'poente · oeste';
    barra.innerHTML = /* html */ `
      <div class="bv-txt">
        <strong>Vista do apto ${u.numero}</strong>
        <span>${u.andar}º andar · ${fachada} · piso a ${baseAndar(u.andar).toLocaleString('pt-BR')} m do chão</span>
        <small>Arraste para olhar ao redor</small>
      </div>
      <div class="bv-acoes">
        <button type="button" class="btn-icone claro" data-d="-1" aria-label="Ver do andar abaixo" ${u.andar <= 1 ? 'disabled' : ''}>▼</button>
        <button type="button" class="btn-icone claro" data-d="1" aria-label="Ver do andar acima" ${u.andar >= TOTAL_ANDARES ? 'disabled' : ''}>▲</button>
        <button type="button" class="btn voltar" data-voltar>Voltar à vista geral</button>
      </div>`;
  };

  barra.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement;
    if (alvo.closest('[data-voltar]')) return acoes.voltar();
    const d = alvo.closest<HTMLElement>('[data-d]');
    const atual = store.get().unidadeSelecionada;
    if (!d || !atual) return;
    const u = getUnidade(atual)!;
    const andar = u.andar + Number(d.dataset.d);
    const prox = getUnidade(`${andar}${String(u.final).padStart(2, '0')}`);
    if (prox) {
      acoes.irPara(prox);
      requestAnimationFrame(() => barra.querySelector<HTMLElement>(`[data-d="${d.dataset.d}"]:not(:disabled)`)?.focus());
    }
  });

  store.subscribe((s, a) => {
    if (s.modo !== a.modo || s.unidadeSelecionada !== a.unidadeSelecionada) render();
  });
  render();
}
