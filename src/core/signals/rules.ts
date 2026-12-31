import type { GreenRule, RedRule, TextRule } from '../types';

/**
 * Frases procuradas em cada mensagem, já em minúsculas e sem acento.
 *
 * São regras abertas, não um diagnóstico: uma frase pode ser brincadeira, citação
 * ou letra de música. Por isso a tela sempre mostra o trecho junto. Ao mexer aqui,
 * acrescente um caso em signals.test.ts.
 */
const VC = '(?:voce|vc|vcs|ce|tu|cv)';
const ESTA = '(?:esta|ta|eh|e|es|tas|estas)';
const PRA = '(?:para|pra|pro|p)';

const PATTERNS: Record<TextRule, string[]> = {
  control: [
    `com quem ${VC} (?:${ESTA}|estava|tava|foi|saiu|vai)\\b`,
    `(?:me )?(?:manda|envia|passa|compartilha) (?:a |sua |tua )?localizacao (?:agora|ja)\\b`,
    `(?:me )?(?:passa|da|manda|diz) (?:a )?(?:sua|tua) senha\\b`,
    `deixa eu ver (?:o )?(?:seu|teu) celular`,
    `nao (?:quero|gosto) (?:que |de )?${VC} (?:falando|conversando|saindo|usando|andando|sai|fal[ea]|convers[ea]|us[ea]|vista|va|and[ea])`,
    `(?:quem|que) (?:e|eh) ess[ea] (?:cara|menin[oa]|mulher|homem|amig[oa]) (?:que|ai)`,
    `${VC} (?:tava|estava|ta|esta) online e (?:nao|n) (?:me )?respond`,
    `(?:eu )?te proibo`, `${VC} nao vai (?:sair|falar com|usar ess[ea])`, `(?:bloqueia|exclui|apaga) (?:ele|ela|esse cara|essa menina)\\b`,
    `who (?:are|were) you with`, `(?:send|share) (?:me )?your location (?:now|right now)`, `give me your password`, `let me see your phone`,
    `i do(?:n't| not) want you (?:to (?:talk|go|wear|see)|talking|going|wearing|seeing)`, `you were online and (?:didn't|did not)`, `i forbid you`,
  ],
  guilt: [
    `depois de tudo (?:o )?que (?:eu )?(?:fiz|faco)`, `(?:a )?culpa (?:e|eh) (?:toda )?(?:sua|tua)`, `(?:isso (?:e|eh) )?por sua culpa`,
    `se ${VC} (?:me amasse|gostasse de mim|se importasse)`, `${VC} me obrig(?:a|ou)`, `olha o que ${VC} me (?:fez|faz)`,
    `${VC} nunca (?:liga|ligou|se importa|se importou) (?:pra|para|comigo|com) ?`, `${VC} so pensa em (?:${VC}|si)\\b`,
    `after everything i(?:'ve| have)? (?:did|done)`, `(?:it's|its|this is) (?:all )?your fault`, `if you (?:really )?(?:loved|cared about) me`, `you made me do`, `look what you made me`,
  ],
  belittle: [
    `${VC} ${ESTA} (?:muito |mt |mto |tao |um |uma |bem )?(?:burr[oa]|idiota|inutil|ridicul[oa]|imbecil|otari[oa]|fracassad[oa]|patetic[oa]|incompetente|nojent[oa]|lixo)`,
    `cala(?: a|te a)? boca`, `ninguem (?:mais )?(?:vai )?te (?:quer|querer|aguenta|aguentar)\\b`, `${VC} nao (?:presta|serve ${PRA} nada|vale nada)`,
    `${VC} nao faz nada (?:direito|certo)`, `que vergonha de ${VC}`,
    `you(?:'re| are) (?:so |such an? |an? )?(?:stupid|idiot|useless|pathetic|worthless|dumb|loser)`, `shut (?:the \\w+ )?up\\b`, `nobody (?:else )?(?:will|would) (?:ever )?(?:want|love) you`,
  ],
  dismiss: [
    `${VC} ${ESTA} (?:exagerando|louc[oa]|maluc[oa]|surtand[oa]|surtad[oa]|viajando|fazendo drama|paranoic[oa])`, `(?:isso )?(?:e|eh) coisa da (?:sua|tua) cabeca`,
    `para de (?:drama|show|graca|frescura|mimimi)`, `(?:quanto|que|pouco) (?:drama|mimimi|frescura)\\b`, `eu nunca (?:disse|falei|fiz) isso`,
    `${VC} (?:entende|entendeu|leva|levou) tudo errado`, `${VC} (?:e|eh) muito sensivel`,
    `you(?:'re| are) (?:overreacting|crazy|insane|paranoid|too sensitive|imagining)`, `(?:it's|its) all in your head`, `stop being (?:so )?(?:dramatic|sensitive)`, `i never said that`,
  ],
  threat: [
    `${VC} vai (?:se arrepender|ver so|me pagar|pagar por isso|pagar caro)`, `(?:eu )?vou (?:acabar com|te expor|contar ${PRA} todo mundo)`,
    `se ${VC} (?:fizer|for|sair|falar|terminar|contar)[^.!?]{0,40} (?:acabou|eu termino|eu sumo|nao me procur)`, `(?:e|eh) (?:a )?(?:sua|tua) ultima chance`, `nao me procur[ea] (?:nunca )?mais`,
    `(?:eu )?vou te (?:bater|matar|quebrar)\\b(?! de rir)`,
    `you(?:'ll| will) (?:regret|pay for) (?:this|it)`, `(?:this is|it's) your last chance`, `if you (?:leave|go|tell)[^.!?]{0,40} (?:we're done|it's over)`, `i(?:'ll| will) (?:ruin|expose|hurt) you`,
  ],
  cold: [
    `^tanto faz\\b`, `faz (?:o )?que (?:${VC} )?quiser`, `^(?:ah )?deixa (?:pra|para) la[.!]*$`, `nao quero (?:mais )?(?:falar|conversar)(?: (?:sobre|com|contigo|agora))?`,
    `me deixa em paz`, `^(?:e )?dai\\?*$`, `^problema (?:seu|teu)`, `nao (?:me )?enche`,
    `^whatever\\b`, `do (?:whatever|what) you want`, `leave me alone`, `i don'?t care\\b`, `not my problem`,
  ],
  excuse: [
    `(?:so )?vi (?:so )?agora\\b`, `esqueci de (?:te )?responder`, `te respondo (?:depois|mais tarde|amanha|ja ja)`, `(?:to|tou|estou|tava|ando) (?:meio |muito )?sem tempo`, `(?:desculpa|foi mal|perdao)[^.!?]{0,20} (?:a |pela )?demora`, `(?:tava|estava|to|ando) (?:muito |mt |na |numa |mto |super )?(?:ocupad[oa]|corrid[oa]|correria)`,
    `(?:fiquei|tava) sem (?:bateria|internet|sinal)`, `nao vi (?:a |sua |tua )?(?:mensagem|msg)`,
    `just saw (?:this|your)`, `forgot to (?:reply|answer|respond)`, `sorry (?:for )?(?:the )?(?:late|slow)`, `(?:been|was) (?:so |really |super )?busy`, `my phone died`,
  ],
  support: [
    `(?:to|tou|estou) aqui ${PRA} (?:${VC}|o que|oq|tudo)\\b`, `(?:to|tou|estou) (?:aqui|contigo|com ${VC})(?: ${PRA} (?:o que|oq|tudo|qualquer|te|${VC}))?\\b(?=.*(?:precis|sempre|contigo|com ${VC}|te ajud|tudo))`, `(?:pode )?cont(?:a|ar|e) comigo`,
    `vai (?:dar|ficar) (?:tudo )?(?:certo|bem)\\b`, `(?:to|estou) torcendo (?:por|pra|muito)`, `vai conseguir`, `${VC} consegue\\b`, `(?:quer|precisa de) ajuda\\?`, `(?:quer )?(?:conversar|desabafar)\\?`, `for[cç]a ai`,
    `i(?:'m| am) here for you`, `you(?:'ve)? got this`, `it(?:'s| is| will)(?: going to)? be (?:ok|okay|alright|fine)`, `you can count on me`, `(?:do you )?(?:need|want) (?:any |some )?help\\?`, `rooting for you`,
  ],
  care: [
    `chegou (?:bem|em casa|ai|direitinho)`, `ja (?:comeu|almocou|jantou|tomou (?:o )?(?:remedio|agua|cafe))`, `se cuida\\b`, `cuidado (?:ai|na|no|com)\\b`, `melhoras\\b`, `avisa (?:quando|assim que) cheg`,
    `(?:como (?:foi|ta|esta) (?:o |seu |teu |a )?(?:dia|prova|trabalho|reuniao|consulta|entrevista))`, `(?:ta|esta|tu ta|vc ta) (?:tudo )?(?:bem|melhor)\\?`, `dormiu bem`, `leva (?:um |o )?(?:casaco|guarda)`,
    `(?:did you )?(?:get|got) home (?:ok|safe)`, `(?:have|did) you (?:eaten|eat)`, `take care\\b`, `get well`, `text me when you`, `how was (?:your|the) (?:day|test|work|meeting|interview)`, `are you (?:ok|okay|feeling better)\\?`,
  ],
  repair: [
    `(?:me )?desculp[ae]\\b(?! (?:a |pela )?demora)`, `\\bfoi mal\\b(?! (?:a |pela )?demora)`, `me perdoa`, `(?:eu )?errei\\b`, `${VC} (?:tem|tinha|ta com a|esta com a) razao`, `(?:nao foi )?minha culpa`, `vamos (?:resolver|conversar (?:sobre|com calma))`,
    `i(?:'m| am) (?:so |really )?sorry\\b(?! (?:for )?(?:the )?late)`, `my (?:bad|fault)\\b`, `you(?:'re| were| are) right\\b`, `i was wrong`, `forgive me`,
  ],
  gratitude: [
    `\\bobrigad(?:a|o|ao|inha|inho|issima|issimo)\\b`, `\\b(?:obg|obgd|brigad[ao]|vlw|valeu)\\b`, `(?:te )?agradeco\\b`, `sou grat[oa]`,
    `thank(?:s| you)\\b`, `\\b(?:thx|tysm|ty)\\b`, `i appreciate`,
  ],
  affection: [
    `\\bt[ei] ?(?:amo|adoro)\\b`, `\\bamo (?:${VC}|vcs)\\b`, `\\btiamu\\b`, `(?:que |to com |tou com |estou com |muita |mta |morrendo de )?saudades?\\b(?: de ${VC}| sua| tua)?`, `gosto (?:muito |mt |mto |tanto )?de ${VC}`, `(?:meu|minha) (?:amor|vida|bem|paixao|querid[ao]|lind[ao])\\b`,
    `penso (?:muito )?em ${VC}`, `(?:pensando|sonhei) (?:em|com) ${VC}`,
    `\\bi? ?love (?:you|u|ya)\\b`, `\\b(?:i )?miss (?:you|u)\\b`, `\\bily\\b`, `thinking (?:of|about) you`,
  ],
  plans: [
    `\\b(?:bora|vamos|vamo|partiu) (?:marcar|combinar|sair|ver|no|na|pro|pra|jantar|almocar|comer|tomar|viajar|assistir|se ver|nos ver)\\b`, `(?:que|q) tal (?:a gente|nos|um|uma|irmos|sair|amanha|sabado|domingo|sexta)`, `quando a gente (?:se ve|sai|vai)`, `a gente (?:podia|pode|devia) (?:sair|ir|marcar|fazer|ver|se ver)`, `(?:quer|topa) (?:sair|ir|jantar|almocar|vir|ver)\\b`,
    `(?:let's|lets) (?:go|meet|do|get|grab|have|watch|plan)`, `(?:want|wanna) (?:to )?(?:go|meet|hang|grab|come|watch)`, `when (?:are|can) we (?:meet|see|hang|go)`, `how about (?:we|a|some|tomorrow|saturday|sunday|friday)`,
  ],
  praise: [
    `(?:que |tenho |tanto |muito )?orgulho de ${VC}`, `parabens\\b`, `${VC} (?:${ESTA} |ficou |foi |fica )?(?:muito |mt |mto |tao |a pessoa mais |o mais |a mais |demais de )?(?:lind[oa]|incrivel|maravilhos[oa]|demais|perfeit[oa]|genial|inteligente|gat[oa]|fofo|fofa|talentos[oa]|otim[oa])\\b`, `(?:admiro|confio em) ${VC}`, `mandou (?:muito |mt )?bem`, `arrasou`,
    `(?:so )?proud of you`, `congrat(?:s|ulations)`, `you(?:'re| are| look) (?:so |really |the most |absolutely )?(?:beautiful|amazing|great|awesome|cute|gorgeous|brilliant|smart|incredible|perfect)\\b`, `(?:good|great|nice) job\\b`, `well done\\b`,
  ],
};

