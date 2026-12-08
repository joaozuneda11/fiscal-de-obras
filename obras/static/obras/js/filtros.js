/* Filtros de obras (mapa e lista): avisa quando a troca do htmx falha.
   Sem isto, um erro do servidor ou da rede passava em silêncio, e uma resposta sem o
   contêiner dos resultados o removia da página (a troca é outerHTML), desligando os filtros. */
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
})();
