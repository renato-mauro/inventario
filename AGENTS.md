# AGENTS.md — Diretrizes para implementação

## Missão
Implemente neste repositório uma primeira versão funcional da PWA de inventário patrimonial descrita em `SPEC.md`. Leia a especificação integralmente antes de iniciar. Não entregue apenas mockups: cadastro, persistência, leitura de códigos, instalação, operação offline e exportação/importação devem funcionar. Não crie backend, autenticação ou sincronização remota.

## Stack e restrições
- React + JavaScript (JSX), sem TypeScript; Vite; Bootstrap 5 e Bootstrap Icons instalados localmente; Dexie.js para IndexedDB; `@zxing/browser` e dependências necessárias para leitura de códigos; `vite-plugin-pwa` para manifest e Service Worker.
- Use versões estáveis compatíveis; consulte a documentação das versões instaladas em caso de dúvida. Mantenha lockfile e scripts npm. Não dependa de CDN em runtime.
- Hospedagem estática compatível com GitHub Pages, inclusive subdiretório de repositório; base configurável (ou relativa, quando compatível com a PWA) e navegação por hash. Não presuma nome do repositório ou domínio.
- Interface mobile-first em português do Brasil, acessível, com controles grandes, labels, foco visível e feedback claro. Não use dados fictícios na aplicação real.

## Organização sugerida
```
public/icons/
src/
  components/   # Header, QuantityInput, BarcodeScanner, ConfirmDialog
  pages/        # Home, Location, ObjectTypes, InventoryItem, DataManagement
  services/     # database, inventory, export, import
  App.jsx
  main.jsx
  style.css
tests/          # testes unitários e E2E
index.html
vite.config.js
package.json
README.md
SPEC.md
AGENTS.md
```
Adapte nomes se necessário, mantendo separação entre UI, persistência, validação e serialização. Não modifique a especificação silenciosamente; documente desvios e motivos. Não sobrescreva trabalho preexistente sem necessidade.

## Persistência e integridade
- Defina os três object stores de `SPEC.md` em Dexie com versão inicial 1 e índices para consultas por local/tipo e combinação única local/tipo. Use UUIDs gerados por `crypto.randomUUID()` em contexto seguro.
- Para unicidade de nomes, normalize conforme a especificação; use chaves normalizadas internas com índices únicos ou validação dentro de transações de escrita. Não exporte campos internos de indexação.
- Para códigos patrimoniais, utilize índice multiEntry não único para consulta quando útil; verifique unicidade global e alterações em transação de leitura/escrita envolvendo `itens`. Garanta unicidade também dentro do próprio array. Não confie apenas em validações de interface.
- Centralize operações de criação, alteração, exclusão e importação em serviços. Valide relações, quantidades e códigos antes da gravação. Trate erros e concorrência entre abas. Use consultas reativas (por exemplo `useLiveQuery` via `dexie-react-hooks`) ou atualização explícita após transação.
- Salve alterações válidas automaticamente. Evite gravar valores intermediários inválidos durante digitação. Não perca o último estado válido ao ocorrer erro. Solicite armazenamento persistente via API do navegador quando apropriado e disponível, sem tratar concessão como garantia.

## Leitura de códigos
- Use câmera traseira preferencialmente, com fallback para outra câmera; suportar códigos lineares comuns via ZXing (não presumir o padrão das etiquetas da escola). Aceitar digitação manual sempre.
- Iniciar captura por ação explícita; tratar permissão negada, falta de dispositivo, contexto inseguro e erros. Não solicitar câmera na inicialização.
- Em leitura contínua, deduplicar callbacks, serializar gravações e só emitir confirmação de sucesso após commit. Evitar mensagens repetidas a cada frame do mesmo código; sinalizar duplicata e local existente quando pertinente.
- Encerrar scanner e liberar todas as tracks de mídia ao sair da tela, atingir o limite, fechar scanner ou desmontar componente. Tratar início assíncrono interrompido. Não enviar imagens da câmera a terceiros.
- Não incrementar a quantidade total automaticamente ao escanear; respeitar a quantidade declarada.

