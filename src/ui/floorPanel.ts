import type { Unidade } from '../data/types';
import { formatarArea, getUnidade, passaFiltro, STATUS_INFO, TOTAL_ANDARES, unidadesDoAndar } from '../data/unidades';
import { store } from '../state';

export interface AcoesPainel {
  verVista: (u: Unidade) => void;
  abrirPlanta: (u: Unidade) => void;
}

const ICONE_SOL = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><g stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>`;

function cartao(u: Unidade, selecionada: boolean, noFiltro: boolean): string {
  const st = STATUS_INFO[u.status];
  const sol =
    u.orientacao === 'nascente'
      ? 'Nascente <small>(sol da manhã · fachada leste)</small>'
      : 'Poente <small>(sol da tarde · fachada oeste)</small>';
  return /* html */ `
  <li>
    <article class="unidade${selecionada ? ' selecionada' : ''}${noFiltro ? '' : ' fora-filtro'}" data-id="${u.id}" tabindex="0"
      aria-label="Apartamento ${u.numero}, ${st.rotulo}${noFiltro ? '' : ', fora do filtro'}">
      <header>
        <h3>Apto ${u.numero}</h3>
        <span class="status st-${u.status}" style="--cor:${st.cor}">${st.rotulo}</span>
      </header>
      <dl class="specs">
        <div><dt>Área privativa</dt><dd>${formatarArea(u.areaPrivativa)}</dd></div>
        <div><dt>Quartos</dt><dd>${u.quartos} <small>(${u.suites} suíte)</small></dd></div>
        <div><dt>Vagas</dt><dd>${u.vagas}</dd></div>
        <div><dt>Tipo</dt><dd>Planta ${u.tipo}</dd></div>
        <div class="largo"><dt>Orientação solar</dt><dd class="sol-${u.orientacao}">${ICONE_SOL}${sol}</dd></div>
        <div class="largo"><dt>Vista</dt><dd>${u.vista}</dd></div>
      </dl>
      ${noFiltro ? '' : '<p class="aviso-filtro">Fora do filtro atual</p>'}
      <div class="acoes">
        <button type="button" class="btn primario" data-acao="vista">Ver vista</button>
        <button type="button" class="btn" data-acao="planta">Planta ${u.tipo}</button>
      </div>
    </article>
  </li>`;
}

/**
 * Painel do andar: lateral no computador, "gaveta" (bottom sheet) no celular.
 */
export function configurarPainel(acoes: AcoesPainel): void {
  const painel = document.getElementById('painel')!;
  let andarRenderizado: number | null = null;

  const fechar = () => store.set({ andarSelecionado: null, unidadeSelecionada: null });

  const render = () => {
    const s = store.get();
    const andar = s.andarSelecionado;
    painel.hidden = andar === null;
    document.body.classList.toggle('painel-aberto', andar !== null);
    if (andar === null) {
      andarRenderizado = null;
      return;
    }
    const us = unidadesDoAndar(andar);
    const disp = us.filter((u) => u.status === 'disponivel').length;
    const scroll = painel.querySelector('.unidades')?.scrollTop ?? 0;
    const focoId = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-id]')?.dataset.id;
    const focoAcao = (document.activeElement as HTMLElement | null)?.dataset?.acao;
    painel.innerHTML = /* html */ `
      <div class="painel-cab">
        <button type="button" class="alca" aria-label="Recolher ou expandir painel"></button>
        <div class="painel-tit">
          <h2 id="painel-titulo">${andar}º andar</h2>
          <p>${disp} de 4 unidades disponíveis</p>
        </div>
        <div class="painel-nav">
          <button type="button" class="btn-icone" data-nav="-1" aria-label="Andar abaixo" ${andar <= 1 ? 'disabled' : ''}>▼</button>
          <button type="button" class="btn-icone" data-nav="1" aria-label="Andar acima" ${andar >= TOTAL_ANDARES ? 'disabled' : ''}>▲</button>
          <button type="button" class="btn-icone fechar" aria-label="Fechar painel">✕</button>
        </div>
      </div>
      <ul class="unidades">${us.map((u) => cartao(u, s.unidadeSelecionada === u.id, passaFiltro(u, s.filtros))).join('')}</ul>
    `;
    const lista = painel.querySelector('.unidades')!;
    if (andarRenderizado === andar) lista.scrollTop = scroll;
    else painel.classList.remove('recolhido');
    andarRenderizado = andar;
    if (focoId) {
      const art = painel.querySelector<HTMLElement>(`[data-id="${focoId}"]`);
      (focoAcao ? art?.querySelector<HTMLElement>(`[data-acao="${focoAcao}"]`) : art)?.focus();
    }
  };

  painel.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement;
    if (alvo.closest('.fechar')) return fechar();
    if (alvo.closest('.alca')) {
      if (arrastou) return void (arrastou = false);
      return void painel.classList.toggle('recolhido');
    }
    const nav = alvo.closest<HTMLElement>('[data-nav]');
    if (nav) {
      const a = (store.get().andarSelecionado ?? 1) + Number(nav.dataset.nav);
      return store.set({ andarSelecionado: a, unidadeSelecionada: null });
    }
    const art = alvo.closest<HTMLElement>('[data-id]');
    if (!art) return;
    const u = getUnidade(art.dataset.id!)!;
    const acao = alvo.closest<HTMLElement>('[data-acao]')?.dataset.acao;
    if (store.get().unidadeSelecionada !== u.id) store.set({ unidadeSelecionada: u.id });
    if (acao === 'vista') acoes.verVista(u);
    if (acao === 'planta') acoes.abrirPlanta(u);
  });
  painel.addEventListener('keydown', (e) => {
    const art = (e.target as HTMLElement).closest<HTMLElement>('article[data-id]');
    if (art && e.target === art && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      store.set({ unidadeSelecionada: art.dataset.id! });
    }
  });

  // arrastar a alça para baixo fecha a gaveta (celular)
  let y0: number | null = null;
  let arrastou = false;
  painel.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('.alca')) y0 = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0;
    y0 = null;
    arrastou = Math.abs(dy) > 30;
    if (dy > 120) fechar();
    else if (dy > 30) painel.classList.add('recolhido');
    else if (dy < -30) painel.classList.remove('recolhido');
  });

  store.subscribe((s, a) => {
    if (
      s.andarSelecionado !== a.andarSelecionado ||
      s.unidadeSelecionada !== a.unidadeSelecionada ||
      s.filtros !== a.filtros
    )
      render();
  });
  render();
}
