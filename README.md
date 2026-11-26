# Inventário Patrimonial

PWA para contar bens por local e tipo e registrar números patrimoniais por digitação ou câmera. Um banco novo começa sem locais nem itens. O catálogo inicial inclui Cadeira, Mesa, Projetor, Carteira, Quadro, Computador, CPU e Ar Condicionado. Ao atualizar um banco anterior ao catálogo inicial, a PWA acrescenta os tipos faltantes uma única vez. Esses tipos podem ser renomeados ou excluídos conforme as mesmas regras dos demais tipos. O inventário fica no IndexedDB do navegador, no perfil e na origem em que foi criado.

## Executar e testar

Use Node.js 24 ou superior e npm.

```sh
npm ci
npm run dev
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

Use o endereço localhost apresentado pelo Vite. A câmera e a geração de IDs precisam de um contexto seguro. Para experimentar a instalação e o modo offline, execute `npm run build` seguido de `npm run preview`.

O Playwright compila em `dist/` e serve o build de teste em `/escola/inventario/`. Os testes cobrem o roteiro de instalação em aparelhos emulados, cadastro, edição, integridade, exclusão, persistência, arquivos, câmera com stream sintético e uso offline após o Service Worker assumir a página. Para usar um Chrome instalado, aponte `PLAYWRIGHT_CHROMIUM_PATH` para o executável. Os testes unitários usam IndexedDB em memória e callbacks de câmera simulados.

## Publicar no GitHub Pages pela pasta docs

Mantenha o código-fonte na raiz do repositório. O comando abaixo gera a pasta `docs/`, incluindo o arquivo `.nojekyll`.

```sh
npm run build
```

A base padrão é `/inventario/`, configurada em `.env.production`. Se o repositório tiver outro nome, edite esse arquivo e use `/nome-do-repositorio/`. Use `/` para hospedar na raiz de um domínio. A base precisa começar e terminar com barra e define as URLs dos arquivos, a página inicial do manifesto e o escopo do Service Worker.

Envie o código-fonte e a pasta `docs/` para o GitHub, incluindo `docs/.nojekyll`. Em **Settings → Pages**, escolha **Deploy from a branch**, selecione `main` e **/docs**, e clique em **Save**. Acesse o endereço HTTPS exibido pelo GitHub. Depois de editar o app, repita o build e envie também as mudanças em `docs/`. [Configuração do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

Para testar a pasta de publicação localmente, execute `npm run preview` e abra o endereço que o Vite mostrar. Para gerar um build separado na raiz de outra hospedagem, use `INVENTARIO_BASE=/ npm run build -- --outDir dist`. As rotas usam hash e dispensam regras de reescrita. O IndexedDB é associado à origem, portanto mudar de domínio, protocolo ou porta exige exportar e restaurar os dados. Instâncias hospedadas na mesma origem compartilham o banco, mesmo sob bases diferentes.

## Instalar e coletar

Ao abrir a página inicial pela primeira vez no navegador de um Android, iPhone ou iPad, o inventário mostra o roteiro do aparelho. Use **Continuar para o inventário** para começar a coleta e guardar essa escolha no navegador. O roteiro pode ser consultado depois em **Locais → Instalar no celular**. Um inventário já cadastrado ou aberto pelo ícone da PWA vai direto para **Locais**.

- **Android/Chrome.** Use **Instalar aplicativo** quando o navegador oferecer o botão. Pelo menu do Chrome, procure **Instalar e criar atalho** ou **Adicionar à tela inicial**. [Ajuda do Google Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=pt-BR)
- **iPhone/Safari.** Toque em **Compartilhar** e escolha **Adicionar à Tela de Início**. Se aparecer, ative **Abrir como App da Web** antes de adicionar. [Manual do iPhone](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27)
- **Offline.** Abra a versão de produção com conexão e aguarde o cache inicial. O aviso **Aplicativo pronto para uso offline** aparece quando essa preparação é concluída pela primeira vez. Após o carregamento e o cache bem-sucedidos, cadastro, câmera, edição e arquivos ficam disponíveis sem rede. Quando houver uma atualização, termine a operação em andamento antes de usar **Atualizar aplicativo**.
- Cadastre um local, abra-o e adicione um tipo. A quantidade pode ser ajustada com **+**, **−** ou pelo campo numérico, que salva ao sair do campo ou pressionar Enter. Use **Abrir câmera** para ler etiquetas em sequência ou digite cada número manualmente. A leitura preserva zeros à esquerda e termina ao preencher a quantidade declarada.
- O armazenamento pode ser removido pelo navegador ou pelo sistema. A solicitação de armazenamento persistente depende do navegador e a concessão não substitui um backup.

## Backup e relatório

Em **Dados**, baixe o **backup JSON** e guarde-o em um local que possa acessar fora da PWA. Para restaurar, selecione o arquivo, confira o resumo e confirme a substituição integral. Exporte uma cópia dos dados atuais antes de substituir. O CSV destina-se ao setor de patrimônio. A última coluna contém uma lista JSON textual com os códigos e o CSV usa UTF-8 com BOM e separador ponto e vírgula.

No celular, a opção de download pode abrir uma prévia ou enviar o arquivo para a pasta de downloads do navegador. Se aparecer uma prévia no iPhone, procure **Compartilhar** e **Salvar em Arquivos**. Confirme que consegue selecionar o arquivo salvo no formulário de restauração. O download foi verificado no Chrome automatizado. A experiência em aparelhos reais está pendente.

## Checklist em aparelhos reais

Execute em **Android com Chrome** e **iPhone com Safari**. Registre modelo, versão, navegador e resultado de cada etapa.

- [ ] Abrir a página inicial via HTTPS com os dados do site limpos, conferir o roteiro do aparelho e abrir pelo ícone após instalar.
- [ ] Em um primeiro acesso separado, usar **Continuar para o inventário**, reabrir o navegador e conferir que vai direto para **Locais**.
- [ ] Permitir a câmera, conferir preferência pela traseira e ler etiquetas reais da escola. Repetir uma etiqueta, chegar ao limite e verificar que a câmera é liberada ao fechar ou sair da tela.
- [ ] Negar permissão ou usar uma etiqueta ilegível e registrar o patrimônio manualmente.
- [ ] Após o cache inicial, ativar modo avião, reabrir a PWA e cadastrar, editar e ler um novo código offline.
- [ ] Baixar JSON e CSV offline, verificar os arquivos e restaurar o JSON pelo seletor de arquivos.
- [ ] Fechar e reabrir a PWA, confirmando que os dados persistem.
# inventario
