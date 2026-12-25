import { CardInfoResponse, CardIdentifier } from '../types';

const apiBaseUrl = 'https://api.scryfall.com';

// Scryfall accepts up to 75 identifiers per /cards/collection request
export const collectionBatchSize = 75;

// Scryfall asks for 50-100ms between requests
const requestDelay = 100;

// 429 responses are missing Access-Control-Allow-Origin, so the browser hides
// them from us entirely - fetch rejects and we never see Retry-After. These
// back off on a curve instead, starting here and doubling.
const fallbackRetryDelay = 1e3;
const maxRetryDelay = 3e4;

const maxRetries = 5;

type CollectionResponse = {
  data: CardInfoResponse[];
  not_found: CardIdentifier[];
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// serializes every request through a single promise chain so that
// concurrent callers cannot sneak past the delay
let queue: Promise<unknown> = Promise.resolve();
let nextRequestTime = 0;

export const cardKey = (name: string, set?: string): string =>
  `${name.toLowerCase()}|${set?.toLowerCase() ?? ''}`;

const parseRetryAfter = (header: string | null): number | undefined => {
  if (!header) {
    return undefined;
  }

  // Retry-After is either a delay in seconds or an HTTP date
  const seconds = Number(header);

  if (!isNaN(seconds)) {
    return Math.max(0, seconds) * 1e3;
  }

  const date = Date.parse(header);

  return isNaN(date) ? undefined : Math.max(0, date - Date.now());
};

const postCollection = async (
  identifiers: CardIdentifier[]
): Promise<CollectionResponse> => {
  // Scryfall rejects identifiers carrying any key it does not know
  const body = JSON.stringify({
    identifiers: identifiers.map(({ name, set }) =>
      set ? { name, set } : { name }
    )
  });
  let backoff = fallbackRetryDelay;

  for (let attempt = 0; ; attempt++) {
    const delay = nextRequestTime - Date.now();

    if (delay > 0) {
      await sleep(delay);
    }

    nextRequestTime = Date.now() + requestDelay;

    let response: Response | undefined;
    let networkError: unknown;

    try {
      response = await fetch(`${apiBaseUrl}/cards/collection`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body
      });
    } catch (error) {
      // a rejected fetch is either a CORS-masked 429 or a dead network; we
      // cannot tell which, so treat both as retryable
      networkError = error;
    }

    if (response?.ok) {
      return (await response.json()) as CollectionResponse;
    }

    // only 429 is worth waiting out; fail fast on anything else
    if (response && response.status !== 429) {
      throw new Error(`Scryfall returned HTTP ${response.status}`);
    }

    if (attempt >= maxRetries) {
      throw (
        networkError ?? new Error('Scryfall is rate limiting us, giving up')
      );
    }

    const waitMs =
      (response && parseRetryAfter(response.headers.get('retry-after'))) ??
      backoff;

    backoff = Math.min(backoff * 2, maxRetryDelay);

    // hold every queued request until we are allowed to resume
    nextRequestTime = Date.now() + waitMs;
  }
};

const frontFaceName = (name: string): string =>
  name.toLowerCase().split(' // ')[0];

// matches returned cards back to the identifiers that asked for them, since
// /cards/collection omits anything it could not find
const mapResults = (
  identifiers: CardIdentifier[],
  { data }: CollectionResponse,
  into: Map<string, CardInfoResponse>
): void => {
  const pending = new Map<string, CardIdentifier[]>();

  for (const identifier of identifiers) {
    const name = identifier.name.toLowerCase();

    pending.set(name, [...(pending.get(name) ?? []), identifier]);
  }

  for (const card of data) {
    const name = card.name.toLowerCase();
    const candidates =
      pending.get(name) ?? pending.get(frontFaceName(card.name));

    if (!candidates?.length) {
      continue;
    }

    // a batch can ask for the same card in more than one set
    const index = candidates.findIndex(
      ({ set }) => set && set.toLowerCase() === card.set?.toLowerCase()
    );
    const [identifier] = candidates.splice(index < 0 ? 0 : index, 1);

    into.set(cardKey(identifier.name, identifier.set), card);
  }
};

const chunk = <T>(items: T[], size: number): T[][] => {
  const result: T[][] = [];

  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }

  return result;
};

// card data is immutable enough to keep for the life of the page
const cardCache = new Map<string, CardInfoResponse>();

// looks up every identifier in as few requests as Scryfall allows, keyed by
// cardKey(name, set) - anything Scryfall could not find is simply absent
export const fetchCards = async (
  identifiers: CardIdentifier[]
): Promise<Map<string, CardInfoResponse>> => {
  const result = new Map<string, CardInfoResponse>();
  const missing: CardIdentifier[] = [];

  for (const { name, set } of identifiers) {
    const key = cardKey(name, set);
    const cached = cardCache.get(key);

    if (cached) {
      result.set(key, cached);
    } else {
      missing.push({ name, set });
    }
  }

  for (const batch of chunk(missing, collectionBatchSize)) {
    const response = queue.then(() => postCollection(batch));

    // keep the chain alive even if this request rejects
    queue = response.catch(() => undefined);

    try {
      mapResults(batch, await response, result);

      for (const { name, set } of batch) {
        const key = cardKey(name, set);
        const card = result.get(key);

        if (card) {
          cardCache.set(key, card);
        }
      }
    } catch (error) {
      console.error('Failed to fetch a batch of card info', error);
    }
  }

  return result;
};
