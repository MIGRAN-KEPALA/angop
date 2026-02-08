import { kv } from '@vercel/kv';
import crypto from 'crypto';

export const config = {
  runtime: 'edge',
};

function generateKey(length = 16) {
  return crypto.randomBytes(length).toString('hex');
}

function hashHWID(hwid) {
  return crypto.createHash('sha256').update(hwid).digest('hex');
}

function isRobloxRequest(headers) {
  const userAgent = headers.get('user-agent') || '';
  const accept = headers.get('accept') || '';
  const acceptLanguage = headers.get('accept-language') || '';
  const upgradeInsecure = headers.get('upgrade-insecure-requests') || '';
  
  const robloxPatterns = ['ROBLOX', 'Synapse', 'WinInet', 'RobloxStudio', 'Roblox/WinHttp'];
  const browserPatterns = ['Mozilla', 'Chrome', 'Safari', 'Firefox', 'Edge', 'Opera'];
  
  // Check browser indicators
  const hasBrowserHeaders = 
    acceptLanguage.length > 0 ||
    upgradeInsecure === '1' ||
    accept.includes('text/html');
  
  if (hasBrowserHeaders && !robloxPatterns.some(p => userAgent.includes(p))) {
    return false;
  }
  
  const hasRobloxUA = robloxPatterns.some(p => userAgent.includes(p));
  const emptyUA = userAgent === '' || userAgent === 'undefined';
  
  return hasRobloxUA || emptyUA;
}

export default async function handler(req) {
  // Block browser access
  if (!isRobloxRequest(req.headers)) {
    await kv.incr('stats:blocked:browser:generate-key');
    
    return new Response(JSON.stringify({ 
      success: false,
      error: 'Browser access denied'
    }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { hwid, token } = await req.json();

    if (!hwid) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Missing HWID' 
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validate token
    if (token) {
      const tokenData = await kv.get(`token:${token}`);
      if (!tokenData) {
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Invalid or expired token' 
        }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      await kv.del(`token:${token}`);
    }

    const hashedHWID = hashHWID(hwid);
    const newKey = generateKey();
    const now = Date.now();
    const expiresAt = now + 2000;

    const keyData = {
      key: newKey,
      hwid: hashedHWID,
      createdAt: now,
      expiresAt: expiresAt,
      used: false,
      usedAt: null,
      userAgent: req.headers.get('user-agent') || ''
    };

    await kv.set(`key:${newKey}`, keyData, { ex: 3 });

    return new Response(JSON.stringify({ 
      success: true,
      key: newKey,
      expiresAt: expiresAt,
      expiresIn: 2000
    }), {
      status: 200,
      headers: { 
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      },
    });

  } catch (error) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Internal server error',
      details: error.message
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
