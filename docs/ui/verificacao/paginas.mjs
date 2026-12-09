// Páginas e estados verificados (fonte: docs/ui/00-preparo.md, "Páginas" e "Casos extremos").
// `todas: true` = o estado roda nas quatro larguras; os demais só nas larguras completas (375 e 1280).
// `mapa: true` = página com mapa (mede caixas e controles); `fragmento: true` = resposta parcial do htmx.
// `esperado` = status HTTP esperado (padrão 200): o documento principal com esse status não conta como erro.
// `simular500` = o corpo vem do 500.html renderizado pelo próprio servidor (--html500), porque nenhuma URL dá 500 de verdade.
// Estados `inexistente` (F4): código de município que não existe (9999999).

export const LARGURAS = [375, 768, 1280, 1920];
export const LARGURAS_COMPLETAS = [375, 1280];

export const PAGINAS = [
  {
    id: 'mapa-obras', nome: 'Mapa de obras federais', mapa: true, estados: [
      { id: 'sem-filtro', url: '/', todas: true },
      { id: 'com-filtro', url: '/?categoria=parada' },
      { id: 'filtro-vazio', url: '/?q=zzzzqqq' },
      { id: 'curitiba', url: '/?municipio=4106902', todas: true, nota: 'município com mais obras (330)' },
      { id: 'mun-zero', url: '/?categoria=parada&municipio=4100103', nota: 'Abatiá zerado com filtro' },
      { id: 'nome-longo', url: '/?municipio=4123303', nota: 'Santa Cruz de Monte Castelo' },
      { id: 'inexistente', url: '/?municipio=9999999', nota: 'código de município inexistente' },
      { id: 'aberto', url: '/?aberto=4108304', nota: 'Foz do Iguaçu aberto no painel, sem filtrar' },
    ],
  },
  {
    id: 'lista-obras', nome: 'Lista de obras', estados: [
      { id: 'sem-filtro', url: '/obras/', todas: true },
      { id: 'com-filtro', url: '/obras/?categoria=parada' },
      { id: 'filtro-vazio', url: '/obras/?q=zzzzqqq' },
      { id: 'curitiba', url: '/obras/?municipio=4106902' },
      { id: 'pagina-2', url: '/obras/?page=2' },
      { id: 'inexistente', url: '/obras/?municipio=9999999' },
    ],
  },
  {
    id: 'detalhe-obra', nome: 'Detalhe de obra', estados: [
      { id: 'principal', url: '/obras/125876.41-67/', todas: true, nota: 'obra com coordenada, Curitiba' },
      { id: 'sem-coordenada', url: '/obras/70702.41-87/' },
      { id: 'nome-longo', url: '/obras/113575.41-04/', nota: 'Santa Cruz de Monte Castelo' },
      { id: 'inexistente', url: '/obras/0000.00-00/', esperado: 404 },
    ],
  },
  {
    id: 'sobre', nome: 'Sobre os dados', estados: [
      { id: 'principal', url: '/sobre-os-dados/', todas: true },
    ],
  },
  {
    id: 'mapa-apontamentos', nome: 'Mapa de apontamentos', mapa: true, estados: [
      { id: 'sem-filtro', url: '/apontamentos/', todas: true },
      { id: 'com-filtro', url: '/apontamentos/?fonte=tcu' },
      { id: 'filtro-vazio', url: '/apontamentos/?fonte=tcu&itaipu=1' },
      { id: 'curitiba', url: '/apontamentos/?municipio=4106902', todas: true, nota: 'município com mais apontamentos (91)' },
      { id: 'mun-zero', url: '/apontamentos/?municipio=4100103', nota: 'Abatiá' },
      { id: 'nome-longo', url: '/apontamentos/?municipio=4123303' },
      { id: 'inexistente', url: '/apontamentos/?municipio=9999999' },
    ],
  },
  {
    id: 'lista-apontamentos', nome: 'Lista de apontamentos', estados: [
      { id: 'sem-filtro', url: '/apontamentos/lista/', todas: true },
      { id: 'com-filtro', url: '/apontamentos/lista/?fonte=tcu' },
      { id: 'filtro-vazio', url: '/apontamentos/lista/?fonte=tcu&itaipu=1' },
      { id: 'curitiba', url: '/apontamentos/lista/?municipio=4106902' },
      { id: 'pagina-2', url: '/apontamentos/lista/?page=2' },
      { id: 'inexistente', url: '/apontamentos/lista/?municipio=9999999' },
    ],
  },
  {
    id: 'frag-apontamentos-municipio', nome: 'Apontamentos de um município (htmx)', fragmento: true, estados: [
      { id: 'curitiba', url: '/apontamentos/municipio/4106902/', todas: true },
      { id: 'mun-zero', url: '/apontamentos/municipio/4100103/' },
      { id: 'nome-longo', url: '/apontamentos/municipio/4123303/' },
      { id: 'inexistente', url: '/apontamentos/municipio/9999999/', esperado: 404 },
    ],
  },
  {
    id: 'painel-itaipu', nome: 'Painel da Itaipu', estados: [
      { id: 'sem-filtro', url: '/itaipu/', todas: true },
      { id: 'com-filtro', url: '/itaipu/?conjunto=convenio' },
      { id: 'filtro-vazio', url: '/itaipu/?ano=2099' },
    ],
  },
  {
    id: 'mapa-itaipu', nome: 'Mapa da Itaipu', mapa: true, estados: [
      { id: 'sem-filtro', url: '/itaipu/mapa/', todas: true },
      { id: 'com-filtro', url: '/itaipu/mapa/?conjunto=convenio' },
      { id: 'filtro-vazio', url: '/itaipu/mapa/?q=zzzzqqq' },
      { id: 'curitiba', url: '/itaipu/mapa/?municipio=4106902', todas: true, nota: 'para a prancha' },
      { id: 'mun-mais', url: '/itaipu/mapa/?municipio=4108304', nota: 'Foz do Iguaçu (215)' },
      { id: 'mun-zero', url: '/itaipu/mapa/?municipio=4100103', nota: 'Abatiá' },
      { id: 'nome-longo', url: '/itaipu/mapa/?municipio=4123303' },
      { id: 'inexistente', url: '/itaipu/mapa/?municipio=9999999' },
    ],
  },
  {
    id: 'lista-itaipu', nome: 'Lista da Itaipu', estados: [
      { id: 'sem-filtro', url: '/itaipu/lista/', todas: true },
      { id: 'com-filtro', url: '/itaipu/lista/?conjunto=convenio' },
      { id: 'filtro-vazio', url: '/itaipu/lista/?q=zzzzqqq' },
      { id: 'mun-mais', url: '/itaipu/lista/?municipio=4108304', nota: 'Foz do Iguaçu' },
      { id: 'pagina-2', url: '/itaipu/lista/?page=2' },
      { id: 'inexistente', url: '/itaipu/lista/?municipio=9999999' },
    ],
  },
  {
    id: 'frag-itaipu-municipio', nome: 'Município da Itaipu (htmx)', fragmento: true, estados: [
      { id: 'mun-mais', url: '/itaipu/municipio/4108304/', todas: true, nota: 'Foz do Iguaçu' },
      { id: 'mun-zero', url: '/itaipu/municipio/4100103/' },
      { id: 'nome-longo', url: '/itaipu/municipio/4123303/' },
      { id: 'inexistente', url: '/itaipu/municipio/9999999/', esperado: 404 },
    ],
  },
  {
    id: 'detalhe-instrumento', nome: 'Detalhe de instrumento', estados: [
      { id: 'principal', url: '/itaipu/convenio/4500077792/', todas: true, nota: 'convênio de Curitiba' },
      { id: 'sem-coordenada', url: '/itaipu/convenio/4500085739/' },
      { id: 'inexistente', url: '/itaipu/convenio/0/', esperado: 404 },
    ],
  },
  {
    id: 'erro-404', nome: 'Página não encontrada', estados: [
      { id: 'principal', url: '/nao-existe/', todas: true, esperado: 404 },
    ],
  },
  {
    id: 'erro-500', nome: 'Erro no servidor', estados: [
      { id: 'principal', url: '/__erro-500__/', todas: true, esperado: 500, simular500: true, nota: 'corpo de django.views.defaults.server_error no próprio servidor' },
    ],
  },
];

// Mapas da prancha (ordem das colunas) e estados comparados.
export const MAPAS_PRANCHA = ['mapa-obras', 'mapa-apontamentos', 'mapa-itaipu'];
export const ESTADOS_PRANCHA = ['sem-filtro', 'curitiba'];

export function nomeArquivo(pagina, estado, largura) {
  return `${pagina}--${estado}--${largura}.png`;
}
