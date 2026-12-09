from django.test import SimpleTestCase

from obras.templatetags.obras_formato import reais, reais_curto

NBSP = " "


class FormatoTest(SimpleTestCase):
    """O valor não quebra na linha ("R$ 4,1 / bi"): espaço não separável entre símbolo, número e sufixo."""

    def test_reais_com_espaco_nao_separavel(self):
        self.assertEqual(reais(1234567.891), f"R${NBSP}1.234.567,89")
        self.assertEqual(reais(None), "Não informado")

    def test_reais_curto_com_espaco_nao_separavel(self):
        self.assertEqual(reais_curto(4_100_000_000), f"R${NBSP}4,1{NBSP}bi")
        self.assertEqual(reais_curto(12_300_000), f"R${NBSP}12,3{NBSP}mi")
        self.assertEqual(reais_curto(289_394), f"R${NBSP}289,4{NBSP}mil")
        self.assertEqual(reais_curto(950), f"R${NBSP}950")
        self.assertEqual(reais_curto(0), f"R${NBSP}0")
