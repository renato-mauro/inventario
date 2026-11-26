# Especificação funcional — Inventário Patrimonial

## 1. Objetivo
Aplicação web mobile-first para levantamento físico de objetos em uma escola, sem cadastro patrimonial prévio. O resultado é uma lista para entrega ao setor de patrimônio. A aplicação é uma SPA instalável como PWA, sem aplicativo nativo, autenticação, backend ou sincronização remota nesta versão.

## 2. Fluxo principal
1. Abrir a aplicação e, opcionalmente, instalá-la na tela inicial do celular.
2. Cadastrar um local (ex.: Sala D308) ou selecionar um local existente.
3. Selecionar um tipo de objeto já cadastrado ou criar um novo (ex.: Carteira, Projetor, Ar-condicionado).
4. Informar a quantidade total de objetos daquele tipo no local.
5. Opcionalmente registrar números patrimoniais por digitação ou leitura de código de barras pela câmera.
6. Retornar ao local e repetir para outros tipos, ou cadastrar outro local.
7. Exportar o levantamento completo em JSON e, quando desejado, em CSV.

Um banco novo começa sem locais nem itens e traz oito tipos no catálogo: Cadeira, Mesa, Projetor, Carteira, Quadro, Computador, CPU e Ar Condicionado. Os tipos iniciais seguem as mesmas regras de edição e exclusão dos demais. Na atualização de um banco anterior ao catálogo inicial, os tipos faltantes são incluídos uma única vez, respeitando a unicidade de nomes e mantendo os vínculos existentes. Todos os dados ficam no celular, em IndexedDB. Não se exige conexão durante a coleta após o primeiro carregamento online completo.

## 3. Telas

### 3.1 Início
- Listar locais com nome, quantidade total de objetos e número de tipos.
- Pesquisar locais, cadastrar, renomear e excluir locais.
- Acessar um local ou a tela Dados.
- Exibir estado vazio com instrução para cadastrar o primeiro local.
- Oferecer orientação para instalação da PWA conforme o navegador.

### 3.2 Local
- Mostrar nome do local e total de objetos.
- Listar tipos registrados, quantidade total e quantidade com identificação patrimonial.
- Adicionar tipo, editar ou excluir item e retornar à tela inicial.

### 3.3 Seleção de tipos
- Exibir catálogo global de tipos, com pesquisa e criação de novo tipo.
- Não oferecer novamente tipos já vinculados ao local, salvo para abrir seu item existente.
- Permitir renomear um tipo global (alteração refletida em todos os locais) e excluir tipos sem utilização. Não excluir tipos em uso sem tratamento explícito de suas referências.
- Criar novo tipo e respectivo item com quantidade inicial 1 em uma transação.

### 3.4 Item
- Mostrar local, tipo, quantidade e número de patrimônios registrados.
- Permitir editar a quantidade diretamente com teclado numérico e botões +/−; quantidade inteira positiva.
- Listar, adicionar, corrigir e remover números patrimoniais.
- Aceitar quantidade sem qualquer número patrimonial; o número de identificações pode ser menor que o total.
- Leitura contínua pela câmera: após leitura válida, registrar o código, fornecer feedback visual e, se possível, sonoro; continuar a leitura até encerramento ou atingir a quantidade informada.
- Em caso de câmera indisponível, acesso negado ou etiqueta ilegível, preservar a entrada manual.
- Salvar alterações válidas imediatamente; indicar falhas de gravação e não apresentar dado não persistido como salvo.

### 3.5 Dados
- Exportar backup completo JSON por download local.
- Importar JSON previamente exportado, validando antes de alterar o banco. Nesta versão, a importação substitui integralmente os dados após confirmação explícita; não faz mesclagem. Recomendar exportação do estado atual antes da substituição.
- Exportar CSV legível para o setor de patrimônio.
- Mostrar aviso de que armazenamento local não substitui backup e pode ser removido pelo navegador/sistema.

## 4. Modelo de dados

| Object store | Campos |
|---|---|
| `locais` | `id`, `nome` |
| `tipos` | `id`, `nome` |
| `itens` | `id`, `localId`, `tipoId`, `quantidade`, `patrimonios` |

IDs são UUIDs (strings). `patrimonios` é um array de strings. `quantidade` é inteiro positivo seguro em JavaScript. Cada combinação (`localId`, `tipoId`) é única. Referências devem apontar para registros existentes.

