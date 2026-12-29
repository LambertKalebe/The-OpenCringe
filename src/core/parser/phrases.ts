import type { MessageKind } from '../types';

/**
 * Tabela editável das frases que o WhatsApp escreve no lugar do conteúdo.
 *
 * Atenção: muitas frases em português são palpites plausíveis, ainda não
 * conferidos numa exportação real. Ao confirmar ou corrigir uma, mexa só aqui.
 *
 * Cada frase vale para a mensagem inteira, nunca para um trecho. Maiúsculas,
 * espaços repetidos e ponto final são ignorados na comparação.
 */
const PHRASES: Partial<Record<MessageKind, string[]>> = {
  media: [
    '<Media omitted>', '<Mídia oculta>', '<Mídia omitida>', '<Mídia ocultada>',
    '<Arquivo de mídia oculto>', '<Arquivo de mídia omitido>', '<Ficheiro de multimédia oculto>',
    '<Ficheiro omitido>', '<Multimédia omitida>', '<Media oculta>',
    'media omitted', 'mídia omitida', 'mídia ocultada', 'arquivo de mídia oculto', 'multimédia omitida',
    'view once message omitted', 'view once photo omitted', 'view once video omitted',
    'mensagem de visualização única omitida', 'mensagem de visualização única ocultada',
  ],
  image: ['image omitted', 'photo omitted', 'imagem ocultada', 'imagem omitida', 'foto omitida', 'foto ocultada'],
  video: [
    'video omitted', 'video note omitted', 'vídeo omitido', 'vídeo ocultado',
    'mensagem de vídeo omitida', 'mensagem de vídeo ocultada',
  ],
  audio: [
    'audio omitted', 'voice message omitted', 'áudio ocultado', 'áudio omitido',
    'mensagem de voz omitida', 'mensagem de voz ocultada',
  ],
  sticker: [
    'sticker omitted', 'figurinha omitida', 'figurinha ocultada', 'sticker omitido', 'autocolante omitido',
  ],
  gif: ['GIF omitted', 'GIF omitido', 'GIF ocultado'],
  document: ['document omitted', 'documento omitido', 'documento ocultado'],
  contact: [
    'contact card omitted', 'cartão do contato omitido', 'cartão do contato ocultado',
    'cartão de contato omitido', 'cartão de contato ocultado', 'cartão de contacto omitido',
    'cartão do contacto omitido',
  ],
  location: [
    'live location shared', 'location shared', 'localização em tempo real compartilhada',
    'localização compartilhada', 'localização em tempo real partilhada', 'localização partilhada',
  ],
  deleted: [
    'This message was deleted', 'You deleted this message', 'This message was deleted by an admin',
    'Mensagem apagada', 'Esta mensagem foi apagada', 'Essa mensagem foi apagada',
    'Você apagou esta mensagem', 'Você apagou essa mensagem', 'Apagou esta mensagem',
    'Esta mensagem foi eliminada', 'Eliminou esta mensagem', 'Mensagem eliminada',
    'Esta mensagem foi apagada por um admin', 'Esta mensagem foi apagada por um administrador',
  ],
  call: [
    'Voice call', 'Video call', 'Missed voice call', 'Missed video call', 'Missed group voice call',
    'Missed group video call', 'Missed group call',
    'Chamada de voz', 'Chamada de vídeo', 'Ligação de voz', 'Ligação de vídeo', 'Videochamada',
    'Chamada de voz perdida', 'Chamada de vídeo perdida', 'Ligação de voz perdida', 'Ligação de vídeo perdida',
    'Ligação perdida', 'Chamada perdida', 'Videochamada perdida', 'Chamada de grupo perdida',
    'Ligação em grupo perdida', 'Chamada de voz não atendida', 'Chamada de vídeo não atendida',
    'Ligação de voz não atendida', 'Ligação de vídeo não atendida',
  ],
};

const EDITED = [
  '<This message was edited>', '<Mensagem editada>', '<Esta mensagem foi editada>', '<Essa mensagem foi editada>',
];

export const ATTACHED_SUFFIXES = ['arquivo anexado', 'file attached', 'ficheiro anexado'];
export const ATTACHED_PREFIXES = ['attached', 'anexado', 'anexo'];

export const POLL_MARKERS = ['ENQUETE:', 'POLL:', 'SONDAGEM:', 'INQUÉRITO:'];
export const POLL_OPTIONS = ['OPÇÃO:', 'OPTION:'];

