import type { VercelRequest, VercelResponse } from '@vercel/node';

const API_URL = 'https://supermax-pilot.epicorsaas.com/server/api/v2/odata/SGM/BaqSvc/QuickShipmentVersion2/Data';
const API_KEY = process.env.VITE_API_KEY || '';
const AUTH = process.env.VITE_AUTH || '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    const authHeader = AUTH ? `Basic ${Buffer.from(AUTH).toString('base64')}` : '';
    
    const response = await fetch(API_URL, {
      method: req.method || 'GET',
      headers: {
        'X-API-Key': API_KEY,
        'Authorization': authHeader,
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    console.error('Proxy error:', error);
    res.status(500).json({ error: 'Failed to fetch from Epicor API' });
  }
}
