from decimal import Decimal

from django import template

register = template.Library()

# Espaço não separável: o valor não quebra na linha ("R$ 4,1" numa linha e "bi" na outra).
NBSP = "\u00a0"


def _br(numero, casas):
    texto = f"{numero:,.{casas}f}"
    return texto.replace(",", "§").replace(".", ",").replace("§", ".")


@register.filter
def reais(valor):
    """R$ 1.234.567,89; vazio vira 'Não informado'."""
    if valor is None:
        return "Não informado"
    return f"R${NBSP}{_br(Decimal(valor), 2)}"


@register.filter
def reais_curto(valor):
    """R$ 12,3 mi / R$ 1,2 bi, para indicadores."""
    if not valor:
        return f"R${NBSP}0"
    v = Decimal(valor)
    for limite, sufixo in ((Decimal(10) ** 9, "bi"), (Decimal(10) ** 6, "mi"), (Decimal(10) ** 3, "mil")):
        if abs(v) >= limite:
            return f"R${NBSP}{_br(v / limite, 1)}{NBSP}{sufixo}"
    return f"R${NBSP}{_br(v, 0)}"


@register.filter
def percentual(valor):
    return "Não informado" if valor is None else f"{_br(Decimal(valor), 1)}%"


@register.filter
def reais_curto_ou_vazio(valor):
    return "Não informado" if valor is None else reais_curto(valor)