## PWA e offline
- Configurar manifest: nome, nome curto, `lang: pt-BR`, `display: standalone`, start_url, scope, cores e ícones PNG válidos de 192 e 512 px, incluindo ícone maskable apropriado. Incluir ícone para Apple touch quando aplicável.
- Gerar Service Worker com precache dos assets locais necessários, inclusive decoder de códigos, CSS e fontes de ícones. Garantir escopo e URLs coerentes com base de deploy. Usar estratégia de atualização que não recarregue inesperadamente durante edição ou importação; avisar usuário quando atualização estiver disponível.
- Não depender de Background Sync ou instalação automática. Capturar `beforeinstallprompt` quando suportado e fornecer orientação manual para iOS/outros navegadores. Aplicação deve funcionar também sem instalação.
- Validar offline em build de produção servido localmente, não apenas no servidor de desenvolvimento. Não garantir funcionamento offline antes de cache concluído.

## Arquivos e segurança dos dados
- JSON conforme SPEC, com snapshot consistente e versão de esquema. Usar Blob e download acionado pelo usuário; liberar object URLs oportunamente. Tratar diferenças de download em dispositivos móveis e documentar limitações verificadas.
- Importação: parse e validação estrutural e semântica completos antes de gravar; mostrar resumo, solicitar confirmação explícita e recomendar backup. Substituir coleções em uma única transação; rollback integral em caso de erro. Nunca executar conteúdo importado.
- CSV conforme SPEC, com escape e mitigação de CSV injection (campos iniciados por =, +, -, @ ou caracteres de controle relevantes). JSON conserva valores originais. Não usar `dangerouslySetInnerHTML` para entrada de usuário.
- Não transmitir dados ou registrar números patrimoniais em logs externos. Não adicionar analytics, endpoints, credenciais ou serviços de nuvem.

## Testes obrigatórios
- Testes unitários de normalização, integridade, validação de importação e serialização CSV/JSON; testar serviços com IndexedDB de teste, por exemplo fake-indexeddb.
- Playwright: banco vazio, fluxo de cadastro, reutilização de tipos, edição, exclusão, duplicatas, limites de quantidade, persistência após recarga, exportação, restauração e rejeição de backup inválido sem perda dos dados.
- Teste offline em navegador com Service Worker ativo e cache concluído: recarregar, cadastrar, editar e exportar. Testar navegação sob subdiretório de hospedagem.
- Testar scanner com callbacks simulados ou mídia de teste, incluindo repetição, limite, falha de permissão e liberação de recursos. Distinguir claramente testes simulados de validação com câmera física.
- Preparar checklist manual para Android/Chrome e iPhone/Safari: instalação, standalone, leitura de etiquetas reais, offline, download/importação e reabertura. Não declarar testes em aparelhos reais sem tê-los executado.

## Entrega e documentação
1. Inspecione repositório e ferramentas; crie estrutura e dependências necessárias.
2. Implemente persistência, regras e testes; depois UI, scanner, importação/exportação e PWA.
3. Execute instalação de dependências, testes unitários, build, lint e testes E2E; corrija falhas. Disponibilize scripts `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`, `npm test` e `npm run test:e2e`.
4. Escreva README em português com instalação, execução, testes, publicação estática, instalação no celular, funcionamento offline, backup e limitações. Inclua instruções para configurar base/escopo do GitHub Pages; se criar workflow de deploy, não publique sem solicitação explícita.
5. Ao finalizar, informe arquivos principais, decisões tomadas, comandos executados, resultado real dos testes e pendências. Se alguma ferramenta, dependência ou navegador não estiver disponível, descreva o bloqueio; não invente resultados.

## Definição de pronto
Todos os critérios de aceitação de SPEC devem estar implementados e os testes automatizados disponíveis devem passar. Validação física em Android e iPhone permanece uma etapa explicitamente registrada até ser realizada. Prefira solução pequena, legível e robusta; não acrescente funcionalidades fora do escopo.
