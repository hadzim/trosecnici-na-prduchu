export interface GameOptions {
  lives?: number;
  predators: boolean;
  campaign?: true;
  highlands?: true;
}

export function parseSeed(value: string | null) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 999999 ? number : null;
}

export function parseGameOptions(params: URLSearchParams): GameOptions {
  const geography = params.get('vysocina') === '1' ? { highlands: true as const } : {};
  if (params.get('kampan') === '1') return { campaign: true, predators: false, ...geography };
  const lives = Number(params.get('zivoty'));
  return {
    lives: Number.isInteger(lives) && lives >= 1 && lives <= 5 ? lives : undefined,
    predators: params.get('selmy') !== 'ne',
    ...geography,
  };
}
