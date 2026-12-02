import { STATUS_INFO } from '../data/unidades';

/** Monta o esqueleto HTML da interface sobre o canvas 3D. */
export function montarInterface(raiz: HTMLElement): void {
  const legenda = Object.entries(STATUS_INFO)
    .map(([k, v]) => `<li><span class="bolinha st-${k}" style="--cor:${v.cor}"></span>${v.rotulo}</li>`)
    .join('');

  raiz.innerHTML = /* html */ `
  <div class="coluna-esq">
    <header class="marca">
      <div class="marca-logo" aria-hidden="true">MP</div>
      <div class="marca-txt">
        <h1>Mirante do Parque</h1>
        <p>Residencial · Cuiabá-MT</p>
      </div>
      <button type="button" class="btn-filtros" aria-expanded="false" aria-controls="filtros">Filtros</button>
    </header>

    <section id="filtros" class="cartao filtros" aria-label="Filtros">
      <div class="grupo">
        <span class="rotulo" id="rot-quartos">Quartos</span>
        <div class="seg" role="group" aria-labelledby="rot-quartos">
          <button type="button" data-quartos="0" aria-pressed="true">Todos</button>
          <button type="button" data-quartos="2" aria-pressed="false">2 quartos</button>
          <button type="button" data-quartos="3" aria-pressed="false">3 quartos</button>
        </div>
      </div>
      <label class="chave"><input type="checkbox" id="f-disp" /> <span>Somente disponíveis</span></label>
      <label class="chave"><input type="checkbox" id="f-status" checked /> <span>Cores de status na torre</span></label>
      <ul class="legenda" aria-label="Legenda de cores">${legenda}</ul>
    </section>

    <nav class="cartao andares" aria-label="Escolher andar">
      <h2>Andares</h2>
      <ol id="lista-andares" class="lista-andares"></ol>
    </nav>
  </div>

  <section id="sol" class="cartao sol" aria-label="Simulador de sol"></section>

  <aside id="painel" class="painel" aria-labelledby="painel-titulo" hidden></aside>

  <div id="barra-vista" class="barra-vista" hidden></div>

  <div id="etiqueta" class="etiqueta" hidden></div>

  <dialog id="planta" class="planta" aria-labelledby="planta-titulo"></dialog>

  <footer class="rodape">Imagens meramente ilustrativas – projeto demonstrativo</footer>
  `;
}
