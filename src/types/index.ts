export type DeckEntry = {
  id: string;
  name: string;
  set: string;
  image: string;
  color: string;
  type: string;
};

export type DeckLine = {
  name: string;
  set?: string;
  count: number;
};

export type CardIdentifier = {
  name: string;
  set?: string;
};

export type CardInfoResponse = {
  id: string;
  name: string;
  set?: string;
  highres_image: boolean;
  image_uris?: {
    small: string;
    normal: string;
    large: string;
    png: string;
    art_crop: string;
    border_crop: string;
  };
  color_identity: string[];
  mana_cost: string;
  cmc: number;
  type_line: string;
};

export type DataPoint = {
  name: string;
  value: number;
};

export enum CardTypes {
  Land = 'Land',
  Creature = 'Creature',
  Spell = 'Spell',
  Artifact = 'Artifact',
  Enchantment = 'Enchantment'
}

export enum ManaColors {
  White = 'W',
  Black = 'B',
  Red = 'R',
  Blue = 'U',
  Green = 'G'
}

export enum DisplayModes {
  Images,
  List
}

export type DrawPageForm = {
  deck: string;
  drawCount: number;
};
