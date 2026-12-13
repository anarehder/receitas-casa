# Receitas da casa

Site estático (HTML, CSS e JavaScript puro, sem banco de dados) com quatro partes:

- **Cardápio**: o que tem hoje e a semana inteira, com almoço e jantar.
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

### Cardápio da semana (`data/cardapio.json`)

Cada dia tem `almoco` e `jantar` com os `id` das receitas. Para algo que não é receita, use `nota_almoco` ou `nota_jantar` (por exemplo `"Pizza fora"`).

Cada receita do cardápio entra **uma vez** na lista de compras, mesmo que se repita na semana.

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
