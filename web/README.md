# Journal Web

Adaptação pessoal independente do [PsychonautWiki Journal para iOS](https://github.com/isaakhanimann/psychonautwiki-journal-ios), revisão ad39249a. A interface web usa React, TypeScript e Vite. O catálogo e a lógica das experiências, curvas e classificações vêm da versão aberta 11.11. As telas públicas na [App Store](https://apps.apple.com/br/app/psychonautwiki-journal/id1582059415) serviram de referência visual para a versão web. O ícone veio do AppIcon original. Copyright 2022 Isaak Hanimann. Consulte a licença GPL-3.0-or-later em public/COPYING.txt.

A [auditoria por tela](docs/auditoria-ios.md) relaciona os destinos Swift às telas React e descreve as diferenças conhecidas.

## Produção na Vercel e no Supabase

Abra [ConDrugs](https://condrugs.vercel.app) em todos os aparelhos. No iPhone, adicione o novo endereço à Tela de Início e entre pelo ícone com o e-mail e a senha habituais. Selecione a opção de manter o acesso e aguarde “Sincronizado”. O login salvo e alterações offline pertencem à origem anterior. Guarde o app antigo até conferir os registros e exportar eventuais alterações pendentes. A cópia local em Docker é independente. Evite editar nas duas versões.

A raiz de publicação é `web/`. A Vercel usa `JOURNAL_EMAIL`, `JOURNAL_HASH`, `JOURNAL_SECRET` e `DATABASE_URL` como segredos do servidor. A URL aponta para o pooler transacional do Supabase com o usuário `condrugs_app`. O certificado público em `api/_ca.js` é o Supabase Root 2021 CA. O banco precisa da migração em `supabase/migrations`, de uma senha exclusiva para a função de banco e de uma linha inicial em `condrugs.journal` com id 1, revisão e envelope cifrado originais. Só habilite a produção depois de conferir essa cópia.

A API aceita até 4 MiB por envelope cifrado. Na primeira alteração do dia, o banco guarda a versão anterior em `condrugs.history` e descarta cópias com 30 dias ou mais. Exporte também backups criptografados pelo app. Para testar com uma sessão fictícia, rode `node --env-file=/caminho/privado/cloud.env tests/cloud.mjs` com a URL do banco já inicializado. O teste cria e revoga uma autorização temporária e verifica a rejeição de uma revisão inválida.

## Alternativa local com Docker no PC e no iPhone

Conecte o Tailscale e abra o endereço privado do Journal indicado por `tailscale serve status` nos dois aparelhos. No Safari do iPhone, use Compartilhar → Adicionar à Tela de Início → Abrir como App da Web. Abra pelo ícone e faça o primeiro login com o PC ligado. Aguarde “Sincronizado”. Salve antes de sair.

O PC também aceita http://127.0.0.1:4188. Cada origem e cada perfil de navegador mantêm seu próprio cache. Prefira o endereço HTTPS nos dois aparelhos. Se o PC estiver desligado ou inacessível, abra um app já usado com conexão. Alterações salvas permanecem no aparelho até a próxima sincronização com o diário desbloqueado. O navegador pode remover o armazenamento local.

Se aparecer **Atualização disponível**, salve os formulários, toque em **Atualizar** e desbloqueie o diário novamente nos dois aparelhos. O servidor exige o cabeçalho `X-Journal-Schema: 4` nas leituras e gravações do diário. Versões antigas recebem HTTP 426 para impedir que apaguem os novos campos. O formato do envelope criptografado continua na versão 2.

### Manter o acesso

**Manter conectado neste aparelho** vem marcado na tela de login. Entre uma vez no navegador do PC e outra pelo ícone do app no iPhone. Aguarde **Sincronizado** e confirme em **Ajustes** que aparece **Acesso salvo neste aparelho**. O diário reabre sem senha, inclusive offline, e o bloqueio automático fica desativado. Quem tiver acesso ao seu aparelho desbloqueado poderá ler o diário. Em um aparelho compartilhado, desmarque a opção antes de entrar.

- Para exigir confirmação ao reabrir, use **Ajustes → Proteger com chave de acesso** após salvar o login. Informe a senha do diário e confirme a criação e o uso da chave. O navegador e o autenticador precisam oferecer WebAuthn com PRF. Use HTTPS ou localhost. A verificação pode usar PIN ou biometria. A opção ativa o bloqueio temporário e cifra as chaves locais e a autorização do aparelho. Guarde a senha. Se a ativação falhar, o login automático permanece ativo até você bloquear o diário.
- **Ajustes → Bloquear diário** remove as chaves salvas nesse perfil e fecha as outras abas que usam esse acesso. No PC, **Bloquear** faz o mesmo. As entradas cifradas e as alterações pendentes ficam no aparelho. O bloqueio também funciona offline.
- A autorização do servidor é renovada durante o uso. Após 180 dias sem renovação, ao apagar os dados do site ou ao perder o cookie, será preciso entrar novamente com conexão. Uma cópia já desbloqueada offline continua acessível até o bloqueio local ou a próxima verificação no servidor.
- Se o diário já estiver neste aparelho, você pode desbloqueá-lo mesmo sem conexão com o PC. Com a opção marcada, deixe o diário aberto até sincronizar. O app salva o acesso assim que o servidor confirma o login. Fechar ou bloquear antes disso cancela a tentativa.
- Enquanto o acesso estiver pendente ou se você desmarcar a opção, o diário pedirá a senha ao reabrir ou após o prazo local de **Ajustes → Bloqueio temporário**. O padrão é de cinco minutos. Também é possível escolher 10, 30, 60 minutos ou bloquear assim que a página ficar oculta.

## Diário

<p>
  <img src="docs/diario.png" width="29%" alt="Diário com indicadores de cor">
  <img src="docs/experiencia.png" width="29%" alt="Experiência com curvas sobrepostas">
  <img src="docs/estatisticas.png" width="29%" alt="Gráfico empilhado das administrações">
</p>

Capturas do WebKit com dados fictícios. A interface inicia em modo discreto. Em **Ajustes**, toque três vezes rapidamente no olho para exibir ou ocultar **Substâncias** e **Segurança**. A busca no diário, os favoritos, o calendário e as estatísticas ficam disponíveis nos dois modos.

- Use **+** para registrar uma substância. Confira a via, a unidade e o horário. O diário sugere uma experiência próxima com base na primeira e na última administração. É possível escolher outra ou criar uma nova.
- Em **Dose**, a escala mostra as faixas da PsychonautWiki para a substância e a via selecionadas. Ao digitar, a cor e o texto indicam a faixa do valor central. São referências gerais, sem previsão do efeito individual. Toque na unidade para editá-la. A entrada direta não converte unidades. Uma medida personalizada usa o valor por unidade cadastrado, quando conhecido. Deixe a dose vazia para registrar uma quantidade desconhecida ou ative **Estimativa** para informar a margem.
- Abra um registro para editar. Para adicionar notas com horário, avaliações e localização opcional, use o lápis da experiência. O relógio alterna o formato dos horários. Os atalhos `/#latest`, `/#new` e `/#search` abrem a experiência mais recente, um novo registro e a busca. O painel do diário destaca o último registro nas 12 horas anteriores enquanto a página estiver aberta. Essa janela organiza a lista e não estima a duração de efeitos.
- Em **Dose → Registros recentes**, confira até cinco registros pessoais da mesma substância e via. **Copiar quantidade** preenche medidas compatíveis, incluindo a margem de incerteza. Confira o formulário antes de salvar. Medidas personalizadas ficam de fora e o histórico de MDMA é apenas para consulta.
- **Ajustes → Vibrar ao salvar** aparece quando o navegador oferece vibração. A preferência vale apenas naquele navegador.
- Toque nas curvas para ver o horário e as fases estimadas. Em **Duração e limites da estimativa**, amplie o gráfico e consulte os intervalos de cada via. As opções de **Ajustes** permitem separar os registros repetidos, normalizar a altura por substância e via e ocultar os pontos de classificação.
- **Dose acumulada** agrupa registros próprios repetidos na mesma experiência. Os totais ficam separados por via. Uma quantidade ausente ou unidades incompatíveis tornam o total desconhecido. Os registros individuais continuam visíveis.
- **Estatísticas** permite selecionar experiências, administrações ou dosagem. O ícone de pulso abre as janelas de tolerância. O calendário altera a data final e cada linha abre o histórico da substância.

- **Ajustes → Unidades personalizadas** cria, edita e arquiva medidas. Atualizar uma definição não altera registros anteriores. A importação do iOS restaura a biblioteca do arquivo original. Reimportar o arquivo antigo pode recuperar unidades que não eram salvas por versões anteriores.
- Deslize uma linha para a esquerda ou abra o menu de contexto para alternar o favorito ou excluir com confirmação. No editor, use uma avaliação geral sem horário ou marque notas com cores no gráfico.
- O mapa é opcional. Ao tocar em **Abrir mapa online**, o navegador pede imagens da região ao OpenStreetMap, que recebe o IP e a área consultada. Para manter a localização local e no diário cifrado, use apenas o nome ou o GPS, sem abrir o mapa.
- A biblioteca em Segurança reproduz textos históricos em inglês do código Swift. Execute `node scripts/guides.mjs` para regenerar as seções estáticas. Os QR Codes em Ajustes apontam apenas para páginas públicas do projeto original.

### Origem e limites

O catálogo offline inclui 289 substâncias, 401 combinações de substância e via e informações de duração para 281 substâncias. Use `node scripts/catalog.mjs` nesta pasta para regenerar o arquivo a partir de `substances.json` e de `InteractionChecker.swift`. As descrições originais permanecem em inglês. Os dados são históricos, incompletos e podem divergir de versões posteriores do app e até de testes antigos do próprio projeto.

As curvas representam estimativas relativas. Linhas tracejadas indicam trechos incertos. Lacunas sem duração não ganham uma curva inventada. As fases e o intervalo total vêm de campos distintos e podem divergir. A soma registrada não mede concentração no organismo. O catálogo e os gráficos não estabelecem segurança para dirigir, repetir uma dose ou combinar substâncias. A reprodução web não inclui integrações nativas com Siri, Live Activities ou Dynamic Island.

## Operação

Os comandos de gerenciamento são executados nesta pasta.

```sh
mkdir -p -m 700 backups
docker compose up -d --build
docker compose ps
docker compose logs -f
docker compose restart
docker compose down
```

O Compose lê apenas JOURNAL_EMAIL, JOURNAL_HASH e JOURNAL_SECRET de .env para o servidor. A cópia original de acesso está dois diretórios acima, em acesso-journal.local. Guarde as credenciais no gerenciador de senhas. Nunca publique esses arquivos. Em uma instalação **nova e vazia**, gere credenciais com `node scripts/credentials.mjs seu@email.com` e copie somente as linhas JOURNAL_ do .env.local para .env com permissão 600. Trocar a senha não converte dados antigos.

O acesso remoto usa Tailscale Serve no host. Confira com `tailscale serve status`. Para refazer somente a rota deste projeto, execute `sudo tailscale serve --bg --https=8443 http://127.0.0.1:4188`. Para remover apenas essa rota, use `sudo tailscale serve --https=8443 off`. Preserve os outros serviços do host. O acesso depende das permissões da rede privada e do login do Journal.

## Dados e sincronização

O servidor local confere a senha com scrypt, emite um token de cinco minutos e recebe o diário cifrado em `/api/journal`. O navegador usa PBKDF2 e AES-GCM e mantém uma cópia local e a última versão compartilhada no IndexedDB. O SQLite guarda a versão e o conteúdo cifrado. O limite de envio é 32 MiB incluindo o envelope.

Com acesso salvo, o navegador guarda no IndexedDB as chaves AES não exportáveis do diário e um valor aleatório específico da origem. A renovação exige esse valor e um cookie HttpOnly restrito a `/api/session` com SameSite Strict e Secure no endereço HTTPS. A senha não é gravada pelo app nem reenviada na renovação desse acesso. As chaves locais permitem abrir o diário offline e não protegem contra quem já controla o perfil do navegador.

O volume mantém as autorizações do servidor em `devices.sqlite`, separado de `journal.sqlite`. Cada autorização contém um resumo autenticado e a validade. As autorizações ficam fora dos backups do diário. Ao bloquear sem conexão, o app exclui o acesso local imediatamente. A autorização remota isolada não basta para reabrir o diário.

A sincronização roda ao desbloquear, salvar, recuperar a conexão, voltar ao app e a cada dez segundos enquanto visível. Com um formulário aberto, fecha-se o formulário antes de aplicar atualizações externas. Uma gravação com versão desatualizada exige nova leitura. Alterações independentes são combinadas. Conflitos entre edições da mesma experiência, inclusive edição contra exclusão, preservam uma cópia com “Revisar” no título. Compare, edite e remova as cópias dispensáveis.

## Backup e recuperação

O volume journal_diary persiste após reiniciar ou executar `docker compose down`. **Não use down -v** se quiser manter os dados. A partir da primeira gravação no servidor, o processo verifica a cada hora e ao iniciar se há um snapshot SQLite do dia (UTC). Os arquivos ficam em backups/ por 30 dias. O indicador de saúde do container sinaliza erro na geração. Mantenha uma cópia fora do PC para o caso de falha do disco.

Em Ajustes, exporte também o backup JSON criptografado. Para migrar da versão anterior, exporte em cada navegador ou app que contenha dados e importe no endereço novo usando a senha da exportação. A importação adiciona experiências novas e favoritos, preservando edições e exclusões locais. Também aceita JSON web v1 e arquivos JSON de exportação do iOS sem senha, como os exemplos da pasta `Sample Files`. Os horários do iOS são convertidos para a hora local do dispositivo de importação. A data de criação identifica as experiências importadas para evitar duplicatas. Preserve o arquivo original. Os arquivos SQLite não são JSON.

Para recuperar um snapshot sem substituir o banco ativo, copie o arquivo selecionado para uma pasta temporária privada com o nome journal.sqlite. Com Node 24 ou superior e o frontend compilado, inicie `HOST=127.0.0.1 PORT=4190 DATA_DIR=/caminho/da/pasta node --env-file=.env server.mjs`. Em um perfil descartável, abra http://127.0.0.1:4190, entre, valide os dados e exporte o JSON. Encerre o servidor temporário. Importe no app principal para adicionar itens ausentes. Para recuperar uma edição ou exclusão já sincronizada, recrie a experiência com um novo identificador no diário principal.

## Testes

Use Node 24 ou superior e instale Chromium e WebKit do Playwright. As variáveis `CHROME_PATH` e `WEBKIT_PATH` aceitam executáveis alternativos. Execute os comandos nesta pasta, mantendo o restante do repositório para os testes dos exemplos Swift.

```sh
npm ci
npx playwright install chromium webkit
npm run build
npm run test:domain
npm test
npm run test:sync
npm run test:remember
npm run test:passkey
npm run test:layout
npm run test:parity
```

Os testes usam servidores isolados, SQLite temporário e credenciais fictícias. A suíte de layout gera capturas em `/tmp/condrugs-*.png`. O WebKit simula o tamanho e a entrada por toque. A instalação pela tela inicial, os gestos e a retomada no iPhone físico ainda precisam ser conferidos. Para uso real, inicie o Docker Compose. O Vite isolado não inclui a API SQLite.
