import type { StopwordPrefs } from '../types';

const PT = `
a à às ao aos o os as um uma uns umas de do da dos das dum duma em no na nos nas num numa nuns numas
por pelo pela pelos pelas para pro pra pros pras com sem sob sobre entre até ate após apos desde contra perante
e ou mas nem que quê porque porquê pois se como quando onde aonde enquanto embora então entao logo portanto porém porem
eu tu você voce vocês voces ele ela eles elas nós vós me mim comigo te ti contigo lhe lhes si consigo conosco
meu minha meus minhas teu tua teus tuas seu sua seus suas nosso nossa nossos nossas dele dela deles delas
este esta estes estas esse essa esses essas isto isso aquele aquela aqueles aquelas aquilo
deste desta destes destas desse dessa desses dessas disto disso daquele daquela daqueles daquelas daquilo
neste nesta nestes nestas nesse nessa nesses nessas nisto nisso naquele naquela naqueles naquelas naquilo nele nela neles nelas
àquele àquela àquilo qual quais quem cujo cuja quanto quanta quantos quantas
não nao sim já ja ainda também tambem só so mais menos muito muita muitos muitas pouco pouca poucos poucas
tão tao tanto tanta tantos tantas bem mal aqui aí ai ali lá la cá ca agora depois antes sempre nunca
hoje ontem amanhã amanha todo toda todos todas tudo nada algo alguém alguem ninguém ninguem
algum alguma alguns algumas nenhum nenhuma cada outro outra outros outras mesmo mesma mesmos mesmas
próprio própria próprios próprias qualquer quaisquer assim apenas quase talvez inclusive
ser é és são sou somos era eras eram éramos fui foi foste fomos foram seja sejam fosse fossem for forem será sera serão seria seriam sendo sido
estar está esta estás estão estao estou estamos estava estavam estávamos esteve estive estiver esteja estejam estivesse estando estado
tá ta tão tô to tava tavam tamo tamos tiver
ter tem têm tenho temos tinha tinham tive teve tiveram tenha tenham tivesse terá teria tendo tido
haver há havia houve haja hei
ir vou vai vais vamos vão vao ia iam indo fosse
fazer faz fazem faço faco fez fiz fazendo feito
poder pode podem posso podemos podia pude pôde poderia
dar dá da dou deu dei
quero quer queria sei sabe acho acha
vez vezes coisa coisas aliás alias etc
oi olá ola né ne eh ah oh uai ué ue hum hm hmm ahn hã aham uhum opa ei eita
`;
const CHAT = `
vc vcs vo cê ce cês ces tb tbm tmb pq q qq oq oque n nn ñ s ss sla slk mds pfv pfvr pf plmds
blz flw vlw obg obgd obgda msm mt mto mta mtos mtas hj dps dpois agr ngm alg cmg ctg qm qnd qdo qnt qto
td tds tdo tda aq aki ae aew eae fds vdd bjs bj abs p pro pros pras d c eh naum entt entao ent ta tah to tou tavo
axo soh jah tipo ok okay okk
`;
const EN = `
the an and or but if of at by for with about to from in on off up down out over under is am are was were be been being
have has had do does did doing will would can could should may might must not no yes it its he she we they
you your yours my mine his her hers our ours their them us this that these those what which who whom when where why how
so than too very just there here all any some i'm it's don't can't you're that's
`;

const split = (s: string) => s.split(/\s+/).filter(Boolean);
const clean = (s: string) => s.trim().normalize('NFC').toLowerCase().replace(/’/g, "'");

export const BUILTIN_STOPWORDS: ReadonlySet<string> = new Set([...split(PT), ...split(CHAT), ...split(EN)]);

/** Lista padrão + adicionadas - removidas; se estiver nas duas, a remoção vale. */
export function buildStopwords(prefs: StopwordPrefs): Set<string> {
  const set = new Set(BUILTIN_STOPWORDS);
  for (const w of prefs.added) set.add(clean(w));
  for (const w of prefs.removed) set.delete(clean(w));
  return set;
}
