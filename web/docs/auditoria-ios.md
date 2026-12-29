# ConDrugs e Journal para iOS

Base da comparação — Swift do commit `886aa4c7`, versão aberta 11.11. A coluna da direita descreve a PWA após as mudanças. Esta é uma revisão estática dos destinos e componentes com testes funcionais em navegador. Não houve renderização de SwiftUI ou comparação pixel a pixel em iPhone. A composição de marketing em [presentation.png](../../README%20Assets/presentation.png) mostra uma versão anterior. Onde as referências divergem, a hierarquia no código Swift tem prioridade.

O inventário cobre os 67 arquivos terminados em `Screen.swift`, incluindo o roteador, e componentes relevantes com outros nomes. Uma linha não equivale a uma tela independente. **Integrado** indica que a função aparece dentro de outra tela. **Adaptado** indica diferenças de plataforma, disposição ou fluxo. **Parcial** indica uma diferença funcional específica. **Ausente** identifica uma lacuna da PWA. Nenhum estado certifica identidade visual.

## Verificação da PWA

A compilação e os 23 testes de domínio passaram. As cinco suítes originais de navegador passaram com Chromium e WebKit em Linux, em contêiner com a rede padrão do Docker e servidores locais descartáveis. A primeira execução sem rota de rede abria a tela offline já no primeiro acesso. A simulação offline posterior ao login passou nos dois motores.

As capturas abaixo usam dados fictícios. Os testes de layout também verificam a largura disponível em 320, 375 e 430 pixels no detalhe e no formulário de dose em modo escuro. As telas do iOS nativo não foram executadas nesta auditoria.

<p>
  <img src="boas-vindas.png" width="30%" alt="Boas-vindas">
  <img src="diario.png" width="30%" alt="Diário">
  <img src="experiencia.png" width="30%" alt="Experiência">
</p>
<p>
  <img src="unidade.png" width="30%" alt="Criação de unidade">
  <img src="estatisticas.png" width="30%" alt="Estatísticas">
  <img src="tolerancia.png" width="30%" alt="Tolerância">
</p>

**Compatibilidade** — publicar o servidor e o cliente juntos. A versão 4 do protocolo impede gravações da versão 3. O teste verifica a recusa de clientes antigos, sincronização nos dois sentidos, conflitos offline, exclusões e recuperação de snapshot SQLite. As novas definições são opcionais. O formato criptografado do backup não mudou.

## Entrada e navegação

| Swift | React | Resultado |
|---|---|---|
| [ContentView](../../PsychonautWiki%20Journal/Main/Content/ContentView.swift) | [main](../src/main.tsx) | Adaptado. Abas móveis e barra lateral de PC, com acesso discreto. |
| [GetScreen](../../PsychonautWiki%20Journal/Main/Navigation/GetScreen.swift) | [main](../src/main.tsx) | Adaptado. Roteador distribuído entre abas e diálogos, sem pilha de NavigationStack. |
| [WelcomeScreen](../../PsychonautWiki%20Journal/Main/Content/Welcome%20Screen/WelcomeScreen.swift) | [Extras](../src/Extras.tsx) | Adaptado. Boas-vindas no diário vazio e em Ajustes, sem bloquear o primeiro acesso. |
| [LockScreen](../../PsychonautWiki%20Journal/Main/LockScreen.swift) | [main](../src/main.tsx) | Adaptado. Senha, temporizador e chave de acesso opcional com WebAuthn PRF, testada com autenticador virtual no Chromium. |
| [JournalAuthenticatorWrapperView](../../PsychonautWiki%20Journal/Main/JournalAuthenticatorWrapperView.swift) | [main](../src/main.tsx) | Adaptado. Desbloqueio offline, revogação e acesso lembrado são específicos da web. |
| [WebViewScreen](../../PsychonautWiki%20Journal/Search/Substance/Web/WebViewScreen.swift) | [pages](../src/pages.tsx) | Adaptado. Artigos externos abrem em outra aba. |

## Diário e experiência

