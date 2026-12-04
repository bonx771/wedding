export function connectGuestbook({ supabaseUrl, publishableKey }) {
  const url = new URL('/rest/v1/wishes', supabaseUrl.trim());
  const key = publishableKey.trim();
  if (url.protocol !== 'https:' || !key.startsWith('sb_publishable_')) {
    throw new Error('Guestbook needs an HTTPS project URL and a publishable key.');
  }

  async function request(target, options) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(target, {
        ...options,
        headers: { apikey: key, ...options?.headers },
        signal: controller.signal,
        cache: 'no-store'
      });
      if (!response.ok) throw new Error(`Guestbook request failed (${response.status}).`);
      return options?.method === 'POST' ? undefined : await response.json();
    } finally {
      window.clearTimeout(timeout);
    }
  }

  return {
    async read() {
      const target = new URL(url);
      target.search = new URLSearchParams({ select: 'name,message,created_at', order: 'created_at.desc,id.desc' });
      const rows = await request(target);
      return rows.map(({ name, message, created_at }) => ({ name, message, timestamp: created_at }));
    },
    write(wish) {
      return request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(wish)
      });
    }
  };
}

export function createWishId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
