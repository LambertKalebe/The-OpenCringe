// Intervalos explícitos, para não depender da tabela Unicode do motor JS.
const PICTO =
  '[\\u231A\\u231B\\u2328\\u23CF\\u23E9-\\u23F3\\u23F8-\\u23FA\\u25FB-\\u25FE\\u2600-\\u2604\\u260E\\u2611' +
  '\\u2614-\\u2685\\u2690-\\u2705\\u2708-\\u2712\\u2714\\u2716\\u271D\\u2721\\u2728\\u2733\\u2734\\u2744\\u2747' +
  '\\u274C\\u274E\\u2753-\\u2755\\u2757\\u2763\\u2764\\u2795-\\u2797\\u27A1\\u27B0\\u27BF\\u2B1B\\u2B1C\\u2B50\\u2B55' +
  '\\u{1F000}-\\u{1F0FF}\\u{1F12F}\\u{1F170}-\\u{1F19A}\\u{1F200}-\\u{1F3FA}\\u{1F400}-\\u{1FAFF}]';
// Símbolos que só são emoji quando vêm com o seletor de variação.
const TEXT_DEFAULT =
  '[\\u00A9\\u00AE\\u203C\\u2049\\u2122\\u2139\\u2194-\\u2199\\u21A9\\u21AA\\u24C2\\u25AA\\u25AB\\u25B6\\u25C0' +
  '\\u2934\\u2935\\u2B05-\\u2B07\\u3030\\u303D\\u3297\\u3299]\\uFE0F';
const TONE = '[\\u{1F3FB}-\\u{1F3FF}]';
const UNIT = `(?:${PICTO}(?:\\uFE0F|${TONE})*|${TEXT_DEFAULT})`;

const EMOJI = new RegExp(
  '[\\u{1F1E6}-\\u{1F1FF}]{2}' + // bandeiras de países
    '|[0-9#*]\\uFE0F?\\u20E3' + // teclas
    `|${UNIT}[\\u{E0020}-\\u{E007F}]*(?:\\u200D${UNIT})*`,
  'gu',
);
const MODIFIERS = new RegExp(`\\uFE0F|${TONE}`, 'gu');
const MAYBE_EMOJI = /[\u200D-\uFFFF\u00A9\u00AE]/;

/** Remove tom de pele e seletor de variação; mantém sequências ZWJ. */
export function normaliseEmoji(emoji: string): string {
  return emoji.replace(MODIFIERS, '');
}

/** Tira os emojis do texto (viram espaço) e devolve cada um normalizado. */
export function splitEmojis(text: string): { rest: string; emojis: string[] } {
  if (!MAYBE_EMOJI.test(text)) return { rest: text, emojis: [] };
  const emojis: string[] = [];
  const rest = text.replace(EMOJI, (match) => {
    emojis.push(normaliseEmoji(match));
    return ' ';
  });
  return { rest, emojis };
}
