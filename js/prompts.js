// Prompt modelo para gerar o JSON de questões. O dela, se editado, fica guardado à parte.
import { armazem } from './config.js';
export const PROMPT_QUESTOES = `Extraia TODAS as questões do PDF anexado, da teoria e da lista final, e responda com um único array JSON válido, sem nenhum texto antes ou depois.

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
5. Questão repetida entra uma vez só, com o comentário mais completo.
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
export const PROMPT_PROVA = '\n\nEsta é uma prova com várias matérias. Em cada questão, crie também os campos "materia" e "assunto".';
export const promptQuestoes = () => armazem.getItem('gabnovo_prompt_questoes') || PROMPT_QUESTOES;
export const guardarPrompt = (t) => armazem.setItem('gabnovo_prompt_questoes', t || PROMPT_QUESTOES);
