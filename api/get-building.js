// Serverless function to query Overture Maps building data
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
    // Create bounding box around the point (about 500m radius)
    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    const radius = 0.005; // ~500 meters

    const bbox = {
      minLat: latNum - radius,
      maxLat: latNum + radius,
      minLng: lngNum - radius,
      maxLng: lngNum + radius
    };

    // Query Overture Maps via their public API
    // We'll use the Overpass API as a fallback since direct Overture querying 
    // requires DuckDB or complex S3 queries
    
    // For now, let's use a more robust OSM query that includes more building types
    const query = `
      [out:json][timeout:25];
      (
        way["building"](${bbox.minLat},${bbox.minLng},${bbox.maxLat},${bbox.maxLng});
        way["building:part"](${bbox.minLat},${bbox.minLng},${bbox.maxLat},${bbox.maxLng});
        relation["building"](${bbox.minLat},${bbox.minLng},${bbox.maxLat},${bbox.maxLng});
        way["leisure"="stadium"](${bbox.minLat},${bbox.minLng},${bbox.maxLat},${bbox.maxLng});
        way["amenity"="stadium"](${bbox.minLat},${bbox.minLng},${bbox.maxLat},${bbox.maxLng});
      );
      out geom;
    `;

    const response = await fetch(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`
    );

    if (!response.ok) {
      throw new Error('Failed to fetch from Overpass API');
    }

    const data = await response.json();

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
    coordinates.push(coordinates[0]); // Close the polygon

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
  const metersPerDegree = 111320;
  return area * metersPerDegree * metersPerDegree;
}