export const RED_RULES: readonly RedRule[] = ['control', 'threat', 'belittle', 'guilt', 'dismiss', 'cold', 'excuse'];
export const GREEN_RULES: readonly GreenRule[] = ['affection', 'care', 'support', 'repair', 'gratitude', 'praise', 'plans'];
/** Alertas em que mostramos onde buscar ajuda. */
export const SERIOUS_RULES: readonly RedRule[] = ['control', 'threat', 'belittle'];
export const ALL_RULES: readonly TextRule[] = [...RED_RULES, ...GREEN_RULES];

const compile = (parts: string[]) => new RegExp(parts.map((p) => (/^(?:\^|\\b)/.test(p) ? p : `\\b(?:${p})`)).join('|'));
export const RULE_MATCHERS: readonly { rule: TextRule; test: RegExp }[] = ALL_RULES.map((rule) => ({ rule, test: compile(PATTERNS[rule]) }));

const WORDS = (list: string) => new Set(list.trim().split(/\s+/));

/** Palavrões e abreviações comuns. Serve para contar, nunca aparece na tela. */
export const SWEARS = WORDS(`
porra caralho krl crl merda bosta puta puto putaria foda fodase fodeu fuder foder pqp vsf vtnc tnc fdp cacete buceta cu cuzao arrombado arrombada viado desgraca desgracado desgracada
fuck fucking fucked shit bullshit bitch asshole damn wtf crap bastard
`);
/** Resposta seca: a mensagem inteira é só isto. */
export const DRY = WORDS(`
ok okay okk ta tah sim s nao n hm hmm hum uhum aham blz beleza certo ata entendi pode k legal top show bom sei eh isso talvez vlw joia
yes no yeah yep nope nah sure fine cool kk mhm right maybe alright
`);
export const GREETING = /^(?:(?:oi+|ola|opa|e ai|eai|eae|hey+|hi+|hello|yo)\b|bo[am] (?:dia|tarde|noite)|bomdia|good (?:morning|afternoon|evening|night)|buongiorno)/;
