import { DeckLine } from '../types';

// a trailing token is only a set code when it is parenthesized - treating any
// last word as one eats part of the card name ("Hangarback Walker" would ask
// Scryfall for "Hangarback" in set "Walker")
const setCodePattern = /^\(([A-Za-z0-9]{1,6})\)$/;

const collectorNumberPattern = /^\d+$/;

// handles "4 Card Name", "4x Card Name", "4 Card Name (SET)" and the MTG
// Arena "4 Card Name (SET) 123" flavor; lines without a leading count (deck
// section headers, comments, blanks) are skipped
export const parseDeckList = (deck: string): DeckLine[] => {
  const result: DeckLine[] = [];

  for (const line of deck.split('\n')) {
    const [rawCount, ...rest] = line.trim().split(/\s+/);
    const count = parseInt(rawCount, 10);

    if (isNaN(count) || count < 1) {
      continue;
    }

    // MTG Arena puts a collector number after the set code
    if (rest.length > 1 && collectorNumberPattern.test(rest[rest.length - 1])) {
      rest.pop();
    }

    const setMatch =
      rest.length > 1 ? setCodePattern.exec(rest[rest.length - 1]) : null;
    let set: string | undefined;

    if (setMatch) {
      [, set] = setMatch;
      rest.pop();
    }

    const name = rest.join(' ');

    if (!name) {
      continue;
    }

    result.push({ name, set, count });
  }

  return result;
};
