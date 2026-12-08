// Serverless function to find solar installers near a point (OpenStreetMap via Overpass)
import { queryOverpass } from './_overpass.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const radiusKm = parseFloat(req.query.radius);

  if ([lat, lng, radiusKm].some(Number.isNaN) || radiusKm <= 0 || radiusKm > 50) {
    return res.status(400).json({ success: false, error: 'lat, lng and radius (0-50 km) are required' });
  }

  const r = radiusKm * 1000;
  const query = `
    [out:json][timeout:25];
    (
      node["shop"="solar"](around:${r},${lat},${lng});
      node["craft"="photovoltaic"](around:${r},${lat},${lng});
      node["office"="energy_supplier"]["energy_supplier"="solar"](around:${r},${lat},${lng});
      way["shop"="solar"](around:${r},${lat},${lng});
      way["craft"="photovoltaic"](around:${r},${lat},${lng});
    );
    out center tags;
  `;

  try {
    const data = await queryOverpass(query);
    return res.status(200).json({ success: true, elements: data.elements || [] });
  } catch (error) {
    console.error('Error fetching installers:', error);
    return res.status(502).json({ success: false, error: error.message });
  }
}
