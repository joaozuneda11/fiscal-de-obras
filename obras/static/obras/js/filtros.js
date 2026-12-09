/* Filtros de obras (mapa e lista): avisa quando a troca do htmx falha.
   Sem isto, um erro do servidor ou da rede passava em silêncio, e uma resposta sem o
   contêiner dos resultados o removia da página (a troca é outerHTML), desligando os filtros.
   Também cuida do foco: o htmx o devolve ao controle de mesmo id; se o controle não existe na
   resposta (ex.: "Próxima página" na última página), o foco vai ao começo dos resultados. */
(function () {
  "use strict";

  var form = document.getElementById("filtros-obras");
  var aviso = document.getElementById("filtros-obras-erro");
  if (!form || !aviso) return;
  var MENSAGEM = "Não foi possível atualizar os resultados. Tente de novo.";
  var idAlvo = (form.getAttribute("hx-target") || "").replace(/^#/, "");

  // Vale para o formulário e para a paginação e a ordenação, que trocam o mesmo contêiner.
  function doAlvo(evento) {
    var alvo = evento.detail && evento.detail.target;
    return !!alvo && alvo.id === idAlvo;
  }

  function avisar() {
    aviso.textContent = MENSAGEM;
    aviso.hidden = false;
  }

  function limpar() {
    aviso.hidden = true;
    aviso.textContent = "";
  }

  // Campos vazios ficam fora do pedido e da URL empilhada (bug 32): "?categoria=todas", e não
  // "?categoria=todas&regiao=&municipio=&tipo=…". O servidor trata a falta e o vazio do mesmo jeito.
  document.body.addEventListener("htmx:configRequest", function (e) {
    if (!doAlvo(e) || e.detail.verb !== "get") return;
    var p = e.detail.parameters;
    Object.keys(p).forEach(function (k) {
      var v = [].concat(p[k]);
      if (v.every(function (x) { return x === "" || x === null || x === undefined; })) delete p[k];
    });
  });

  document.body.addEventListener("htmx:responseError", function (e) { if (doAlvo(e)) avisar(); });
  document.body.addEventListener("htmx:sendError", function (e) { if (doAlvo(e)) avisar(); });

  document.body.addEventListener("htmx:beforeSwap", function (e) {
    if (!doAlvo(e) || !e.detail.shouldSwap) return;
    var modelo = document.createElement("template");
    modelo.innerHTML = e.detail.serverResponse || "";
    if (!modelo.content.getElementById(idAlvo)) {
      e.detail.shouldSwap = false;
      avisar();
    }
  });

  document.body.addEventListener("htmx:afterSwap", function (e) { if (doAlvo(e)) limpar(); });

  var focoNosResultados = false;
  document.body.addEventListener("htmx:beforeSwap", function (e) {
    if (!doAlvo(e)) return;
    var ativo = document.activeElement;
    focoNosResultados = !!ativo && ativo !== document.body && e.detail.target.contains(ativo);
  });
  document.body.addEventListener("htmx:afterSettle", function (e) {
    if (!doAlvo(e) || !focoNosResultados) return;
    focoNosResultados = false;
    var ativo = document.activeElement;
    if (ativo && ativo !== document.body) return;
    var inicio = document.querySelector("#" + idAlvo + " [data-foco-resultados]");
    if (inicio) inicio.focus();
  });
})();
