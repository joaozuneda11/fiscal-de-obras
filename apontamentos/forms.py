from django import forms

from obras.models import Municipio


class BuscaMunicipio(forms.Form):
    """Caixa "Município" do painel do mapa: abre o painel de qualquer município do PR, com ou sem apontamento."""

    municipio = forms.TypedChoiceField(label="Município", required=False, coerce=int, empty_value=None)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["municipio"].choices = [("", "Escolha um município")] + list(
            Municipio.objects.order_by("nome_normalizado").values_list("cod_ibge", "nome")
        )