/** Só links de mapa: "location: https://meusite" digitado por alguém continua texto. */
export const LOCATION =
  /^(?:localização(?: em tempo real)?|(?:live )?location): (?:[^\n]*[\s(])?https?:\/\/(?:maps\.|(?:www\.)?google\.[a-z.]+\/maps|goo\.gl\/maps|(?:www\.)?foursquare\.com)[^\s]*$/i;

/**
 * Avisos cujo texto livre (nome ou descrição do grupo) pode ter ": ".
 * São testados só contra o que vem antes do primeiro ": ".
 */
export const NOTICES_WITH_FREE_TEXT: RegExp[] = [
  /^.{1,100} (?:criou (?:o|este) grupo|created (?:the |this )?group|created community|criou a comunidade)(?: |$)/i,
  /^.{1,100} (?:mudou|alterou) (?:o nome|o assunto|a descrição) d(?:o|a|este|esta) (?:grupo|comunidade)(?: |$)/i,
  /^.{1,100} changed the (?:subject|group name|group description|community name)(?: |$)/i,
  /^.{1,100} (?:adicionou .{1,100} ao grupo|added .{1,100} to the group|added the group|adicionou o grupo)(?: |$)/i,
  /^.{1,100} (?:entrou (?:no grupo )?(?:usando|através)|joined (?:using|from))(?: |$)/i,
];

const CONTACT_NOTICES: RegExp[] = [
  /^(?:as )?mensagens e (?:as )?(?:ligações|chamadas) (?:são|estão) protegidas/i,
  /^as mensagens (?:que você enviar|enviadas|desta conversa|deste grupo|neste grupo|nesta conversa).*(?:criptografia|encriptação|encriptadas|protegidas)/i,
  /^(?:messages and calls|messages (?:you send )?to this (?:chat|group)|messages in this (?:chat|group)) .*(?:encrypt|secured)/i,
  /(?:criptografia|encriptação) de ponta a ponta|end-to-end encrypt/i,
  /(?:código de segurança|security code)/i,
  /(?:mensagens temporárias|disappearing messages|temporizador de mensagens|message timer)/i,
  /(?:privacidade avançada|advanced chat privacy|advanced privacy)/i,
  /(?:mudou|alterou) (?:para um novo número|o número|o seu número|de número|seu número)/i,
  /changed (?:to a new|their) (?:phone )?number|changed their phone number/i,
  /^você (?:bloqueou|desbloqueou) (?:este|esse) contato|^bloqueou este contacto|^you (?:un)?blocked this contact/i,
  /(?:conta comercial|business account|esta empresa|this business)/i,
  /^.{1,100} (?:está nos seus contatos|is a contact|não está nos seus contatos|is not a contact)$/i,
];

const GROUP_NOTICES: RegExp[] = [
  /^.{1,100} (?:adicionou|removeu|added|removed) .{1,}$/i,
  /^.{1,100} (?:saiu|left|entrou|joined|foi adicionado|foi adicionada|foi removido|foi removida|was added|was removed|were added|were removed)(?: (?:do grupo|the group|no grupo|ao grupo|da comunidade|the community|from the group|por .+|by .+))?$/i,
  /^(?:você|you) (?:foi|entrou|saiu|were|was|joined|left|agora|are now|are no longer|não é mais|já não)(?: |$)/i,
  /^.{1,100} (?:mudou|alterou|apagou|removeu) (?:a imagem|a foto|o ícone|as configurações|as definições|a descrição) d/i,
  /^.{1,100} (?:changed|deleted|removed) (?:this group's|the group's|the group|this group's) (?:icon|photo|settings|description|picture)/i,
  /^.{1,100} (?:fixou|afixou|pinned) (?:uma|a) (?:mensagem|message)$/i,
  /^.{1,100} (?:agora é admin|agora é administrador|não é mais admin|is now an admin|is no longer an admin)/i,
  /^.{1,100} (?:redefiniu o link|reset this group's invite link|redefiniu o link de convite)/i,
  /^(?:este grupo|this group|esta comunidade|this community) /i,
  /^.{1,100} (?:pediu para entrar|requested to join|ativou a aprovação|turned on admin approval|turned off admin approval)/i,
];

const GROUP_ENCRYPTION = /^(?:as )?(?:mensagens|messages) .*(?:n?este grupo|deste grupo|this group)/i;

const NOTICES = [...NOTICES_WITH_FREE_TEXT, ...CONTACT_NOTICES, ...GROUP_NOTICES];

const MAX_PHRASE = 80;

function normalize(phrase: string): string {
  return phrase.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
}

const KIND_BY_PHRASE = new Map<string, MessageKind>();
for (const [kind, list] of Object.entries(PHRASES)) {
  for (const phrase of list) KIND_BY_PHRASE.set(normalize(phrase), kind as MessageKind);
}
const EDITED_SET = new Set(EDITED.map(normalize));

export function phraseKind(text: string): MessageKind | null {
  if (text.length > MAX_PHRASE) return null;
  return KIND_BY_PHRASE.get(normalize(text)) ?? null;
}

export function isEditedMark(text: string): boolean {
  return text.length <= MAX_PHRASE && EDITED_SET.has(normalize(text));
}

export function isNotice(text: string): boolean {
  const line = text.slice(0, 600).replace(/\s+/g, ' ').trim();
  return NOTICES.some((re) => re.test(line));
}

/** Avisos de contato vêm primeiro: "Ana mudou o número" também existe numa conversa a dois. */
export function isGroupNotice(text: string): boolean {
  const line = text.slice(0, 600).replace(/\s+/g, ' ').trim();
  if (GROUP_ENCRYPTION.test(line)) return true;
  if (CONTACT_NOTICES.some((re) => re.test(line))) return false;
  return NOTICES_WITH_FREE_TEXT.some((re) => re.test(line)) || GROUP_NOTICES.some((re) => re.test(line));
}
