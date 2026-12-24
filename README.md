# Mega-Sena · Laboratório estatístico

Sirva a raiz com `python3 -m http.server 8080` e acesse http://localhost:8080. O navegador precisa de módulos ES e Web Workers. Para testar, use Node 24 e `node --test *.test.mjs`. Não há etapa de build nem necessidade de instalar as dependências antigas.

## Como reproduzir

A página sorteia um código ao carregar. Para reproduzir uma rodada, preencha o código anterior. Anote o concurso-base, a estratégia, a janela, o tamanho do teste, o número de simulações, a semente e os parâmetros visíveis. Com a mesma base e configuração, os resultados se repetem. Variar o jogo incrementa o valor e refaz a experiência. Para comparar métodos, mantenha a mesma semente e o mesmo período.

- A cada escolha, o gerador sorteia uma dezena proporcionalmente ao peso e a remove da rodada. O peso é proporcional a (ocorrências + 1) elevado ao expoente de frequência vezes max(1, atraso) elevado ao expoente de atraso. A ausência na janela inteira conta como atraso igual ao tamanho da janela.
- Atraso usa (0,1), frequência (1,0), uniforme (0,0). Expoentes negativos invertem a preferência.
- O algoritmo genético usa 20 indivíduos, 5 elites, cruzamento por gene e mutação de 50% por gene com variação de até 0,5. Maximiza a média do logaritmo do peso normalizado em relação ao uniforme para as dezenas observadas nos 100 concursos anteriores ao teste. Cada previsão usa a janela precedente. É uma função de ajuste, sem interpretação como probabilidade conjunta.
- O teste histórico congela os expoentes e recalcula os pesos antes de cada concurso. Compara um jogo por método contra o mesmo resultado real. A sugestão no topo já inclui o último concurso na janela e não entra no teste histórico.
- A simulação mantém fixos o jogo exibido e os jogos de referência. Na análise histórica o método muda a cada concurso e o conjunto de jogos simples permanece fixo. A referência adicional de N dezenas ao acaso é renovada a cada concurso histórico.
- Para N > 6, o ajuste automático compara os cinco finalistas em quatro jogos por amostra com sorteios pseudoaleatórios comuns. O modo combinado compara os seis finalistas pelas N primeiras posições. Essas escolhas usam apenas o treino.
- O mapa conta presenças por dezena. A correlação φ é a de Pearson entre os dois indicadores binários de presença no concurso.

Em sorteios justos e independentes, o número esperado de acertos é N × 6/60 = N/10. A chance de sena é 1 em 50.063.860 por combinação. Selecionar a melhor configuração após repetir o teste pode produzir uma vantagem aparente por acaso.

## Dados

[Base inicial](https://github.com/guilhermeasn/loteria.json/blob/master/data/megasena.json) com concursos 1–2797. Cada linha de historico.txt corresponde ao concurso de mesmo número e contém seis dezenas com dois dígitos. Ao abrir, o app tenta conferir o último resultado na [CAIXA](https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena). Para lacunas maiores que dez concursos tenta a API comunitária loteriascaixa-api.herokuapp.com e completa a sequência pela CAIXA. A consulta individual pode demorar na primeira carga. O progresso é salvo a cada dez registros no localStorage. A confirmação se refere apenas ao último resultado. Se a rede ou CORS impedir a consulta, a interface informa o limite da base local. Recarregue para tentar novamente.

## Modo Combinada

A cada previsão o modelo ordena as 60 dezenas e escolhe as N primeiras, com desempate pela semente. Usa desvios de frequência em duas escalas (janela inteira e último terço), logaritmo de (atraso + 1)/10 e associação com as dezenas do último concurso. Para esta última, estima φ sem incluir o último concurso, ignora autopares e variâncias nulas e desconta a referência −1/59. A associação simultânea é uma hipótese experimental para o próximo concurso.

Antes do teste histórico, o algoritmo reserva 200 concursos para validação e até 400 anteriores para treino. Uma população de 24 vetores evolui por elitismo (6), cruzamento uniforme e mutação por gene (40%, até ±0,25). O objetivo é elevar a pontuação média das dezenas sorteadas em relação às demais, normalizada pela dispersão das pontuações. É uma aproximação para a ordenação, sem garantia de ótimo. A validação exige média superior a N/10 para ativar o candidato. É um filtro simples, não um teste de significância.

Na avaliação final os pesos ficam fixos. Os sinais são recalculados antes de cada concurso. O painel audita o candidato mesmo se descartado, sem reativá-lo. A tabela histórica usa o método efetivamente selecionado. O jogo exibido é recalculado com os dados mais recentes e fica fixo na tabela Monte Carlo deste modo.

A taxa de comparação simula séries independentes do tamanho do teste usando a distribuição hipergeométrica exata de acertos (60, N, 6). Exibe (séries com total igual ou superior ao candidato + 1)/(séries + 1). Não corrige testes múltiplos. Alterar parâmetros ou semente após olhar o resultado transforma a amostra em exploratória. Valide com novos concursos.

## Comparação de custos

[Regras da CAIXA](https://loterias.caixa.gov.br/Paginas/mega-sena.aspx). N entre 6 e 20. Cada lado custa R$ 6 × C(N,6) por sorteio. O conjunto simples contém C(N,6) apostas distintas uniformes, geradas sem consultar os resultados. A chance de sena de cada lado é C(N,6)/50.063.860.

Com H acertos, o jogo múltiplo contém C(H,k) × C(N−H,6−k) combinações com exatamente k acertos. Para a carteira simples, o índice de subconjuntos conta quantos jogos contêm cada subconjunto sorteado. A inversão binomial recupera as contagens exatas sem percorrer até 38.760 jogos em cada rodada. O total de sorteios premiados conta uma única vez cada rodada com qualquer prêmio.

O saldo usa valores hipotéticos por combinação premiada menos o custo de todas as rodadas em cada painel, sem rateio real, acumulação ou preços históricos. Os parâmetros financeiros são editáveis. O saldo não estima ganhos futuros.

## Comparação dos seis métodos

O botão após o jogo avalia um jogo de N dezenas por método e por concurso. Todos enfrentam os mesmos resultados e custos. O ajuste automático e o combinado treinam antes do primeiro concurso reservado. A cada passo só os dados anteriores entram nos sinais. Para mostrar a capacidade do combinado, o painel avalia o candidato mesmo se a validação recomendar o sorteio aleatório na tela principal. Os métodos ponderados compartilham números pseudoaleatórios para reduzir variação nas diferenças. O personalizado usa as preferências dos controles e os dois ajustes usam as rodadas selecionadas.

O ranking ordena pela média de dezenas acertadas. A consistência conta blocos consecutivos com média estritamente acima de N/10. As simulações usam cinco sequências de 2.000 sorteios artificiais, iniciadas com a última janela real. Os jogos são recalculados antes de cada sorteio. Repetições naturais são mantidas e informadas. Essa avaliação é independente da quantidade de simulações do jogo fixo.

Sob sorteios independentes e justos, mesmo escolhendo com base no passado, a distribuição condicional dos acertos é hipergeométrica (60, N, 6). O teste unilateral calcula a cauda da soma de acertos por convolução exata. Aplica Bonferroni aos cinco métodos contra a referência teórica, com nível de 5%. Não compara pares nem testa saldos. Não corrige alterações de parâmetros após examinar resultados. A confirmação exige concursos futuros.
