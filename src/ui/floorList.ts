import { passaFiltro, TOTAL_ANDARES, unidadesDoAndar } from '../data/unidades';
import { store } from '../state';

/**
 * Lista de andares em <button>s: permite escolher o andar sem usar o 3D
 * (teclado, leitor de tela, ou só preferência). No celular vira uma faixa
 * horizontal rolável.
 */
export function configurarListaAndares(): void {
  const ol = document.getElementById('lista-andares')!;

  const render = () => {
    const s = store.get();
    // preserva o foco do teclado ao redesenhar a lista
    const focado = (document.activeElement as HTMLElement | null)?.dataset?.andar;
    ol.innerHTML = '';
    for (let andar = TOTAL_ANDARES; andar >= 1; andar--) {
      const us = unidadesDoAndar(andar);
      const disp = us.filter((u) => u.status === 'disponivel').length;
      const filtradas = us.filter((u) => passaFiltro(u, s.filtros)).length;
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'andar-btn';
      b.dataset.andar = String(andar);
      b.setAttribute('aria-pressed', String(s.andarSelecionado === andar));
      b.setAttribute(
        'aria-label',
        `${andar}º andar: ${disp} ${disp === 1 ? 'unidade disponível' : 'unidades disponíveis'}` +
          (filtradas < 4 ? `, ${filtradas} de 4 no filtro` : ''),
      );
      if (filtradas === 0) b.classList.add('vazio');
      const pontos = us
        .map((u) => `<i class="st-${u.status}${passaFiltro(u, s.filtros) ? '' : ' fora'}"></i>`)
        .join('');
      b.innerHTML = `<span class="num">${andar}º</span><span class="pontos" aria-hidden="true">${pontos}</span>`;
      b.addEventListener('click', () => {
        const atual = store.get().andarSelecionado;
        store.set({ andarSelecionado: atual === andar ? null : andar, unidadeSelecionada: null });
      });
      li.appendChild(b);
      ol.appendChild(li);
    }
    if (focado) ol.querySelector<HTMLButtonElement>(`[data-andar="${focado}"]`)?.focus();
  };

  store.subscribe((s, a) => {
    if (s.filtros !== a.filtros || s.andarSelecionado !== a.andarSelecionado) {
      render();
      if (s.andarSelecionado !== a.andarSelecionado && s.andarSelecionado !== null) {
        ol.querySelector(`[data-andar="${s.andarSelecionado}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      }
    }
  });
  render();
}
