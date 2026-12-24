# Mega-Sena · Laboratório estatístico

Sirva a raiz com `python3 -m http.server 8080` e acesse http://localhost:8080. O navegador precisa de módulos ES e Web Workers. Para testar, use Node 24 e `node --test lab.test.mjs`. Não há etapa de build nem necessidade de instalar as dependências antigas.

## Como reproduzir

Anote o concurso-base, a estratégia, a janela, o tamanho do teste, o número de simulações, a semente e os parâmetros visíveis. Com a mesma base e configuração, os resultados se repetem. Nova semente incrementa o valor e refaz a experiência. Para comparar métodos, mantenha a mesma semente e o mesmo período.

- A cada escolha, o gerador sorteia uma dezena proporcionalmente ao peso e a remove da rodada. O peso é proporcional a (ocorrências + 1) elevado ao expoente de frequência vezes max(1, atraso) elevado ao expoente de atraso. A ausência na janela inteira conta como atraso igual ao tamanho da janela.
- Atraso usa (0,1), frequência (1,0), uniforme (0,0). Expoentes negativos invertem a preferência.
- O algoritmo genético usa 20 indivíduos, 5 elites, cruzamento por gene e mutação de 50% por gene com variação de até 0,5. Maximiza a média do logaritmo do peso normalizado em relação ao uniforme para as dezenas observadas nos 100 concursos anteriores ao teste. Cada previsão usa a janela precedente. É uma função de ajuste, sem interpretação como probabilidade conjunta.
- O teste histórico congela os expoentes e recalcula os pesos antes de cada concurso. Compara um jogo por método contra o mesmo resultado real. A sugestão no topo já inclui o último concurso na janela e não entra no teste histórico.
- A simulação principal mantém o jogo exibido fixo e compara com um novo jogo aleatório por sorteio simulado. Fora do modo combinado, os detalhes também mostram uma rodada alternativa com jogos variáveis e pesos fixos da janela mais recente. As tabelas mostram contagens de 0 a 6 acertos. O total de acertos soma os números acertados em todas as rodadas. A linha de quatro ou mais conta sorteios, não dezenas.
- O mapa conta presenças por dezena. A correlação φ é a de Pearson entre os dois indicadores binários de presença no concurso.

Em sorteios justos e independentes, o número esperado de acertos é 6 × 6/60 = 0,6. A chance de sena é 1 em 50.063.860 por combinação. Selecionar a melhor configuração após repetir o teste pode produzir uma vantagem aparente por acaso.

## Dados

[Base inicial](https://github.com/guilhermeasn/loteria.json/blob/master/data/megasena.json) com concursos 1–2797. Cada linha de historico.txt corresponde ao concurso de mesmo número e contém seis dezenas com dois dígitos. Ao abrir, o app tenta conferir o último resultado na [CAIXA](https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena). Para lacunas maiores que dez concursos tenta a API comunitária loteriascaixa-api.herokuapp.com e completa a sequência pela CAIXA. A consulta individual pode demorar na primeira carga. O progresso é salvo a cada dez registros no localStorage. A confirmação se refere apenas ao último resultado. Se a rede ou CORS impedir a consulta, a interface informa o limite da base local. Recarregue para tentar novamente.

## Modo Combinada

A cada previsão o modelo ordena as 60 dezenas e escolhe as seis primeiras, com desempate pela semente. Usa desvios de frequência em duas escalas (janela inteira e último terço), logaritmo de (atraso + 1)/10 e associação com as dezenas do último concurso. Para esta última, estima φ sem incluir o último concurso, ignora autopares e variâncias nulas e desconta a referência −1/59. A associação simultânea é uma hipótese experimental para o próximo concurso.

Antes do teste histórico, o algoritmo reserva 200 concursos para validação e até 400 anteriores para treino. Uma população de 24 vetores evolui por elitismo (6), cruzamento uniforme e mutação por gene (40%, até ±0,25). O objetivo é elevar a pontuação média das dezenas sorteadas em relação às demais, normalizada pela dispersão das pontuações. É uma aproximação para a ordenação, sem garantia de ótimo. A validação exige média superior a 0,6 para ativar o candidato. É um filtro simples, não um teste de significância.

Na avaliação final os pesos ficam fixos. Os sinais são recalculados antes de cada concurso. O painel audita o candidato mesmo se descartado, sem reativá-lo. A tabela histórica usa o método efetivamente selecionado. O jogo exibido é recalculado com os dados mais recentes e fica fixo na tabela Monte Carlo deste modo.

A taxa de comparação simula séries independentes do tamanho do teste usando a distribuição hipergeométrica exata de acertos (60, 6, 6). Exibe (séries com total igual ou superior ao candidato + 1)/(séries + 1). Não corrige testes múltiplos. Alterar parâmetros ou semente após olhar o resultado transforma a amostra em exploratória. Valide com novos concursos.
