# Custeio da Vertical Clube — painel operacional

Painel de leitura para o modelo de custeio de tecnologia da Vertical Clube
(Ybera Group). Mostra quanto custou cada implementação de 2026, em que
situação ela está, e como o esforço se distribuiu entre construir e manter.

**Uso interno.** Nível tático — não é a visão para diretoria.

---

## O que este repositório contém

| Arquivo | Papel |
|---|---|
| `index.html` | O painel inteiro — HTML, CSS e JS num arquivo só, sem build |
| `api/custeio.js` | Função serverless que faz proxy do webhook do n8n |
| `README.md` | Este arquivo |

**O que não está aqui:** nenhum dado. Custo por iniciativa, nomes e horas
apontadas vivem no webhook, protegidos por token. O repositório guarda só
a camada de apresentação.

---

## Arquitetura

```
Azure DevOps (Analytics OData)
        ↓
   n8n — pipeline de custeio (agendado)
        ↓
Google Sheets — abas Raw_Acumulado, Raw_Itens, Raw_Sprints, Log_Extracao
        ↓
   n8n — webhook "Custeio Dashboard"  (Header Auth)
        ↓
Vercel — /api/custeio  (guarda o token, faz proxy)
        ↓
        index.html
```

O token do n8n fica em variável de ambiente na Vercel e nunca chega ao
navegador. O painel chama a própria origem (`/api/custeio`), então não
existe CORS para resolver.

---

## Configuração na Vercel

Em **Settings → Environment Variables**, defina as três:

| Nome | Valor |
|---|---|
| `N8N_CUSTEIO_URL` | URL de produção do webhook no n8n |
| `N8N_CUSTEIO_TOKEN` | O token configurado na credencial Header Auth |
| `N8N_CUSTEIO_HEADER` | `x-api-key` |

> Variável nova só vale em deploy novo. Depois de adicionar, redeploy.

**Framework Preset** precisa estar em `Other`. Em modo estático puro a
pasta `api/` não é executada e o painel não carrega.

---

## Como o painel lê os dados

Seis abas:

| Aba | O que responde |
|---|---|
| **Painel** | Situação do envelope, esforço e cobertura de apontamento por sprint |
| **Iniciativas** | Custo de cada implementação, com situação e escopo. Clique abre o detalhe |
| **Sprints** | Envelope, horas e aderência período a período |
| **Estimativa** | Dispersão estimado × real e quem mais desviou |
| **Pessoas** | Distribuição de esforço — leitura de capacidade, não de produtividade |
| **Itens** | Base bruta, uma linha por task ou bug |

Toda tabela é ordenável por qualquer coluna e exporta CSV.

---

## Como ler os números

**O envelope vem da folha.** O custo total por sprint é a soma do custo de
cada pessoa, com encargos conforme o regime. Fechado e reconciliável.

**A distribuição vem do esforço efetivo** — horas registradas em cada item.
Onde a entrega foi concluída mas o registro não aconteceu, a estimativa do
planning entra como substituto declarado. Hoje ~96% do custo se apoia em
registro real; o campo `PctApontado` mostra isso por iniciativa.

**Situação** vem do estado do work item no board:

| Estado no DevOps | Rótulo |
|---|---|
| Done | Entregue |
| Removed | Abandonada |
| Impediment | Travada |
| demais | Em andamento |

Sustentação e itens sem vínculo vão como **Operacional** — não são
iniciativa.

---

## Limitações declaradas

**Não é ROI.** O modelo calcula custo, não retorno. Não existe linha de base
de benefício capturada antes das entregas, então não há como dizer se uma
iniciativa valeu o que custou.

**Envelope é proxy.** Todas as sprints usam a composição de equipe de hoje.
O valor absoluto de iniciativas antigas é aproximação; o **ranking relativo**
é o uso válido.

**Precisão da distribuição: ±13%.** O total é exato e reconcilia com a folha.
A repartição entre iniciativas carrega essa margem.

**Overhead em 0%.** Licenças e infraestrutura ficam em outra área e ainda não
foram levantadas. O envelope está subestimado nessa medida.

**Coeficientes de regime em padrão de mercado**, em validação com o
Financeiro. Ajuste esperado abaixo de 2% do total.

**A sprint corrente não aparece** enquanto o trabalho não for executado — sai
do cálculo automaticamente para não distorcer.

---

## Aba Pessoas — leitura correta

O custo exibido por pessoa é o custo das **iniciativas que ela tocou**,
rateado por esforço. Não é o que a pessoa custa, nem medida de entrega.
Escopo, senioridade e função mudam completamente o número.

Serve para enxergar cobertura de apontamento e distribuição entre construir
e manter. Qualquer outro uso é leitura errada.

---

## Rodando local

Abrir o `index.html` direto do disco não funciona: o `fetch` para
`/api/custeio` falha sem servidor. Use a CLI da Vercel:

```
vercel dev
```

Assim as funções em `api/` rodam localmente e as variáveis de ambiente do
projeto são carregadas.

---

## Quando algo quebrar

| Sintoma | Causa provável |
|---|---|
| Tela de carregamento com erro de configuração | Variáveis não definidas ou deploy antigo |
| `502 · o n8n respondeu 403` | Token divergente entre Vercel e credencial do n8n |
| `504 · o n8n não respondeu em 25s` | Workflow do webhook inativo, ou Sheets lento |
| Faixa âmbar "extração não fechou" | Problema no pipeline de custeio, não no painel |
| Números velhos | Compare `meta.extraido` com `meta.servidoEm` — o pipeline não rodou |

---

## Documentação relacionada

A nota metodológica completa (`MODELO_CUSTEIO.md`) e o code node do pipeline
vivem fora deste repositório — são artefatos internos do time de Produto.

---

*Vertical Clube · Ybera Group · Time de Produto & Agilidade*
