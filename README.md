# Receitas da casa

Site estático (HTML, CSS e JavaScript puro, sem banco de dados) com quatro partes:

- **Cardápio**: o próximo almoço em destaque e as semanas planejadas, com almoço, jantar e o que deixar pronto.
- **Receitas**: o caderno de receitas, com busca por nome ou ingrediente e filtro por categoria.
- **Lista de compras**: montada sozinha a partir das receitas do cardápio, separada dos lanches de sempre, com um botão para copiar tudo.
- **Gastos**: os cupons fiscais das compras, com o total por mês e por seção do mercado.

Tudo o que aparece no site vem dos arquivos da pasta `data/`. Para mudar o site, basta editar esses arquivos.

## Como editar

### Receitas (`data/receitas.json`)

Cada receita tem um `id` (sem espaços nem acentos, é usado no endereço e no cardápio):

```json
{
  "id": "bolo-de-cenoura",
  "nome": "Bolo de cenoura",
  "categoria": "Lanche",
  "tempo": 50,
  "porcoes": 10,
  "descricao": "Com cobertura de chocolate.",
  "ingredientes": [
    { "item": "Cenoura", "quantidade": 3, "unidade": "un", "secao": "Hortifrúti" },
    { "item": "Sal", "quantidade": null, "unidade": "a gosto", "secao": "Mercearia", "lista": false }
  ],
  "preparo": ["Primeiro passo.", "Segundo passo."]
}
```

- `secao` agrupa o ingrediente na lista de compras (Hortifrúti, Açougue, Laticínios, Mercearia, Padaria, Limpeza).
- `"lista": false` deixa o ingrediente fora da lista de compras (coisas que sempre tem em casa, como sal e óleo).
- `naHora` (opcional) são os passos para preparar algo que saiu do freezer, e `servir` é uma sugestão de acompanhamento.
- `foto` (opcional) é o caminho de uma imagem em `assets/fotos/`, e `fonte` (opcional) é a receita original: `{ "nome": "Site", "url": "https://..." }`.

### Cardápio das semanas (`data/cardapio.json`)

O arquivo guarda uma ou mais semanas. O site abre na primeira semana que ainda não terminou, e dá para trocar de semana no cardápio e na lista.

```json
{
  "semanas": [
    {
      "nome": "Semana de 14 a 20 de dezembro",
      "inicio": "2026-12-14",
      "dias": [
        { "dia": "Segunda", "data": "2026-12-14", "almoco": ["arroz-soltinho", "carne-de-panela"], "nota_jantar": "Resto do almoço" },
        { "dia": "Terça", "data": "2026-12-15", "almoco": ["bife-acebolado"], "jantar": ["macarrao-com-sardinha"] },
        { "dia": "Fim de semana", "data": "2026-12-19", "almoco": ["peixe-grelhado"], "opcional": true, "nota": "Se não formos comer fora" }
      ],
      "congelar": ["pate-de-frango", "hamburguer-caseiro"]
    }
  ]
}
```

- `almoco` e `jantar` levam os `id` das receitas. Para algo que não é receita, use `nota_almoco` ou `nota_jantar`.
- Um dia com `"opcional": true` aparece listrado no cardápio, e os ingredientes dele vão para um bloco separado da lista de compras.
- `congelar` são os lanches para deixar prontos na semana. Os ingredientes deles entram na lista.
- Cada vez que um prato aparece, os ingredientes entram de novo na lista. Receitas com `"porSemana": true` (arroz e feijão, feitos em uma leva só) entram uma vez por semana.

### Lanches de sempre (`data/lista.json`)

`lanches` são os itens básicos de toda semana. `extras` é para o que precisa comprar só desta vez.

### Cupons fiscais (`data/compras.json`)

```json
{
  "exemplo": false,
  "cupons": [
    {
      "data": "2026-12-12",
      "mercado": "Nome do mercado",
      "total": 183.61,
      "itens": [
        { "item": "Banana", "secao": "Hortifrúti", "valor": 6.90 }
      ]
    }
  ]
}
```

- `data` no formato ano-mês-dia.
- `total` é o valor do cupom. Se faltar, o site soma os itens.
- Os cupons que vêm no repositório são de exemplo. Apague-os e mude `"exemplo"` para `false` quando colocar os seus.

## Ver no computador

O site lê os arquivos JSON, então precisa de um servidor local (abrir o `index.html` direto não funciona):

```bash
npx serve .
# ou
python3 -m http.server 8000
```

## Publicar no Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório `receitas-casa`.
2. Framework: **Other**. Não precisa de comando de build nem de pasta de saída.
3. Clique em Deploy. A cada alteração enviada para o GitHub, o Vercel publica de novo.
