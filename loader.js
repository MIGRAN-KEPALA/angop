import { kv } from '@vercel/kv';
import crypto from 'crypto';

export const config = {
  runtime: 'edge',
};

function hashHWID(hwid) {
  return crypto.createHash('sha256').update(hwid).digest('hex');
}

function isRobloxRequest(headers) {
  const userAgent = headers.get('user-agent') || '';
  const accept = headers.get('accept') || '';
  const acceptLanguage = headers.get('accept-language') || '';
  const upgradeInsecure = headers.get('upgrade-insecure-requests') || '';
  
  const robloxPatterns = ['ROBLOX', 'Synapse', 'WinInet', 'RobloxStudio', 'Roblox/WinHttp'];
  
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
    await kv.incr('stats:blocked:browser:loader');
    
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
    const { key, hwid, scriptId, token } = await req.json();

    if (!key || !hwid || !scriptId) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Missing required parameters' 
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validate token
    if (token) {
      const tokenData = await kv.get(`token:${token}`);
      if (!tokenData || tokenData.scriptId !== scriptId) {
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Invalid token' 
        }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    const hashedHWID = hashHWID(hwid);
    const keyData = await kv.get(`key:${key}`);
    
    if (!keyData) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Invalid or expired key' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (Date.now() > keyData.expiresAt) {
      await kv.del(`key:${key}`);
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Key expired' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (keyData.used) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Key already used' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (keyData.hwid !== hashedHWID) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'HWID mismatch' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    keyData.used = true;
    keyData.usedAt = Date.now();
    await kv.set(`key:${key}`, keyData, { ex: 1 });

    const scriptData = await kv.get(`script:${scriptId}`);
    
    if (!scriptData) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Script not found' 
      }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await kv.incr(`stats:${scriptId}:executions`);
    await kv.incr('stats:total:executions');
    
    return new Response(JSON.stringify({ 
      success: true,
      script: scriptData.content,
      version: scriptData.version || '1.0.0',
      lastUpdate: scriptData.lastUpdate,
      _protected: true
    }), {
      status: 200,
      headers: { 
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate, private',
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
