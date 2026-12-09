"""Inter servida pelo próprio site (docs/ui/DESIGN.md D11)."""

import re
from pathlib import Path

from django.contrib.staticfiles import finders
from django.test import TestCase
from django.urls import reverse

FONTE = "obras/fonts/inter-latin-wght-normal.woff2"


class FonteInterTest(TestCase):
    def test_base_faz_preload_da_inter_servida_pelo_site(self):
        h = self.client.get(reverse("obras:sobre")).content.decode()
        self.assertRegex(h, rf'<link rel="preload" href="/static/{re.escape(FONTE)}" as="font" type="font/woff2" crossorigin>')
        self.assertNotIn("fonts.googleapis", h)

    def test_arquivos_da_fonte_e_licenca_estao_em_static(self):
        for nome in (FONTE, "obras/fonts/inter-latin-ext-wght-normal.woff2", "obras/fonts/inter-LICENSE.txt"):
            caminho = finders.find(nome)
            self.assertTrue(caminho, nome)
        self.assertEqual(Path(finders.find(FONTE)).read_bytes()[:4], b"wOF2")

    def test_css_compilado_declara_a_inter_com_url_que_existe(self):
        css_path = Path(finders.find("obras/css/app.css"))
        urls = re.findall(r"@font-face\{font-family:Inter;[^}]*src:url\(([^)]+)\)", css_path.read_text())
        self.assertEqual(len(urls), 2)
        for url in urls:
            self.assertTrue((css_path.parent / url).resolve().is_file(), url)
