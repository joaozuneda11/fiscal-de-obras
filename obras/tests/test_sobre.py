from datetime import datetime, timezone

from django.test import TestCase
from django.urls import reverse

from apontamentos.models import Coleta as ColetaTribunal
from apontamentos.models import Fonte
from itaipu.models import Coleta as ColetaItaipu


def _utc(dia):
    # 15h UTC: o mesmo dia em UTC e em America/Sao_Paulo.
    return datetime(2026, 12, dia, 15, 0, tzinfo=timezone.utc)


class SobreOutrasFontesTest(TestCase):
    def test_mostra_as_tres_fontes_novas_e_o_sobretitulo(self):
        r = self.client.get(reverse("obras:sobre"))
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, "Transparência")
        self.assertContains(r, "TCE-PR: obras paralisadas (PIT)")
        self.assertContains(r, "TCU: contas irregulares e inidôneas")
        self.assertContains(r, "Itaipu Binacional: convênios e patrocínios")
        self.assertContains(r, "Um apontamento não é prova de irregularidade")
        for url in ("https://pit.tce.pr.gov.br/", "https://certidoes.apps.tcu.gov.br/", "https://www.itaipu.gov.br/institucional/transparencia"):
            self.assertContains(r, f'href="{url}"')

    def test_sem_coleta_nao_quebra(self):
        r = self.client.get(reverse("obras:sobre"))
        self.assertEqual(r.status_code, 200)
        self.assertIsNone(r.context["coleta_itaipu"])
        self.assertContains(r, "Ainda não coletado", count=3)
        self.assertNotContains(r, "da última coleta")

    def test_mostra_a_data_da_ultima_coleta_concluida_de_cada_fonte(self):
        ColetaTribunal.objects.create(fonte=Fonte.TCEPR, status=ColetaTribunal.Status.OK, concluida_em=_utc(7))
        ColetaTribunal.objects.create(fonte=Fonte.TCU, status=ColetaTribunal.Status.OK, concluida_em=_utc(5))
        # Coleta que falhou não conta como data do dado.
        ColetaTribunal.objects.create(fonte=Fonte.TCU, status=ColetaTribunal.Status.FALHA, concluida_em=_utc(6))
        ColetaItaipu.objects.create(
            status=ColetaItaipu.Status.OK, concluida_em=_utc(3),
            avisos=["O link de 05/2023 aponta para o mesmo arquivo de 04/2023; o mês 05/2023 fica sem relatório."],
        )
        r = self.client.get(reverse("obras:sobre"))
        self.assertNotContains(r, "Ainda não coletado")
        self.assertContains(r, "07/12/2026")
        self.assertContains(r, "05/12/2026")
        self.assertNotContains(r, "06/12/2026")
        self.assertContains(r, "03/12/2026")
        self.assertContains(r, "1 aviso da última coleta")
        self.assertContains(r, "o mês 05/2023 fica sem relatório")

    def test_so_uma_fonte_coletada(self):
        ColetaTribunal.objects.create(fonte=Fonte.TCU, status=ColetaTribunal.Status.OK, concluida_em=_utc(5))
        r = self.client.get(reverse("obras:sobre"))
        self.assertContains(r, "05/12/2026")
        self.assertContains(r, "Ainda não coletado", count=2)
