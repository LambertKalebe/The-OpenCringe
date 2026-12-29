const SEP = '[\\s_]+';
const phrase = (words: string) => words.split(' ').join(SEP);

const CHAT_PREFIX = new RegExp(
  `^(?:${[
    `(?:${phrase('conversa do whatsapp')}|${phrase('histórico do whatsapp')})${SEP}(?:com|-)`,
    `${phrase('whatsapp chat')}${SEP}(?:with|-)`,
  ].join('|')})${SEP}`,
  'i',
);

function baseName(name: string): string {
  let base = name.normalize('NFC').slice(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1).trim();
  // "Conversa.txt (1)", "Conversa (1).txt" e "Conversa.txt.zip"
  for (let before = ''; before !== base;) {
    before = base;
    base = base.replace(/\s*\(\d{1,3}\)$/, '').replace(/\.(?:txt|zip)$/i, '').trim();
  }
  return base;
}

/** O nome do arquivo segue o padrão que o WhatsApp usa ao exportar. */
export function hasChatPrefix(name: string): boolean {
  return CHAT_PREFIX.test(baseName(name));
}

/** Primeiro nome da lista que diz de quem é a conversa, ou ''. */
export function suggestTitle(...names: (string | null | undefined)[]): string {
  const known = names.filter((n): n is string => !!n);
  const best = known.find(hasChatPrefix);
  for (const name of best ? [best, ...known] : known) {
    const title = baseName(name).replace(CHAT_PREFIX, '').trim();
    if (title && !/^_?chat$/i.test(title)) return title;
  }
  return '';
}
