"""Faixas fixas de tamanho dos círculos dos mapas (docs/ui/DESIGN.md, decisão D7).

Os mapas de círculos (apontamentos e Itaipu) usam os mesmos 5 raios; cada mapa escolhe os seus
cortes. O raio vale para o zoom 6,5 e o mapa-base.js o multiplica pelo zoom (0,6 em z5, 1,8 em
z9). A legenda desenha os mesmos raios, com o valor de cada faixa embaixo.
"""

RAIOS = (4, 6, 9, 13, 19)


def faixas(cortes, rotulos):
    """[{"de", "rotulo", "raio"}] a partir dos limites inferiores de cada faixa e dos rótulos."""
    if not (len(cortes) == len(rotulos) == len(RAIOS)):
        raise ValueError("São 5 faixas: um corte e um rótulo para cada raio.")
    return [{"de": de, "rotulo": rotulo, "raio": raio} for de, rotulo, raio in zip(cortes, rotulos, RAIOS)]
