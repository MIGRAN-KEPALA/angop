import { kv } from '@vercel/kv';

export const config = {
  runtime: 'edge',
};

export default async function handler(req) {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const url = new URL(req.url);
    const adminToken = url.searchParams.get('token');

    if (adminToken !== process.env.ADMIN_TOKEN) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Unauthorized' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const totalRequests = await kv.get('stats:total:requests') || 0;
    const totalExecutions = await kv.get('stats:total:executions') || 0;
    const blockedBrowser = await kv.get('stats:blocked:browser') || 0;
    const blockedScraper = await kv.get('stats:blocked:scraper') || 0;
    const blockedGenKey = await kv.get('stats:blocked:browser:generate-key') || 0;
    const blockedLoader = await kv.get('stats:blocked:browser:loader') || 0;
    
    // Get recent blocked attempts
    const recentBlocked = await kv.lrange('blocked:attempts', 0, 9);
    const parsedBlocked = recentBlocked.map(item => JSON.parse(item));

    return new Response(JSON.stringify({ 
      success: true,
      stats: {
        totalRequests,
        totalExecutions,
        blocked: {
          browser: blockedBrowser,
          scraper: blockedScraper,
          generateKey: blockedGenKey,
          loader: blockedLoader,
          total: blockedBrowser + blockedScraper + blockedGenKey + blockedLoader
        },
        recentBlockedAttempts: parsedBlocked
      }
    }, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (error) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Internal server error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