| Swift | React | Resultado |
|---|---|---|
| [JournalScreen](../../PsychonautWiki%20Journal/Journal/JournalScreen.swift) | [diary](../src/diary.tsx) | Adaptado. Busca, favoritos, relógio, calendário e adição. |
| [ExperiencesList](../../PsychonautWiki%20Journal/Journal/ExperiencesList.swift) | [diary](../src/diary.tsx) | Adaptado. Lista paginada, filtros locais e busca em notas e locais. |
| [ExperienceRow](../../PsychonautWiki%20Journal/Journal/Other/ExperienceRow/ExperienceRow.swift) | [diary](../src/diary.tsx) | Adaptado. Cores, pessoas, local, avaliação e ações por deslize ou menu de contexto. Exclusão pede confirmação. |
| [JournalCalendarScreen](../../PsychonautWiki%20Journal/Journal/JournalCalendarScreen.swift) | [diary](../src/diary.tsx) | Adaptado. Mês com cores por dia e filtro das experiências. |
| [ExperienceScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/ExperienceScreen.swift) | [diary](../src/diary.tsx) | Adaptado. Gráfico por participante, totais pessoais, notas e fichas opcionais. |
| [TimelineScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/TimelineScreen.swift) | [Timeline](../src/Timeline.tsx) | Parcial. Zoom, cursor, horários e fases. Intervalos com fases completas usam 30 segmentos e os pesos do Swift. Não houve comparação direta com o binário iOS. |
| [ExplainExperienceSectionScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/ExplainExperienceSectionScreen.swift) | [Timeline](../src/Timeline.tsx) | Integrado. Explicação e durações no gráfico ampliado. |
| [GoThroughAllInteractionsScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/GoThroughAllInteractionsScreen.swift) | [diary](../src/diary.tsx) | Adaptado. Alertas por par e revisão das listas do catálogo. |
| [EditIngestionScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Edit%20Ingestion/EditIngestionScreen.swift) | [Entry](../src/Entry.tsx) | Adaptado. Reutiliza o fluxo de registro, mantém exclusão com confirmação. |
| [EditTitleScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/EditTitleScreen.swift) | [diary](../src/diary.tsx) | Integrado. Título no editor. |
| [EditNotesScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/EditNotesScreen.swift) | [diary](../src/diary.tsx) | Integrado. Notas livres no editor. |
| [AddTimedNoteScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Timed%20Note/AddTimedNoteScreen.swift) | [diary](../src/diary.tsx) | Integrado. Texto, data, horário, cor e visibilidade. |
| [EditTimedNoteScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Timed%20Note/EditTimedNoteScreen.swift) | [diary](../src/diary.tsx) | Integrado. Edição e remoção no editor. |
| [AddRatingScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Rating/AddRatingScreen.swift) | [diary](../src/diary.tsx) | Integrado. Escala e horário com explicação. |
| [EditRatingScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Rating/EditRatingScreen.swift) | [diary](../src/diary.tsx) | Integrado. Alteração e remoção. |
| [EditOverallRatingScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Rating/EditOverallRatingScreen.swift) | [diary](../src/diary.tsx) | Integrado. Avaliação geral sem horário. |
| [AddLocationScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Location/AddLocationScreen.swift) | [Location](../src/Location.tsx) | Adaptado. Nome, geolocalização ou escolha no mapa online. |
| [EditLocationScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Location/EditLocationScreen.swift) | [Location](../src/Location.tsx) | Adaptado. Troca e remoção de coordenadas. Mapa opcional em vez de MapKit. |
| [LiveActivityButton](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/LiveActivityButton.swift) | [diary](../src/diary.tsx) | Parcial. Painel recente com tempo decorrido no diário. A extensão TimelineWidget permanece no projeto Swift. |

## Registro