### Regras de integridade
- Nomes não vazios, aparados; não permitir nomes duplicados de locais ou de tipos após normalização Unicode NFC, remoção de espaços externos e comparação sem distinção de maiúsculas/minúsculas.
- Preservar zeros à esquerda e conteúdo textual dos patrimônios; remover somente espaços externos. Não converter para número.
- Um patrimônio não pode ocorrer mais de uma vez no inventário, inclusive em locais e tipos diferentes; comparação exata após remoção de espaços externos.
- A quantidade de patrimônios não pode exceder a quantidade total. Bloquear redução abaixo do número de códigos registrados; usuário pode remover códigos primeiro.
- Remover um local remove seus itens, mas preserva os tipos globais. Excluir item não exclui o tipo.
- Exclusões e substituição de dados exigem confirmação. Operações relacionadas devem ser atômicas.
- Repetição de leitura do mesmo código não cria duplicata nem incrementa quantidade. Informar onde um código já está registrado quando possível.

## 5. Exportação e importação

### JSON (versão 1)
Formato lógico e independente da implementação do IndexedDB:

```json
{
  "version": 1,
  "exportadoEm": "2026-11-26T21:00:00.000Z",
  "locais": [{"id":"a76d7d99-803a-4cc3-8152-fc99171d2501","nome":"Sala D308"}],
  "tipos": [{"id":"037d3c5e-f210-4c37-bda3-18624d0bb710","nome":"Carteira"}],
  "itens": [{"id":"3d48856c-7bb2-47c9-8171-0d65c56957bc","localId":"a76d7d99-803a-4cc3-8152-fc99171d2501","tipoId":"037d3c5e-f210-4c37-bda3-18624d0bb710","quantidade":30,"patrimonios":["001245","001246"]}]
}
```

O arquivo deve conter todas as coleções, inclusive tipos sem utilização. Nome sugerido: `inventario-AAAA-MM-DD-HHmmss.json`. Validar versão, estrutura, tipos, UUIDs, unicidade, referências e regras de integridade antes da importação; se inválido, não alterar nenhum registro. Exportar snapshot consistente em transação de leitura. JSON é o formato canônico e preserva os dados sem perdas.

### CSV
Uma linha por combinação de local e tipo. Cabeçalhos: `Local;Tipo;Quantidade;Quantidade identificada;Quantidade sem identificação;Patrimônios`. Na última coluna, reunir os códigos em uma lista JSON textual para evitar ambiguidade. Utilizar UTF-8 com BOM, separador ponto e vírgula e escape correto de aspas, delimitadores e quebras de linha. Mitigar interpretação de fórmulas em campos controlados pelo usuário ao abrir em planilhas. CSV é relatório, não backup; importação CSV fora do escopo.

## 6. Requisitos não funcionais
- Interface em português do Brasil, responsiva, confortável em telas pequenas e operável por toque.
- Instalação PWA com nome, ícones, modo standalone e manifest válido. Oferecer instrução manual no iOS e instalação nativa do navegador quando disponível.
- Funcionar offline após instalação/carregamento e cache bem-sucedidos: navegação, edição, leitura de códigos e exportação/importação.
- HTTPS em produção (localhost para desenvolvimento); acesso à câmera depende de permissão e suporte do navegador.
- Não depender de CDN, fontes remotas, serviços externos de leitura de códigos ou telemetria.
- Dados persistem após recarga e fechamento/reabertura no mesmo perfil/origem. Não prometer persistência absoluta diante de limpeza de dados ou políticas de armazenamento.
- Exibir erros de persistência, importação, exportação e câmera em português. Evitar perda silenciosa.

## 7. Critérios de aceitação
- Iniciar sem locais nem itens e com os oito tipos iniciais; cadastrar Sala D308, selecionar Carteira e informar 30 unidades e dois códigos com zeros à esquerda.
- Adicionar Projetor com uma unidade, sem patrimônio; cadastrar outro local e reutilizar Carteira.
- Bloquear duplicatas de códigos, nomes equivalentes e combinações local/tipo; bloquear quantidade inferior aos códigos.
- Editar e excluir registros com as regras de integridade previstas.
- Recarregar e reabrir mantendo o estado; operar offline após cache inicial.
- Exportar JSON e CSV corretos; restaurar JSON exportado; rejeitar arquivo inválido sem alterar dados existentes.
- Instalar e executar em modo standalone em dispositivos compatíveis; testar câmera real e digitação alternativa.

## 8. Fora do escopo
API remota, upload, autenticação, múltiplos usuários, consolidação entre celulares, sincronização, cadastro oficial de bens, fotografias, geolocalização e relatórios avançados. A futura API poderá receber o mesmo formato JSON versionado, sem ser implementada agora.
