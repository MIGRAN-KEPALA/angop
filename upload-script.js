import { kv } from '@vercel/kv';

export const config = {
  runtime: 'edge',
};

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const { adminToken, scriptId, content, version } = await req.json();

    if (adminToken !== process.env.ADMIN_TOKEN) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Unauthorized' 
      }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!scriptId || !content) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Missing scriptId or content' 
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const scriptData = {
      content,
      version: version || '1.0.0',
      lastUpdate: Date.now(),
      uploadedAt: Date.now()
    };

    await kv.set(`script:${scriptId}`, scriptData);

    return new Response(JSON.stringify({ 
      success: true,
      scriptId,
      version: scriptData.version,
      message: 'Script uploaded successfully'
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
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
