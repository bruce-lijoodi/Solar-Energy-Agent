// Shared Overpass API client. Files starting with "_" are not exposed as routes by Vercel.
// Tries several public Overpass servers in order, since any one of them may be down or busy.
const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

// Overpass usage policy asks clients to identify themselves.
const USER_AGENT = 'SolarEnergyAgent/1.0 (+https://github.com/bruce-lijoodi/Solar-Energy-Agent)';

export async function queryOverpass(query) {
  const errors = [];

  for (const server of OVERPASS_SERVERS) {
    try {
      const response = await fetch(server, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(20000)
      });

      if (!response.ok) {
        errors.push(`${server}: HTTP ${response.status}`);
        continue;
      }

      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        // Overpass reports errors (timeouts, rate limits) as XML/HTML with a 200 status
        errors.push(`${server}: non-JSON response: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150)}`);
      }
    } catch (error) {
      errors.push(`${server}: ${error.message}`);
    }
  }

  throw new Error(`All Overpass servers failed (${errors.join('; ')})`);
}