| Swift | React | Resultado |
|---|---|---|
| [ChooseSubstanceScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Choose%20Substance/ChooseSubstanceScreen.swift) | [Entry](../src/Entry.tsx) | Adaptado. Busca, favoritos e oito atalhos. Na etapa de dose, cópia manual de medidas pessoais compatíveis, exceto MDMA e unidades personalizadas. |
| [AcknowledgeSaferUseScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/AcknowledgeSaferUseScreen.swift) | [Entry](../src/Entry.tsx) | Adaptado. No modo detalhado, apresenta os textos disponíveis antes das interações. |
| [AcknowledgeInteractionsView](../../PsychonautWiki%20Journal/Add%20Ingestion/Interactions/AcknowledgeInteractionsView.swift) | [Entry](../src/Entry.tsx) | Adaptado. Etapa por nível no modo detalhado, com alertas da experiência e das 48 horas anteriores ao finalizar. |
| [ChooseRouteScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Route/ChooseRouteScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Vias do catálogo antes das demais. |
| [ChooseOtherRouteScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Route/ChooseOtherRouteScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Opções adicionais no seletor. |
| [CustomSubstanceChooseRouteScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Route/custom/CustomSubstanceChooseRouteScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Reutiliza o seletor de via. |
| [ChooseDoseScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Dose/ChooseDoseScreen.swift) | [DoseCard](../src/DoseCard.tsx) | Adaptado. Faixas, quantidade desconhecida, unidade e margem. |
| [ChooseMDMADoseScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Dose/MDMA%20Dose/ChooseMDMADoseScreen.swift) | [DoseCard](../src/DoseCard.tsx) | Parcial. Registro manual com consulta ao histórico, sem sugestão personalizada ou preenchimento automático. |
| [MDMAMaxDoseCalculator](../../PsychonautWiki%20Journal/Add%20Ingestion/Dose/MDMA%20Dose/MDMAMaxDoseCalculator.swift) | — | Ausente. A web não recomenda um máximo por peso e gênero. |
| [CustomSubstanceChooseDoseScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Dose/custom/CustomSubstanceChooseDoseScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Medida livre e estimativas. |
| [ChooseCustomUnitScreen](../../PsychonautWiki%20Journal/Journal/Other/Experience/Components/Edit%20Ingestion/ChooseCustomUnitScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Seletor por substância e via. |
| [CustomUnitsChooseDoseScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Custom%20Units/CustomUnitsChooseDoseScreen.swift) | [Entry](../src/Entry.tsx) | Adaptado. Conversão e margem. Registros antigos mantêm o valor salvo. |
| [FinishIngestionScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/FinishIngestionScreen.swift) | [Entry](../src/Entry.tsx) | Adaptado. Intervalo, pessoa, notas, estômago, cor e localização em uma ficha. Sem Live Activity. |
| [ChooseLocationScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/Other/Choose%20Location/ChooseLocationScreen.swift) | [Location](../src/Location.tsx) | Integrado. Local opcional de uma nova experiência. |
| [ColorPickerScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/Other/ColorPickerScreen.swift) | [Entry](../src/Entry.tsx) | Adaptado. Paleta web. |
| [EditConsumerScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/Other/EditConsumerScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Participante em modo detalhado. |
| [ExperiencePickerScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/Other/ExperiencePickerScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Sugestão por horário, seleção existente ou nova. |
| [ExperienceTitleScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/Other/ExperienceTitleScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Título da nova experiência. |
| [IngestionNoteScreen](../../PsychonautWiki%20Journal/Add%20Ingestion/Finish/Other/Ingestion%20Note/IngestionNoteScreen.swift) | [Entry](../src/Entry.tsx) | Integrado. Observações do registro. |

## Catálogo e segurança

| Swift | React | Resultado |
|---|---|---|
| [SearchScreen](../../PsychonautWiki%20Journal/Search/SearchScreen.swift) | [pages](../src/pages.tsx) | Adaptado. Categoria, favoritos e sinônimos. |
| [SubstanceScreen](../../PsychonautWiki%20Journal/Search/Substance/SubstanceScreen.swift) | [pages](../src/pages.tsx) | Adaptado. Resumo, vias, faixas, duração, interações, tolerância, riscos e artigo. |
| [AddCustomSubstanceView](../../PsychonautWiki%20Journal/Search/Custom%20Substance/AddCustomSubstanceView.swift) | [pages](../src/pages.tsx) | Integrado. Nome, unidade, descrição e cor. |
| [EditCustomSubstanceView](../../PsychonautWiki%20Journal/Search/Custom%20Substance/EditCustomSubstanceView.swift) | [pages](../src/pages.tsx) | Adaptado. Renomear atualiza registros e unidades. Excluir preserva o histórico e arquiva unidades. |
| [SaferScreen](../../PsychonautWiki%20Journal/Safer/SaferScreen.swift) | [pages](../src/pages.tsx) | Adaptado. Ajuda brasileira e biblioteca do iOS. |
| [SaferHallucinogenScreen](../../PsychonautWiki%20Journal/Safer/Screens/SaferHallucinogenScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Texto estático original em inglês. |
| [SaferRoutesScreen](../../PsychonautWiki%20Journal/Safer/Screens/SaferRoutesScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Seção do arquivo com acesso à biblioteca. |
| [AdministrationRouteScreen](../../PsychonautWiki%20Journal/Safer/Screens/AdministrationRouteScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Seções por via. |
| [TestingServicesScreen](../../PsychonautWiki%20Journal/Safer/Screens/TestingServicesScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Diretório histórico por país e cidade. Links não verificados. |
| [ReagentTestingScreen](../../PsychonautWiki%20Journal/Safer/Screens/ReagentTestingScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Conteúdo histórico e links. |
| [DosageGuideScreen](../../PsychonautWiki%20Journal/Safer/Screens/DosageGuideScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Texto original em seções. |
| [DosageClassificationScreen](../../PsychonautWiki%20Journal/Safer/Screens/DosageClassificationScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Categorias originais. |
| [VolumetricDosingScreen](../../PsychonautWiki%20Journal/Safer/Screens/VolumetricDosingScreen.swift) | [Guides](../src/Guides.tsx) | Adaptado. Texto estático arquivado. |
| [SprayCalculatorScreen](../../PsychonautWiki%20Journal/Safer/Spray/SprayCalculatorScreen.swift) | [Sprays](../src/Sprays.tsx) | Adaptado. Conversão bidirecional com unidade, frasco e ajuste de porcentagem. |
| [AddSprayScreen](../../PsychonautWiki%20Journal/Safer/Spray/AddSprayScreen.swift) | [Sprays](../src/Sprays.tsx) | Integrado. Cadastro, seleção preferida e exclusão com confirmação. |

## Estatísticas

| Swift | React | Resultado |
|---|---|---|
| [StatsScreen](../../PsychonautWiki%20Journal/Stats/StatsScreen.swift) | [Stats](../src/Stats.tsx) | Adaptado. Totais, ranking e gráfico filtrável. A tela de visão geral e os detalhes compartilham o mesmo painel. |
| [ExperienceDetailsScreen](../../PsychonautWiki%20Journal/Stats/Experience%20Charts/ExperienceDetailsScreen.swift) | [Stats](../src/Stats.tsx) | Adaptado. Cada experiência reparte uma unidade entre as substâncias pessoais distintas no gráfico e soma uma ocorrência por substância no ranking. Histórico anual ampliado. |
| [SubstanceDetailsScreen](../../PsychonautWiki%20Journal/Stats/Substance%20Charts/SubstanceDetailsScreen.swift) | [Stats](../src/Stats.tsx) | Integrado. Classificação e histórico por substância. |
| [DosageStatScreen](../../PsychonautWiki%20Journal/Stats/Dosage%20Charts/DosageStatScreen.swift) | [Stats](../src/Stats.tsx) | Adaptado. Filtragem por unidade e substância em vez de uma pilha de telas. |
| [ChooseDateScreen](../../PsychonautWiki%20Journal/Stats/Tolerance/Add%20Tolerance%20Ingestion/Choose%20Date%20And%20Color/ChooseDateScreen.swift) | [Stats](../src/Stats.tsx) | Integrado. Data final do período. |
| [ToleranceChartScreen](../../PsychonautWiki%20Journal/Stats/Tolerance/Screen/ToleranceChartScreen.swift) | [Tolerance](../src/Tolerance.tsx) | Adaptado. Intervalos contínuos a partir da meia-noite, com sobreposição, recorte e ausências. A consulta abrange também janelas iniciadas antes do período. |
| [AddToleranceIngestionScreen](../../PsychonautWiki%20Journal/Stats/Tolerance/Add%20Tolerance%20Ingestion/AddToleranceIngestionScreen.swift) | [Tolerance](../src/Tolerance.tsx) | Integrado. Registro temporário, removível e sem persistência. |
| [ToleranceTextsScreen](../../PsychonautWiki%20Journal/Stats/Tolerance/Screen/Tolerance%20Screen%20Texts/ToleranceTextsScreen.swift) | [Tolerance](../src/Tolerance.tsx) | Integrado. Dados por substância no painel de ajuda. |
| [ToleranceChartExplanationScreen](../../PsychonautWiki%20Journal/Stats/Tolerance/Screen/ToleranceChartExplanationScreen.swift) | [Tolerance](../src/Tolerance.tsx) | Integrado. Limitações do gráfico. |

## Ajustes e dados

| Swift | React | Resultado |
|---|---|---|
| [SettingsScreen](../../PsychonautWiki%20Journal/Settings/SettingsScreen.swift) | [main](../src/main.tsx) | Adaptado. Privacidade, tema, modo discreto, exibição, exportação criptografada e importação aditiva. Sem substituição destrutiva da base. |
| [EditColorsScreen](../../PsychonautWiki%20Journal/Settings/Components/EditColorsScreen.swift) | [Extras](../src/Extras.tsx) | Integrado. Busca e edição por perfil. |
| [CustomUnitsScreen](../../PsychonautWiki%20Journal/Settings/Components/Custom%20Units/CustomUnitsScreen.swift) | [Units](../src/Units.tsx) | Adaptado. Biblioteca com notas e incerteza, preservada na importação e no backup. |
| [CustomUnitsChooseSubstanceScreen](../../PsychonautWiki%20Journal/Settings/Components/Custom%20Units/CustomUnitsChooseSubstanceScreen.swift) | [Units](../src/Units.tsx) | Integrado. Campo com sugestões. |
| [FinishCustomUnitsScreen](../../PsychonautWiki%20Journal/Settings/Components/Custom%20Units/FinishCustomUnitsScreen.swift) | [Units](../src/Units.tsx) | Integrado. Nova unidade, via, plural e medida de base. |
| [EditCustomUnitsScreen](../../PsychonautWiki%20Journal/Settings/Components/Custom%20Units/EditCustomUnitsScreen.swift) | [Units](../src/Units.tsx) | Integrado. Edição e arquivamento sem recalcular o histórico. |
| [CustomUnitsArchiveScreen](../../PsychonautWiki%20Journal/Settings/Components/Custom%20Units/CustomUnitsArchiveScreen.swift) | [Units](../src/Units.tsx) | Integrado. Listagem e restauração. |
| [FAQView](../../PsychonautWiki%20Journal/Settings/FAQ/FAQView.swift) | [Extras](../src/Extras.tsx) | Adaptado. Perguntas expansíveis em português sobre o funcionamento real da PWA. |
| [ShareScreen](../../PsychonautWiki%20Journal/Settings/Components/Share/ShareScreen.swift) | [Extras](../src/Extras.tsx) | Adaptado. Três destinos públicos, compartilhamento ou cópia local. |
| [QRCodeView](../../PsychonautWiki%20Journal/Settings/Components/Share/QRCodeView.swift) | [Extras](../src/Extras.tsx) | Integrado. QR gerado localmente para o destino selecionado. |

## Limites e reprodução

- Reprodução web com React DOM. Siri, App Intents, Live Activities, Dynamic Island, Face ID e o toque háptico específico do iOS não estão conectados à PWA. A PWA oferece vibração opcional ao salvar e atalhos `/#latest`, `/#new` e `/#search`. O aparelho escolhe o método de verificação da chave de acesso. O código Swift original foi preservado.
- Os testes de domínio conferem o catálogo e exemplos do repositório, incluindo as 401 vias. Não executam os binários Swift. O catálogo histórico, os guias e as curvas não têm validação clínica.
- [Testes de fluxos](../tests/flows.mjs), [layout](../tests/layout.mjs), [novos fluxos](../tests/parity.mjs), [sincronização](../tests/sync.mjs), [sessões](../tests/remember.mjs), [chave de acesso](../tests/passkey.mjs) e [domínio](../tests/domain.mjs). Consulte os comandos no [README](../README.md). O teste de mapa intercepta imagens externas e usa dados fictícios.
- Para conferir no iPhone, usar a mesma amostra fictícia nos dois aplicativos, comparar fontes, tamanhos dinâmicos, contraste, transições, VoiceOver, teclado e gestos. Conferir retomada offline pelo ícone da tela inicial e a atualização coordenada do servidor e do cliente.
