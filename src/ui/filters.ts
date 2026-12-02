import { store } from '../state';

export function configurarFiltros(): void {
  const raiz = document.getElementById('filtros')!;
  const botoes = raiz.querySelectorAll<HTMLButtonElement>('[data-quartos]');
  const disp = document.getElementById('f-disp') as HTMLInputElement;
  const status = document.getElementById('f-status') as HTMLInputElement;
  const toggle = document.querySelector<HTMLButtonElement>('.btn-filtros')!;

  botoes.forEach((b) =>
    b.addEventListener('click', () => {
      const quartos = Number(b.dataset.quartos) as 0 | 2 | 3;
      store.set({ filtros: { ...store.get().filtros, quartos } });
    }),
  );
  disp.addEventListener('change', () =>
    store.set({ filtros: { ...store.get().filtros, somenteDisponiveis: disp.checked } }),
  );
  status.addEventListener('change', () => store.set({ mostrarStatus: status.checked }));

  // no celular os filtros ficam recolhidos atrás de um botão
  toggle.addEventListener('click', () => {
    const aberto = raiz.classList.toggle('aberto');
    toggle.setAttribute('aria-expanded', String(aberto));
  });

  const sync = () => {
    const s = store.get();
    botoes.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.quartos) === s.filtros.quartos)));
    disp.checked = s.filtros.somenteDisponiveis;
    status.checked = s.mostrarStatus;
    const ativos = (s.filtros.quartos ? 1 : 0) + (s.filtros.somenteDisponiveis ? 1 : 0);
    toggle.textContent = ativos ? `Filtros (${ativos})` : 'Filtros';
  };
  store.subscribe(sync);
  sync();
}
