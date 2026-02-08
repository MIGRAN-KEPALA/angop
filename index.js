import { kv } from '@vercel/kv';
import crypto from 'crypto';

export const config = {
  runtime: 'edge',
};

function hashHWID(hwid) {
  return crypto.createHash('sha256').update(hwid).digest('hex');
}

function getHWID() {
  return `game:GetService("RbxAnalyticsService"):GetClientId()`;
}

// Check if request is from Roblox executor
function isRobloxRequest(headers) {
  const userAgent = headers.get('user-agent') || '';
  const accept = headers.get('accept') || '';
  const acceptLanguage = headers.get('accept-language') || '';
  const acceptEncoding = headers.get('accept-encoding') || '';
  const connection = headers.get('connection') || '';
  const upgradeInsecure = headers.get('upgrade-insecure-requests') || '';
  
  // Roblox/Executor patterns
  const robloxPatterns = [
    'ROBLOX',
    'Synapse',
    'WinInet',
    'RobloxStudio',
    'Roblox/WinHttp'
  ];
  
  // Browser patterns (BLOCK THESE)
  const browserPatterns = [
    'Mozilla',
    'Chrome',
    'Safari',
    'Firefox',
    'Edge',
    'Opera',
    'Brave',
    'Chromium'
  ];
  
  // Check for browser headers (these indicate browser access)
  const hasBrowserHeaders = 
    acceptLanguage.length > 0 ||  // Browsers always send this
    upgradeInsecure === '1' ||     // Browser security header
    accept.includes('text/html') || // Browser requesting HTML
    connection.toLowerCase() === 'keep-alive'; // Common browser header
  
  // If has browser headers, it's a browser - BLOCK
  if (hasBrowserHeaders && !robloxPatterns.some(p => userAgent.includes(p))) {
    return false;
  }
  
  // Check if user agent is empty or contains Roblox pattern
  const hasRobloxUA = robloxPatterns.some(pattern => 
    userAgent.includes(pattern)
  );
  
  // Empty user agent is OK (some executors don't send UA)
  const emptyUA = userAgent === '' || userAgent === 'undefined';
  
  return hasRobloxUA || emptyUA;
}

// Generate random junk code
function generateJunk() {
  const junk = [];
  for (let i = 0; i < 5; i++) {
    junk.push(`local _${Math.random().toString(36).substr(2,5)}=${Math.random()}`);
  }
  return junk.join(';');
}

// Obfuscate code
function obfuscate(code) {
  const vars = ['a','b','c','d','e','f','g','h','i','j','k','l','m'];
  const shuffled = vars.sort(() => Math.random() - 0.5);
  
  return code
    .replace(/local /g, `local ${shuffled[0]}${Math.random().toString(36).substr(2,3)}=nil;local `)
    .replace(/function/g, `${shuffled[1]}${Math.random().toString(36).substr(2,2)}=function`)
    .replace(/end/g, `end;${shuffled[2]}${Math.random().toString(36).substr(2,2)}=nil;`);
}

export default async function handler(req) {
  try {
    const url = new URL(req.url);
    
    // CRITICAL: Block all browser access
    if (!isRobloxRequest(req.headers)) {
      // Log blocked attempt
      const userAgent = req.headers.get('user-agent') || 'unknown';
      const ip = req.headers.get('x-forwarded-for') || 
                 req.headers.get('x-real-ip') || 
                 'unknown';
      
      await kv.incr('stats:blocked:browser');
      await kv.lpush('blocked:attempts', JSON.stringify({
        timestamp: Date.now(),
        ip,
        userAgent,
        headers: Object.fromEntries(req.headers)
      }));
      
      // Return 403 Forbidden
      return new Response('403 Forbidden - Browser Access Denied', {
        status: 403,
        headers: { 
          'Content-Type': 'text/plain',
          'X-Robots-Tag': 'noindex, nofollow, noarchive'
        },
      });
    }

    const scriptId = url.searchParams.get('id') || 'main';
    const token = url.searchParams.get('token');
    
    const userAgent = req.headers.get('user-agent') || '';
    
    // Additional check: Block common scrapers
    const blockedAgents = [
      'curl', 'wget', 'python', 'scrapy', 'bot', 'crawler', 
      'spider', 'postman', 'insomnia', 'httpie', 'axios',
      'node-fetch', 'got', 'request', 'superagent'
    ];
    
    if (blockedAgents.some(agent => userAgent.toLowerCase().includes(agent))) {
      await kv.incr('stats:blocked:scraper');
      
      return new Response('403 Forbidden - Scraper Detected', {
        status: 403,
        headers: { 'Content-Type': 'text/plain' },
      });
    }

    const scriptData = await kv.get(`script:${scriptId}`);
    
    if (!scriptData) {
      return new Response('-- Error: Script not found', {
        status: 404,
        headers: { 'Content-Type': 'text/plain' },
      });
    }

    const baseUrl = process.env.API_URL || url.origin;
    const version = scriptData.version || '1.0.0';
    
    // Generate dynamic token
    const dynamicToken = crypto.randomBytes(32).toString('hex');
    await kv.set(`token:${dynamicToken}`, {
      created: Date.now(),
      scriptId,
      userAgent
    }, { ex: 5 });

    const bootstrapLoader = `
${generateJunk()}
-- Protected Loader v${version}
-- Browser Access Blocked
${generateJunk()}
local ${crypto.randomBytes(2).toString('hex')}=game:GetService("HttpService")
local ${crypto.randomBytes(2).toString('hex')}=${getHWID()}
local ${crypto.randomBytes(2).toString('hex')}="${scriptId}"
local ${crypto.randomBytes(2).toString('hex')}="${baseUrl}/api"
local ${crypto.randomBytes(2).toString('hex')}="${dynamicToken}"
${generateJunk()}

-- Validate Roblox environment
if not game or not game.HttpGet or not game.GetService then 
  error("Invalid environment - must run in Roblox executor") 
end
${generateJunk()}

local h=game:GetService("HttpService")
local hwid=${getHWID()}
${generateJunk()}

-- Generate authentication key
local k=h:PostAsync("${baseUrl}/api/generate-key",h:JSONEncode({hwid=hwid,token="${dynamicToken}"}),Enum.HttpContentType.ApplicationJson)
local kd=h:JSONDecode(k)
${generateJunk()}

if not kd.success then
  error("Auth failed: "..(kd.error or "unknown"))
end
${generateJunk()}

-- Load protected script
local s=h:PostAsync("${baseUrl}/api/loader",h:JSONEncode({key=kd.key,hwid=hwid,scriptId="${scriptId}",token="${dynamicToken}"}),Enum.HttpContentType.ApplicationJson)
local sd=h:JSONDecode(s)
${generateJunk()}

if sd.success then
  ${generateJunk()}
  loadstring(sd.script)()
else
  error("Load failed: "..(sd.error or "unknown"))
end`.trim();

    const protected = obfuscate(bootstrapLoader);
    const minified = protected
      .replace(/--[^\n]*/g, '')
      .replace(/\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    await kv.incr(`stats:${scriptId}:requests`);
    await kv.incr('stats:total:requests');

    return new Response(minified, {
      status: 200,
      headers: { 
        'Content-Type': 'text/plain',
        'Cache-Control': 'no-cache, no-store, must-revalidate, private',
        'Pragma': 'no-cache',
        'Expires': '0',
        'X-Content-Type-Options': 'nosniff',
        'X-Script-Version': version,
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    });

  } catch (error) {
    return new Response(`-- Error: ${error.message}`, {
      status: 500,
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}
