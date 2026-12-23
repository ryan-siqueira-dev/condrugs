# Journal Web

Adaptação pessoal independente do [PsychonautWiki Journal para iOS](https://github.com/isaakhanimann/psychonautwiki-journal-ios), revisão ad39249a. A interface web usa React, TypeScript e Vite. O catálogo de 289 nomes, sinônimos e categorias foi extraído de substances.json. O ícone veio do AppIcon original. Copyright 2022 Isaak Hanimann. Consulte a licença GPL-3.0-or-later em public/COPYING.txt.

## Uso no PC e no iPhone

Conecte o Tailscale e abra o endereço privado do Journal indicado por `tailscale serve status` nos dois aparelhos. No Safari do iPhone, use Compartilhar → Adicionar à Tela de Início → Abrir como App da Web. Abra pelo ícone e faça o primeiro login com o PC ligado. Aguarde “Sincronizado”. A sessão bloqueia após cinco minutos sem atividade. Salve antes de sair.

O PC também aceita http://127.0.0.1:4188. Cada origem e cada perfil de navegador mantêm seu próprio cache. Prefira o endereço HTTPS nos dois aparelhos. Se o PC estiver desligado ou inacessível, abra um app já usado com conexão. Alterações salvas permanecem no aparelho até a próxima sincronização com o diário desbloqueado. O navegador pode remover o armazenamento local.

## Operação

Os comandos de gerenciamento são executados nesta pasta.

```sh
docker compose up -d --build
docker compose ps
docker compose logs -f
docker compose restart
docker compose down
```

O Compose lê apenas JOURNAL_EMAIL, JOURNAL_HASH e JOURNAL_SECRET de .env para o servidor. A cópia original de acesso está dois diretórios acima, em acesso-journal.local. Guarde as credenciais no gerenciador de senhas. Nunca publique esses arquivos. Em uma instalação **nova e vazia**, gere credenciais com `node scripts/credentials.mjs seu@email.com` e copie somente as linhas JOURNAL_ do .env.local para .env com permissão 600. Trocar a senha não converte dados antigos.

O acesso remoto usa Tailscale Serve no host. Confira com `tailscale serve status`. Para refazer somente a rota deste projeto, execute `sudo tailscale serve --bg --https=8443 http://127.0.0.1:4188`. Para remover apenas essa rota, use `sudo tailscale serve --https=8443 off`. Preserve os outros serviços do host. O acesso depende das permissões da rede privada e do login do Journal.

## Dados e sincronização

O navegador envia as credenciais ao servidor local ao entrar e renovar a sessão. O servidor confere o hash scrypt, emite um token de cinco minutos e recebe o diário cifrado em /api/journal. O navegador usa PBKDF2 e AES-GCM e mantém uma cópia local e a última versão compartilhada no IndexedDB. O SQLite guarda a versão e o conteúdo cifrado. O limite de envio é 32 MiB incluindo o envelope.

A sincronização roda ao desbloquear, salvar, recuperar a conexão, voltar ao app e a cada dez segundos enquanto visível. Com um formulário aberto, fecha-se o formulário antes de aplicar atualizações externas. Uma gravação com versão desatualizada exige nova leitura. Alterações independentes são combinadas. Conflitos entre edições da mesma experiência, inclusive edição contra exclusão, preservam uma cópia com “Revisar” no título. Compare, edite e remova as cópias dispensáveis.

## Backup e recuperação

O volume journal_diary persiste após reiniciar ou executar `docker compose down`. **Não use down -v** se quiser manter os dados. A partir da primeira gravação no servidor, o processo verifica a cada hora e ao iniciar se há um snapshot SQLite do dia (UTC). Os arquivos ficam em backups/ por 30 dias. O indicador de saúde do container sinaliza erro na geração. Mantenha uma cópia fora do PC para o caso de falha do disco.

Em Ajustes, exporte também o backup JSON criptografado. Para migrar da versão anterior, exporte em cada navegador ou app que contenha dados e importe no endereço novo usando a senha da exportação. A importação adiciona experiências novas e favoritos, preservando edições e exclusões locais. Também aceita JSON web v1 sem senha. Os arquivos SQLite não são JSON.

Para recuperar um snapshot sem substituir o banco ativo, copie o arquivo selecionado para uma pasta temporária privada com o nome journal.sqlite. Com Node 24 ou superior e o frontend compilado, inicie `HOST=127.0.0.1 PORT=4190 DATA_DIR=/caminho/da/pasta node --env-file=.env server.mjs`. Em um perfil descartável, abra http://127.0.0.1:4190, entre, valide os dados e exporte o JSON. Encerre o servidor temporário. Importe no app principal para adicionar itens ausentes. Para recuperar uma edição ou exclusão já sincronizada, recrie a experiência com um novo identificador no diário principal.

## Testes

Use Node 24 ou superior, npm ci e npm run build. Execute npm test e npm run test:sync com Chromium e WebKit do Playwright instalados. CHROME_PATH e WEBKIT_PATH aceitam caminhos alternativos. Os testes iniciam servidores isolados com SQLite temporário e credenciais fictícias. Para testar a aplicação completa manualmente, use Docker Compose. O servidor Vite isolado não inclui a API SQLite.
