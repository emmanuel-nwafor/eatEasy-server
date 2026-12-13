import dns from 'dns/promises';

/**
 * Some networks block plain DNS SRV queries, so `mongodb+srv://` URIs fail with
 * ETIMEOUT. This helper turns an SRV URI into a direct connection string and
 * asks a DNS-over-HTTPS resolver when the local resolver cannot answer.
 */
const DOH_ENDPOINTS = ['https://cloudflare-dns.com/dns-query', 'https://dns.google/resolve'];

const queryDoh = async (name: string, type: 'SRV' | 'TXT'): Promise<string[]> => {
  for (const endpoint of DOH_ENDPOINTS) {
    try {
      const response = await fetch(`${endpoint}?name=${encodeURIComponent(name)}&type=${type}`, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) continue;

      const payload = (await response.json()) as { Answer?: { data: string }[] };
      const answers = payload.Answer ?? [];

      if (answers.length > 0) {
        return answers.map((answer) => answer.data);
      }
    } catch {
      // Try the next resolver.
    }
  }

  return [];
};

const parseSrvAnswer = (answer: string): string | null => {
  const parts = answer.trim().split(/\s+/);
  const port = parts[parts.length - 2];
  const target = parts[parts.length - 1]?.replace(/\.$/, '');

  if (!port || !target) return null;
  return `${target}:${port}`;
};

export const resolveMongoUri = async (uri: string): Promise<string> => {
  if (!uri.startsWith('mongodb+srv://')) return uri;

  const withoutScheme = uri.slice('mongodb+srv://'.length);
  const slashIndex = withoutScheme.indexOf('/');
  const authority = slashIndex === -1 ? withoutScheme : withoutScheme.slice(0, slashIndex);
  const pathAndQuery = slashIndex === -1 ? '' : withoutScheme.slice(slashIndex);

  const pathQuestionIndex = pathAndQuery.indexOf('?');
  const database = pathQuestionIndex === -1 ? pathAndQuery : pathAndQuery.slice(0, pathQuestionIndex);
  const dbQuery = pathQuestionIndex === -1 ? '' : pathAndQuery.slice(pathQuestionIndex + 1);

  const atIndex = authority.lastIndexOf('@');
  const credentials = atIndex === -1 ? '' : authority.slice(0, atIndex + 1);
  const hostWithQuery = authority.slice(atIndex + 1);

  const questionIndex = hostWithQuery.indexOf('?');
  const host = questionIndex === -1 ? hostWithQuery : hostWithQuery.slice(0, questionIndex);
  const hostQuery = questionIndex === -1 ? '' : hostWithQuery.slice(questionIndex + 1);
  const originalQuery = [hostQuery, dbQuery].filter(Boolean).join('&');

  let hosts: string[] = [];
  let txtParams = '';

  try {
    const records = await dns.resolveSrv(`_mongodb._tcp.${host}`);
    hosts = records.map((record) => `${record.name}:${record.port}`);
  } catch {
    const [srvAnswers, txtAnswers] = await Promise.all([
      queryDoh(`_mongodb._tcp.${host}`, 'SRV'),
      queryDoh(host, 'TXT'),
    ]);

    hosts = srvAnswers
      .map(parseSrvAnswer)
      .filter((value): value is string => value !== null);

    if (hosts.length > 0) {
      txtParams = txtAnswers.map((answer) => answer.replace(/"/g, '')).join('&');
      console.log(`[MongoDB] Local DNS could not read the SRV record. Used DNS-over-HTTPS instead.`);
    }
  }

  if (hosts.length === 0) {
    throw new Error(
      `[MongoDB] Could not resolve the SRV record for ${host}. Check the internet connection or the DNS settings.`
    );
  }

  const params = [originalQuery, txtParams, 'tls=true'].filter(Boolean).join('&');
  return `mongodb://${credentials}${hosts.join(',')}${database}?${params}`;
};
