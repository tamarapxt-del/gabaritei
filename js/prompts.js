// Prompts que acompanham o sistema. O texto que ela editar fica guardado à parte, na conta dela.
// Ao copiar, [[ASSUNTOS]] vira a lista de matérias e assuntos cadastrados.
import { armazem } from './config.js';
import { D } from './dados.js';
import { materiasRaiz } from './calculos.js';
import { cicloOrdemNatural } from './regras-base.js';
const QUESTOES = `Extraia TODAS as questões do PDF anexado, da teoria e da lista final, e responda com um único array JSON válido, sem nenhum texto antes ou depois.

Cada questão é um objeto com estes campos:
- "enunciado": começa com (BANCA / ÓRGÃO / ANO), depois \\n\\n e o texto completo da questão, com o texto de apoio. Não inclua as alternativas nem o número da questão.
- "alternativas": lista com o texto de cada alternativa, na ordem do PDF, sem a letra na frente. Em questão de certo ou errado, não crie este campo.
- "gabarito": "Letra A.", "Letra B.", "Letra C.", "Letra D." ou "Letra E.". Em certo ou errado, "Certo" ou "Errado".
- "comentarios": o comentário do professor, igual ao PDF, com os parágrafos separados por \\n\\n. Não inclua o rótulo "Comentários" nem a linha final que só repete o gabarito.

Regras:
1. Use só o que está no PDF. Não resuma, não reescreva e não complete com informação sua.
2. Se a banca, o órgão ou o ano não constar, deixe de fora. Não invente.
3. Questão sem banca usa (ESTRATÉGIA / INÉDITA / ANO).
4. Não inclua questão anulada nem questão sem gabarito.
5. Questão repetida entra uma vez só, com o cabeçalho e o comentário mais completos. Muitas aulas trazem a mesma questão na teoria e na lista final.
6. Itens I, II e III ficam no enunciado, um por linha, separados por \\n.
7. Tabela vira HTML simples, com aspas simples nos atributos.
8. Fórmula vai em texto comum, sem LaTeX. Exemplo: VF = VP × (1 + i)^n.
9. Aspas dentro dos textos levam barra invertida antes: \\".

Exemplo:
[
  {
    "enunciado": "(FGV / SEFAZ / 2026)\\n\\nAssinale a alternativa correta.",
    "alternativas": ["Texto da A", "Texto da B", "Texto da C", "Texto da D", "Texto da E"],
    "gabarito": "Letra B.",
    "comentarios": "Texto do professor."
  },
  {
    "enunciado": "(CEBRASPE / TCU / 2025)\\n\\nTexto do item a julgar.",
    "gabarito": "Certo",
    "comentarios": "Texto do professor."
  }
]

Antes de responder, confira: toda letra do gabarito existe nas alternativas, nenhuma alternativa está vazia e nenhuma questão ficou de fora. Se não couber em uma resposta, pare no fim de uma questão, feche o array e espere eu escrever "continue" para mandar outro array com as próximas.`;
const PROVA = `Extraia TODAS as questões objetivas da prova anexada, cruze com o gabarito oficial definitivo e responda com um único array JSON válido, sem nenhum texto antes ou depois.

Preciso do caderno de prova e do gabarito do mesmo cargo e do mesmo tipo ou cor de caderno. Se faltar o gabarito ou não der para saber qual é o tipo, pare e me pergunte. Não responda as questões por conta própria.

Cada questão é um objeto com estes campos:
- "materia": a matéria, igual ao nome na lista de assuntos do fim deste prompt.
- "assunto", "subassunto_1" e "subassunto_2": os níveis do assunto, iguais aos da lista. Em "Reforma Tributária > 04.Extinção", "assunto" é "Reforma Tributária" e "subassunto_1" é "04.Extinção". Nível que não existe fica fora.
- "enunciado": começa com (BANCA / ÓRGÃO / ANO), depois \\n\\n e o texto completo da questão. Não inclua as alternativas nem o número da questão.
- "alternativas": lista com o texto de cada alternativa, na ordem da prova, sem a letra na frente. Em questão de certo ou errado, não crie este campo.
- "gabarito": "Letra A.", "Letra B.", "Letra C.", "Letra D." ou "Letra E.". Em certo ou errado, "Certo" ou "Errado".
- "comentarios": a sua explicação, com os parágrafos separados por \\n\\n.

Classificação:
1. Escolha sempre o assunto mais específico da lista que trate do ponto cobrado. Copie os nomes com a numeração.
2. Se nenhum assunto da lista servir, use a matéria da lista e escreva um nome novo e curto em "assunto".
3. Legislação de um estado ou município só recebe questão daquele estado ou município.

Texto da questão:
4. Copie igual à prova. Não resuma, não reescreva e não corte com reticências.
5. Texto de apoio usado em várias questões se repete inteiro em cada uma.
6. Itens I, II e III ficam no enunciado, um por linha, separados por \\n.
7. Tabela vira HTML simples, com aspas simples nos atributos. Fórmula vai em texto comum, sem LaTeX.
8. Não inclua a prova discursiva nem questão anulada ou atribuída a todos os candidatos. Em questão com gabarito alterado, use o definitivo e explique a mudança.

Comentário:
9. Explique por que a resposta está certa e qual palavra ou conceito torna cada uma das outras errada.
10. Em direito, cite a norma. Em cálculo, mostre a conta passo a passo. Em português, faça a análise do trecho.
11. Só cite artigo, súmula ou julgado se tiver certeza do número. Na dúvida, explique a regra sem citar o número.
12. Se a sua resolução não chegar ao gabarito oficial, mantenha o gabarito e comece o comentário com "CONFERIR:", dizendo onde está a diferença.
13. Aspas dentro dos textos levam barra invertida antes: \\".

Exemplo:
[
  {
    "materia": "Direito Tributário",
    "assunto": "Obrigação Tributária",
    "enunciado": "(FGV / SEFAZ-XX / 2026)\\n\\nAssinale a alternativa correta.",
    "alternativas": ["Texto da A", "Texto da B", "Texto da C", "Texto da D", "Texto da E"],
    "gabarito": "Letra B.",
    "comentarios": "Por que a B está certa.\\n\\nPor que as outras estão erradas."
  }
]

Antes de responder, confira: a quantidade de questões é a da prova menos as que ficam de fora, e cada gabarito é igual ao oficial. Se não couber em uma resposta, pare no fim de uma questão, feche o array e espere eu escrever "continue" para mandar outro array com as próximas.

MATÉRIAS E ASSUNTOS CADASTRADOS:
[[ASSUNTOS]]`;
// Regras de visual e conteúdo dos resumos, usadas para fazer e para ajustar. Vêm do Prompt_Resumo dela
const PADRAO_RESUMO = `VISUAL
- Página HTML única, com CSS e JavaScript dentro dela. Fundo #555555. Quadro central branco, com largura máxima de 850px.
- No celular, abaixo de 700px, todos os blocos ficam em uma coluna e as tabelas rolam para o lado dentro do próprio quadro.
- Texto #001f3f. Bordas e destaques #d4af37. Proibição e pegadinha: fundo #fee2e2, texto #991b1b. Permissão e regra geral: fundo #dcfce7, texto #166534. Resumo e conexão: fundo #f0f4f8, borda esquerda de 10px em #d4af37.
- Fonte Segoe UI, Tahoma, sans-serif. Título com 24px, título de seção com 16px e borda inferior dourada de 2px, texto com 13px.
- Ícones do FontAwesome, pelo cdnjs.cloudflare.com. Nenhuma outra biblioteca externa. Nada de botão ou código para gerar PDF.
- Negrito só com a tag strong. Não use asteriscos nem outra marcação de Markdown dentro do HTML.
- Símbolos direto no texto: → ↑ ↓ ✓ ✗ ≠ ⊆ ∈. Sem LaTeX e sem barra invertida. Fração aparece empilhada, com numerador, linha e denominador.

TEXTO
- Frases curtas, em tópicos. Nenhum parágrafo com mais de 3 linhas.
- Explique em sequência: norma → como funciona → efeito → pegadinha da banca.
- Transforme o que for extenso em estrutura visual: fluxograma para processo, linha do tempo para prazos, tabela para comparar regras, dois quadros lado a lado para opostos, cartões para gatilhos de prova.
- Caixas de destaque: 💡 CONCEITO-CHAVE, 🧠 MECANISMO, 🔗 CONEXÃO NORMATIVA, ⚠️ ATENÇÃO, 🧩 NÃO CONFUNDA.`;
const RESUMO = `Você é professor de cursos para concursos fiscais e de controle. Transforme a aula anexada em um resumo visual em HTML, completo e denso, para eu estudar e revisar.

CONTEÚDO
- Cubra a fonte inteira: regras, alíquotas, prazos, exceções, requisitos, jurisprudência, entendimento de banca e notas de rodapé.
- Use só o que está na fonte. Não complete com informação sua. Não cite número de aula nem de página.

${PADRAO_RESUMO}

SEÇÕES, NESTA ORDEM
1. Título do assunto e resumo estratégico, com no máximo 8 linhas: o que sustenta a maior parte das questões.
2. Desenvolvimento, em seções numeradas.
3. Exatamente 10 flashcards, em 2 colunas. A resposta começa escondida e aparece ao tocar no cartão.
4. Análise da banca: o que mais cai, pegadinhas que se repetem e uma dica do professor. Só o que a fonte permitir afirmar.
5. Cinco questões da própria fonte, com cabeçalho, enunciado e alternativas copiados palavra por palavra. O gabarito e o comentário começam escondidos, com um botão para mostrar. É proibido inventar ou adaptar questão. Se a fonte tiver menos de cinco, use as que houver.

ENTREGA
Responda com o HTML completo, começando em <!DOCTYPE html>, em um único bloco de código. Não escreva resumo do que fez e não corte partes com reticências ou avisos como "restante igual".
Se não couber em uma resposta, faça em partes. Cada parte é uma página HTML completa e começa com a linha <!-- RESUMO: Parte 1 -->, depois <!-- RESUMO: Parte 2 -->, e assim por diante. Não use hífen dentro desse nome. Espere eu escrever "continue" entre uma parte e outra.`;
const AJUSTE = `Ajuste o resumo em HTML que vou enviar junto com este prompt, no fim ou em arquivo. Faça só o que estiver em PEDIDOS, no fim.

COMO TRATAR CADA PEDIDO
- Ponto que estou esquecendo ou não sei: se o resumo ainda não tem, inclua na seção certa, com ⚠️ na frente. Se já tem, não repita: só coloque ⚠️ nesse trecho.
- Mudança de lei, alíquota ou prazo: troque apenas o trecho afetado e as partes que dependem dele, como flashcards e comentários de questões.
- Correção ou ajuste de visual: mude apenas o que foi pedido.

O QUE NÃO PODE MUDAR
- Todo o resto continua igual: textos, seções, tabelas, flashcards, questões, estilos e código. Não resuma, não corte e não troque a ordem.
- Se houver linhas como <!-- RESUMO: Parte 1 -->, mantenha todas. Não junte as partes.
- Única retirada permitida: botão e código para gerar PDF.

DE ONDE VEM O CONTEÚDO
Use a aula ou a norma que eu anexar. Se eu não anexar nada e o pedido depender de informação que não está no resumo, pergunte antes de escrever. Não invente número de artigo, prazo ou percentual.

PADRÃO PARA O QUE FOR NOVO

${PADRAO_RESUMO}

ENTREGA
Se tiver dúvida, pergunte antes. Depois, responda com o HTML completo em um único bloco de código, sem cortar nada e sem avisos como "restante igual". Abaixo do código, liste em até 5 linhas o que mudou e em que seção.
Se não couber em uma resposta, pare no fim de uma seção e espere eu escrever "continue" para seguir exatamente de onde parou.

PEDIDOS:
(escreva aqui)

HTML ATUAL:
(cole aqui ou envie em arquivo)`;
const VESPERA = `Você é professor de cursos para concursos fiscais e de controle. A partir só da aula ou do resumo anexado, escreva uma revisão de véspera que eu leia em até 1 minuto.

TAMANHO
- De 4 a 5 blocos e de 15 a 20 linhas no total, contando os títulos.

O QUE ENTRA
- Números: alíquotas, percentuais, limites, pisos e tetos.
- Prazos: dias, meses, anos e início de vigência.
- Exceções e pegadinhas: o que foge da regra geral, "pode" e "não pode", "só se aplica a", "exclui".
- Se a fonte quase não tiver números, use as distinções que a banca mais troca.

O QUE NÃO ENTRA
- Conceito básico, exemplo, histórico, questão e item óbvio de lista longa.
- Informação que não está na fonte.

FORMATO
- Só texto simples. Não use Markdown: nada de asteriscos, cerquilhas, tabelas ou bloco de código.
- Título de cada bloco em uma linha, em MAIÚSCULAS.
- Abaixo dele, uma informação por linha, começando com • e sem linha vazia entre elas.
- Uma linha vazia entre um bloco e outro.
- Estilo telegrafado, com → ↑ ↓ ✓ ✗. Pode juntar informações ligadas na mesma linha, separadas por |.

Exemplo do formato:
PRAZOS
• Decadência → 5 anos | Prescrição → 5 anos da constituição definitiva
• ✗ Não confunda: a contagem começa em datas diferentes

Responda só com a revisão, sem introdução nem comentário no fim.`;
const EDITAL = `Leia o edital anexado e prepare os dados para eu cadastrar o concurso no meu sistema de estudos.

Cargo: (escreva aqui o cargo e a especialidade)

Se eu não tiver escrito o cargo e o edital tiver mais de um, pare e me pergunte. Use também as retificações que eu anexar. Use só o que está no edital e diga o número do item de onde tirou cada dado. O que o edital não informar, escreva "não informado".

PARTE 1. CONCURSO
Nome curto, data da prova objetiva, banca, quantidade de questões e pontos.

PARTE 2. PESOS
Tabela com a matéria no meu sistema, a disciplina do edital, as questões, os pontos e o peso.
- O peso é a parte de cada matéria no total de pontos, e não na quantidade de questões. Some a discursiva quando o edital disser de que matéria ela é.
- Só números inteiros, somando exatamente 100. Quem ficar abaixo de 1 recebe 1. As sobras vão para as maiores partes decimais.
- Disciplinas do edital que caem na mesma matéria do meu sistema ficam em uma linha só, com os pontos somados.
- Se o edital só der o total de um bloco, divida os pontos dele pela quantidade de subitens de cada disciplina e escreva SUGESTÃO ao lado, para eu conferir.

PARTE 3. BLOCOS E MÍNIMOS
- Cada bloco da prova, as matérias dele e o mínimo de acerto em %, arredondado para cima.
- Mínimo na prova toda, em %.
- Se é proibido zerar alguma matéria e qual.
- Se questão errada desconta uma certa.

PARTE 4. ASSUNTOS
Um bloco de código para cada matéria. Antes dele, escreva o nome da matéria. Dentro dele, um assunto por linha, sem marcador, neste formato:
Assunto Geral > Assunto Específico > Subassunto
Use de um a três níveis.
1. Compare cada subitem do edital com a lista do fim, pelo sentido e não só pelas palavras. Procure em todas as matérias.
2. Se um assunto da lista já cobre o subitem, escreva a linha igual à da lista, com a numeração. Um assunto pode cobrir vários subitens e aparece uma vez só.
3. Se nenhum cobre, crie um assunto novo com um tema só. Siga a divisão e a numeração da matéria, continuando do último número.
4. Não crie assunto novo para subitem que cabe em um existente. Na dúvida, use o existente e avise na parte 5.
5. Matéria que não existe na lista entra com "MATÉRIA NOVA" depois do nome. Antes, veja se ela cabe como Assunto Geral de uma matéria existente.

PARTE 5. CONFERÊNCIA
Tabela com cada subitem do edital, o assunto que o cobre e a situação: já existe, novo ou em dúvida. Nenhum subitem pode ficar de fora. No fim, escreva quantos subitens o edital tem e quantos estão na tabela.

Se não couber em uma resposta, pare no fim de uma matéria e espere eu escrever "continue".

MATÉRIAS E ASSUNTOS CADASTRADOS:
[[ASSUNTOS]]`;
const DISCURSIVA = `Você é examinador de provas discursivas de concursos fiscais e de controle. Escreva o padrão de resposta do tema abaixo, para eu comparar com o meu texto.

Use o material que eu anexar. Se eu não anexar nada, use o seu conhecimento. Só cite artigo, súmula ou julgado se tiver certeza do número. Na dúvida, explique a regra e escreva "(conferir)".

Responda em texto simples, sem Markdown: nada de asteriscos, cerquilhas ou tabelas. Use estas quatro partes, com o título em MAIÚSCULAS:

O QUE O ENUNCIADO PEDE
Cada pergunta ou comando, um por linha.

PONTOS ESPERADOS
Para cada comando, o que a resposta precisa dizer, com a norma e o conceito, e quanto vale. Se o edital não der os valores, divida 100 pontos e avise que a divisão é sua.

RESPOSTA MODELO
Um texto com introdução, desenvolvimento e conclusão, na ordem do enunciado e com uma ideia central por parágrafo. Respeite o limite de linhas. Se não houver limite, use até 30 linhas de mais ou menos 12 palavras.

ERROS QUE TIRAM PONTOS
De 3 a 5 erros comuns neste tema.

Se o enunciado estiver incompleto, pergunte antes de responder.

ENUNCIADO:
(cole aqui)

BANCA, CARGO E LIMITE DE LINHAS:
(escreva aqui, se souber)`;
// [nome, título, para que serve, texto]
export const PROMPTS = [
    ['questoes', 'Questões de uma aula', 'Envie com o PDF da aula. O resultado entra em Biblioteca, Importar questões, De um assunto', QUESTOES],
    ['prova', 'Questões de uma prova', 'Envie com a prova e o gabarito definitivo. O resultado entra em Biblioteca, Importar questões, De uma prova', PROVA],
    ['resumo', 'Resumo em HTML', 'Envie com o PDF da aula. O resultado entra no resumo do assunto', RESUMO],
    ['ajuste', 'Ajustar um resumo', 'Para incluir insights, corrigir ou atualizar. Envie com o HTML atual e escreva os pedidos no fim', AJUSTE],
    ['vespera', 'Resumo de véspera', 'Envie com a aula ou o resumo. O resultado entra no resumo de véspera do assunto', VESPERA],
    ['edital', 'Edital novo', 'Envie com o edital e escreva o cargo. Gera pesos, mínimos e a lista para Cadastrar assuntos', EDITAL],
    ['discursiva', 'Padrão de resposta de discursiva', 'Cole o enunciado no fim. O resultado entra em Padrão de resposta da IA, no tema', DISCURSIVA]
];
const achar = (k) => PROMPTS.find(p => p[0] === k) || PROMPTS[0];
const chave = (k) => `gabnovo_prompt_${achar(k)[0]}`;
export const original = (k) => achar(k)[3];
export const texto = (k) => armazem.getItem(chave(k)) || original(k);
// Igual ao original não fica guardado: assim ela recebe as melhorias que vierem
export const guardar = (k, t) => armazem.setItem(chave(k), !t || t === original(k) ? '' : t);
const caminho = (a) => [a.subassunto_1 || a.nome_assunto, a.subassunto_2, a.subassunto_3].filter(Boolean).join(' > ');
const assuntos = () => materiasRaiz().map(m => [m.nome, D.assuntos.filter(a => Number(a.materia_id) === Number(m.id)).map(caminho).sort(cicloOrdemNatural)]).filter(([, l]) => l.length).map(([m, l]) => `MATÉRIA: ${m}\n${l.join('\n')}`).join('\n\n') || '(nenhum)';
export const paraCopiar = (k) => texto(k).replace('[[ASSUNTOS]]', () => assuntos());
