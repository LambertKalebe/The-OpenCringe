import type { Participant } from '../types';

const LINK = /(?:https?:\/\/|www\.)\S+/gi;
const EMAIL = /[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+/g;
/** Telefones, CPF, cartões e códigos: qualquer sequência com 7 dígitos ou mais. */
const LONG_NUMBER = /\+?\(?\d(?:[\s().-]{0,2}\d){6,}/g;

export interface Mask { person(id: number): string; text(raw: string): string }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Letras: A, B… Z, 27, 28… */
export const personLetter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));

/**
 * Troca nomes por "Pessoa A" e tira links, e-mails e números longos. Só conhece os
 * nomes de quem participa: apelidos e outras pessoas citadas continuam no texto.
 */
export function createMask(people: Participant[], hideNames: boolean, label: (letter: string) => string): Mask {
  const names = people.map((p, i) => (hideNames ? label(personLetter(i)) : p.name));
  const known = new Map<string, string>();
  if (hideNames) {
    people.forEach((p, i) => {
      const full = p.name.toLowerCase().trim();
      const first = full.split(/\s+/)[0];
      if (!known.has(full)) known.set(full, names[i]);
      // Um primeiro nome repetido vira o da primeira pessoa; o que importa é não sair.
      if (first.length >= 3 && /^\p{L}+$/u.test(first) && !known.has(first)) known.set(first, names[i]);
    });
  }
  const keys = [...known.keys()].filter(Boolean).sort((a, b) => b.length - a.length);
  const pattern = keys.length ? new RegExp(`(^|[^\\p{L}\\p{N}])(${keys.map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null;
  return {
    person: (id) => names[id] ?? '?',
    text(raw) {
      let out = raw.replace(LINK, '[link]').replace(EMAIL, '[e-mail]').replace(LONG_NUMBER, '[número]');
      if (pattern) out = out.replace(pattern, (_, before: string, name: string) => before + (known.get(name.toLowerCase()) ?? name));
      return out;
    },
  };
}
