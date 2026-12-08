// Serverless function to find the building footprint nearest a point (OpenStreetMap via Overpass)
import { queryOverpass } from './_overpass.js';

export default async function handler(req, res) {
  // Enable CORS for local development
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { lat, lng } = req.query;

  if (!lat || !lng) {
    return res.status(400).json({ error: 'Missing lat or lng parameters' });
  }

  try {
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);

    // Only buildings close to the point matter; widen once if nothing is found
    const buildingsWithin = (meters) => queryOverpass(`
      [out:json][timeout:25];
      (
        way["building"](around:${meters},${latNum},${lngNum});
        way["leisure"="stadium"](around:${meters},${latNum},${lngNum});
      );
      out geom;
    `);

    let data = await buildingsWithin(50);
    if (!data.elements || data.elements.length === 0) {
      data = await buildingsWithin(100);
    }

    if (!data.elements || data.elements.length === 0) {
      return res.status(404).json({ 
        error: 'No buildings found',
        message: 'No buildings found at this location'
      });
    }

    // Find closest building to the point
    let closestBuilding = null;
    let minDistance = Infinity;

    data.elements.forEach(element => {
      if (element.type === 'way' && element.geometry && element.geometry.length > 0) {
        const coords = element.geometry;
        const centerLat = coords.reduce((sum, c) => sum + c.lat, 0) / coords.length;
        const centerLon = coords.reduce((sum, c) => sum + c.lon, 0) / coords.length;
        
        const distance = Math.sqrt(
          Math.pow(centerLat - latNum, 2) + Math.pow(centerLon - lngNum, 2)
        );

        if (distance < minDistance) {
          minDistance = distance;
          closestBuilding = element;
        }
      }
    });

    if (!closestBuilding) {
      return res.status(404).json({ 
        error: 'No buildings found',
        message: 'No suitable building found near this location'
      });
    }

    // Convert to GeoJSON
    const coordinates = closestBuilding.geometry.map(coord => [coord.lon, coord.lat]);
    // OSM closed ways already repeat the first node; only close the ring if needed
    const [firstLon, firstLat] = coordinates[0];
    const [lastLon, lastLat] = coordinates[coordinates.length - 1];
    if (firstLon !== lastLon || firstLat !== lastLat) {
      coordinates.push(coordinates[0]);
    }

    const geojson = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [coordinates]
      },
      properties: {
        ...closestBuilding.tags,
        osm_id: closestBuilding.id
      }
    };

    // Calculate area
    const area = calculatePolygonArea(coordinates);

    return res.status(200).json({
      success: true,
      building: {
        geojson,
        area,
        coordinates,
        properties: closestBuilding.tags || {}
      }
    });

  } catch (error) {
    console.error('Error fetching building:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      message: error.message 
    });
  }
}

// Helper function to calculate polygon area
function calculatePolygonArea(coordinates) {
  let area = 0;
  const numPoints = coordinates.length - 1;

  for (let i = 0; i < numPoints; i++) {
    const [x1, y1] = coordinates[i];
    const [x2, y2] = coordinates[i + 1];
    area += (x1 * y2) - (x2 * y1);
  }

  area = Math.abs(area) / 2;
  // A degree of longitude shrinks with latitude, so scale x by cos(latitude)
  const meanLat = coordinates.slice(0, numPoints).reduce((sum, [, lat]) => sum + lat, 0) / numPoints;
  const metersPerDegree = 111320;
  return area * metersPerDegree * metersPerDegree * Math.cos(meanLat * Math.PI / 180);
}