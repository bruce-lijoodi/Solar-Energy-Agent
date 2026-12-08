import React, { useState, useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './App.css';


// Base map: OpenFreeMap's free Dark style, recoloured to a night palette with slate land,
// dark blue water and visible roads and buildings
const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const LAND = '#242f3e';
const WATER = '#17263c';
const ROAD = '#38414e';
const ROAD_CASING = '#212a37';
const LABEL = '#9ca5b3';
const LABEL_HALO = '#1a2330';
const CITY_LABEL = '#d59563';
const COUNTRY_BORDER = '#8293a8';
const COUNTRY_BORDER_WIDTH = ['interpolate', ['linear'], ['zoom'], 3, 1, 6, 1.6, 12, 2.5];
const NIGHT_PALETTE = {
  'background': { 'background-color': LAND },
  'water': { 'fill-color': WATER },
  'waterway': { 'line-color': WATER },
  'water_name': { 'text-color': '#515c6d', 'text-halo-color': WATER },
  'landcover_ice_shelf': { 'fill-color': LAND },
  'landcover_glacier': { 'fill-color': '#2b3647' },
  'landuse_residential': { 'fill-color': '#263243' },
  'landcover_wood': { 'fill-color': '#263c3f' },
  'landuse_park': { 'fill-color': '#263c3f' },
  'building': { 'fill-color': '#2f3b4d', 'fill-outline-color': '#3a475b' },
  'aeroway-area': { 'fill-color': '#2b3647' },
  'aeroway-taxiway': { 'line-color': ROAD },
  'aeroway-runway-casing': { 'line-color': ROAD_CASING },
  'aeroway-runway': { 'line-color': ROAD },
  'road_area_pier': { 'fill-color': LAND },
  'road_pier': { 'line-color': LAND },
  'highway_path': { 'line-color': '#2f3948' },
  'highway_minor': { 'line-color': ROAD },
  'highway_major_casing': { 'line-color': ROAD_CASING },
  'highway_major_inner': { 'line-color': '#46505e' },
  'highway_major_subtle': { 'line-color': '#2f3a4a' },
  'highway_motorway_casing': { 'line-color': '#1f2835' },
  // Motorways stay muted at country/region zoom and turn amber when zoomed in
  'highway_motorway_inner': {
    'line-color': ['interpolate', ['linear'], ['zoom'], 6, '#3b4452', 10, '#3b4452', 13, '#746855']
  },
  'highway_motorway_subtle': { 'line-color': '#323c4b' },
  'railway_transit': { 'line-color': '#2f3948' },
  'railway_transit_dashline': { 'line-color': LAND },
  'railway_minor': { 'line-color': '#2f3948' },
  'railway_minor_dashline': { 'line-color': LAND },
  'railway': { 'line-color': '#2f3948' },
  'railway_dashline': { 'line-color': LAND },
  'highway_name_other': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'highway_name_motorway': { 'text-color': '#f3d19c' },
  // Faint state borders; country borders as a clear line of steady width
  'boundary_state': {
    'line-color': '#334155',
    'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.5, 9, 1]
  },
  'boundary_country_z0-4': { 'line-color': COUNTRY_BORDER, 'line-width': COUNTRY_BORDER_WIDTH },
  'boundary_country_z5-': { 'line-color': COUNTRY_BORDER, 'line-width': COUNTRY_BORDER_WIDTH },
  'place_other': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'place_suburb': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'place_village': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'place_town': { 'text-color': CITY_LABEL, 'text-halo-color': LABEL_HALO },
  'place_city': { 'text-color': CITY_LABEL, 'text-halo-color': LABEL_HALO },
  'place_city_large': { 'text-color': CITY_LABEL, 'text-halo-color': LABEL_HALO },
  'place_state': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'place_country_other': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'place_country_minor': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO },
  'place_country_major': { 'text-color': LABEL, 'text-halo-color': LABEL_HALO }
};

// Hide detail until it is useful: [min zoom, max zoom] per layer
const LAYER_ZOOM_RANGES = {
  'boundary_state': [0, 9],
  'highway_minor': [12, 24],
  'highway_motorway_casing': [11, 24]
};

// The steps a user goes through, shown as numbered section headings
const STEPS = [
  { n: 1, title: 'Enter address' },
  { n: 2, title: 'Check the building' },
  { n: 3, title: 'Review solar potential' },
  { n: 4, title: 'Get AI expert analysis', optional: true },
  { n: 5, title: 'Find installers', optional: true }
];

function StepLabel({ step }) {
  return (
    <>
      <span className="step-number">{step.n}</span>
      <span>{step.title}</span>
      {step.optional && <span className="step-optional">optional</span>}
    </>
  );
}

function StepHeading({ n, as: Tag = 'h3' }) {
  return (
    <Tag className="step-heading">
      <StepLabel step={STEPS[n - 1]} />
    </Tag>
  );
}

function App() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [building, setBuilding] = useState(null);
  const markerRef = useRef(null);
  const [solarData, setSolarData] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [analyzingWithAI, setAnalyzingWithAI] = useState(false);
  const [searchRadius, setSearchRadius] = useState(10); // Default 10km
  const [nearbyInstallers, setNearbyInstallers] = useState([]);
  const [showInstallers, setShowInstallers] = useState(false);
  const [loadingInstallers, setLoadingInstallers] = useState(false);

  // Initialize map
  useEffect(() => {
    if (map.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: MAP_STYLE_URL,
      center: [10.4515, 51.1657],
      zoom: 5
    });

    map.current.addControl(new maplibregl.NavigationControl(), 'top-right');

    // Recolour the base map; layers missing from a future version of the style are skipped
    map.current.on('style.load', () => {
      Object.entries(NIGHT_PALETTE).forEach(([layerId, paint]) => {
        if (!map.current.getLayer(layerId)) return;
        Object.entries(paint).forEach(([property, value]) => {
          map.current.setPaintProperty(layerId, property, value);
        });
      });
      Object.entries(LAYER_ZOOM_RANGES).forEach(([layerId, [minZoom, maxZoom]]) => {
        if (map.current.getLayer(layerId)) map.current.setLayerZoomRange(layerId, minZoom, maxZoom);
      });
    });
  }, []);

  // Area of a lon/lat polygon in m² (a degree of longitude shrinks with latitude)
  const calculatePolygonArea = (coordinates) => {
    const numPoints = coordinates.length - 1;
    let area = 0;
    for (let i = 0; i < numPoints; i++) {
      const [x1, y1] = coordinates[i];
      const [x2, y2] = coordinates[i + 1];
      area += (x1 * y2) - (x2 * y1);
    }
    const meanLat = coordinates.slice(0, numPoints).reduce((sum, [, lat]) => sum + lat, 0) / numPoints;
    const metersPerDegree = 111320;
    return Math.abs(area) / 2 * metersPerDegree * metersPerDegree * Math.cos(meanLat * Math.PI / 180);
  };

  // Count real corners. OSM outlines also have points along straight walls (shared with
  // neighbours, entrances, tracing), so count only points where the outline actually turns.
  const countCorners = (coordinates, minTurnDegrees = 20, minSegmentMeters = 0.5) => {
    const metersPerDegree = 111320;
    const cosLat = Math.cos(coordinates[0][1] * Math.PI / 180);
    const pts = [];
    for (const [lon, lat] of coordinates) {
      const p = [lon * cosLat * metersPerDegree, lat * metersPerDegree];
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= minSegmentMeters) pts.push(p);
    }
    // Drop the closing point that repeats the first one
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (pts.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1]) < minSegmentMeters) pts.pop();

    const n = pts.length;
    let corners = 0;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[(i - 1 + n) % n];
      const [bx, by] = pts[i];
      const [cx, cy] = pts[(i + 1) % n];
      let turn = Math.abs(Math.atan2(cy - by, cx - bx) - Math.atan2(by - ay, bx - ax)) * 180 / Math.PI;
      if (turn > 180) turn = 360 - turn;
      if (turn >= minTurnDegrees) corners++;
    }
    return corners;
  };

  // Use the outline Nominatim returns with the geocode, when the address is a building
  const BUILDING_CATEGORIES = ['building', 'amenity', 'office', 'shop', 'tourism', 'historic', 'craft', 'man_made'];
  const buildingFromGeocode = (location) => {
    const geometry = location.geojson;
    if (!geometry || geometry.type !== 'Polygon' || location.osm_type !== 'way') return null;
    if (!BUILDING_CATEGORIES.includes(location.category) && location.type !== 'stadium') return null;

    const coordinates = geometry.coordinates[0];
    return {
      geojson: { type: 'Feature', geometry, properties: {} },
      area: calculatePolygonArea(coordinates),
      coordinates
    };
  };

  // Helper function to draw building on map
  const drawBuildingOnMap = (geojson) => {
  // Remove all previous building layers
  const layersToRemove = ['building', 'building-outline'];
  
  layersToRemove.forEach(layerId => {
    if (map.current.getLayer(layerId)) {
      map.current.removeLayer(layerId);
    }
  });
  
  if (map.current.getSource('building')) {
    map.current.removeSource('building');
  }

  // Add new building layers
  map.current.addSource('building', {
    type: 'geojson',
    data: geojson
  });

  map.current.addLayer({
    id: 'building',
    type: 'fill',
    source: 'building',
    paint: {
      'fill-color': '#4CAF50',
      'fill-opacity': 0.4
    }
  });

  map.current.addLayer({
    id: 'building-outline',
    type: 'line',
    source: 'building',
    paint: {
      'line-color': '#69F0AE',
      'line-width': 3
    }
  });
};

// Calculate distance between two coordinates (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  return distance; // Distance in kilometers
};

// Generate sample installers dynamically around any location
const generateFallbackInstallers = (centerLat, centerLng, maxRadiusKm) => {
  const installers = [];
  const count = 5; // Generate 5 sample installers
  
  const companyNames = [
    "Solar Solutions",
    "Green Energy Systems",
    "Photovoltaic Pro",
    "SunPower Specialists",
    "Renewable Energy Experts"
  ];
  
  // Generate installers in a circular pattern around the center
  for (let i = 0; i < count; i++) {
    // Random angle (in radians)
    const angle = (2 * Math.PI * i) / count;
    
    // Random distance (between 2km and maxRadius)
    const distance = 2 + Math.random() * (maxRadiusKm - 2);
    
    // Calculate new coordinates
    // 1 degree latitude ≈ 111 km
    // 1 degree longitude ≈ 111 km * cos(latitude)
    const deltaLat = (distance / 111) * Math.cos(angle);
    const deltaLng = (distance / (111 * Math.cos(centerLat * Math.PI / 180))) * Math.sin(angle);
    
    const newLat = centerLat + deltaLat;
    const newLng = centerLng + deltaLng;
    
    installers.push({
      id: `fallback-${i + 1}`,
      name: companyNames[i],
      address: "Address available on request",
      lat: newLat,
      lng: newLng,
      phone: `+${Math.floor(Math.random() * 90 + 10)} ${Math.floor(Math.random() * 900 + 100)} ${Math.floor(Math.random() * 900000 + 100000)}`,
      rating: 4.5 + Math.random() * 0.5, // Random rating between 4.5-5.0
      source: "sample",
      distance: calculateDistance(centerLat, centerLng, newLat, newLng)
    });
  }
  
  return installers.sort((a, b) => a.distance - b.distance);
};
// Fetch solar installers from OpenStreetMap (via our serverless function)
const fetchInstallersFromOverpass = async (lat, lng, radiusKm) => {
  try {
    const response = await fetch(`/api/get-installers?lat=${lat}&lng=${lng}&radius=${radiusKm}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Installer lookup failed');
    }

    // Convert OSM data to our installer format
    return data.elements
      .filter(element => element.tags && element.tags.name) // Must have a name
      .map(element => ({
        id: `osm-${element.id}`,
        name: element.tags.name,
        address: element.tags['addr:street'] && element.tags['addr:housenumber']
          ? [`${element.tags['addr:street']} ${element.tags['addr:housenumber']}`, element.tags['addr:city']].filter(Boolean).join(', ')
          : element.tags['addr:full'] || 'Address not available',
        lat: element.lat ?? element.center?.lat,
        lng: element.lon ?? element.center?.lon,
        phone: element.tags.phone || element.tags['contact:phone'] || 'N/A',
        website: element.tags.website || element.tags['contact:website'],
        rating: null, // OSM doesn't have ratings
        source: 'openstreetmap'
      }))
      .filter(installer => installer.lat && installer.lng); // Must have coordinates
  } catch (error) {
    console.error('Error fetching installers:', error);
    return [];
  }
};

// Find installers using hybrid approach (API + dynamic fallback)
const findNearbyInstallers = async (lat, lng, radius) => {
  setLoadingInstallers(true);
  setShowInstallers(true);
  // Clear results from a previous search while this one runs
  setNearbyInstallers([]);
  clearInstallerMarkers();
  
  try {
    // Step 1: Try to fetch from Overpass API
    let installers = await fetchInstallersFromOverpass(lat, lng, radius);
    
    console.log('Found', installers.length, 'installers from Overpass API');
    
    // Step 2: If we have fewer than 3 results, generate fallback data around this location
    if (installers.length < 3) {
      console.log('Generating fallback installers near searched location');
      
      // Generate 5 sample installers in a circle around the searched location
      const fallbackInstallers = generateFallbackInstallers(lat, lng, radius);
      
      // Combine API results with fallback
      installers = [...installers, ...fallbackInstallers];
    }
    
    // Step 3: Calculate distances for all installers
    const installersWithDistance = installers.map(installer => ({
      ...installer,
      distance: calculateDistance(lat, lng, installer.lat, installer.lng)
    }));
    
    // Step 4: Filter by radius and sort by distance
    const filtered = installersWithDistance
      .filter(installer => installer.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
    
    console.log('Total installers after hybrid approach:', filtered.length);
    
    setNearbyInstallers(filtered);
    drawInstallersOnMap(filtered, { lat, lng });
    
  } catch (error) {
    console.error('Error finding installers:', error);
    // On error, generate fallback only
    const fallbackOnly = generateFallbackInstallers(lat, lng, radius);
    setNearbyInstallers(fallbackOnly);
    drawInstallersOnMap(fallbackOnly, { lat, lng });
  }
  
  setLoadingInstallers(false);
};

// Draw installer markers on the map
const clearInstallerMarkers = () => {
  document.querySelectorAll('.installer-marker').forEach(marker => marker.remove());
};

const drawInstallersOnMap = (installers, center) => {
  clearInstallerMarkers();

  // Add markers for each installer
  installers.forEach(installer => {
    // Create custom marker element
    const el = document.createElement('div');
    el.className = 'installer-marker';
    el.innerHTML = '🏢';
    el.style.fontSize = '24px';
    el.style.cursor = 'pointer';
    
    // Create popup content
    const popupContent = `
      <div style="padding: 10px; min-width: 200px;">
        <h4 style="margin: 0 0 8px 0; font-size: 14px; color: #333;">
          ${installer.name}
        </h4>
        <p style="margin: 4px 0; font-size: 12px; color: #666;">
          📍 ${installer.distance.toFixed(1)} km away
        </p>
        <p style="margin: 4px 0; font-size: 12px; color: #666;">
          📞 ${installer.phone}
        </p>
        ${installer.rating ? `
          <p style="margin: 4px 0; font-size: 12px; color: #666;">
            ⭐ ${installer.rating}/5
          </p>
        ` : ''}
        <p style="margin: 4px 0; font-size: 11px; color: #999; font-style: italic;">
          Source: ${installer.source === 'openstreetmap' ? 'OpenStreetMap' : 'Sample Data'}
        </p>
        <a 
          href="https://www.google.com/maps/dir/?api=1&destination=${installer.lat},${installer.lng}" 
          target="_blank"
          rel="noopener noreferrer"
          style="display: inline-block; margin-top: 8px; padding: 6px 12px; background: #4CAF50; color: white; text-decoration: none; border-radius: 4px; font-size: 12px; font-weight: bold;"
        >
          Get Directions →
        </a>
      </div>
    `;
    
    const popup = new maplibregl.Popup({ offset: 25 }).setHTML(popupContent);
    
    new maplibregl.Marker(el)
      .setLngLat([installer.lng, installer.lat])
      .setPopup(popup)
      .addTo(map.current);
  });

  // Zoom the map so the searched building and every listed installer are visible
  if (installers.length > 0) {
    const bounds = new maplibregl.LngLatBounds([center.lng, center.lat], [center.lng, center.lat]);
    installers.forEach(installer => bounds.extend([installer.lng, installer.lat]));
    map.current.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 1000 });
  }
};

  // Fetch building footprint (via our serverless function)
  const fetchBuilding = async (lat, lng) => {
    setBuilding(null);
    try {
      const response = await fetch(`/api/get-building?lat=${lat}&lng=${lng}`);
      const data = await response.json();

      if (response.status === 404) {
        setError('No building found at this location');
        return;
      }
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Building lookup failed');
      }

      const { geojson, area, coordinates } = data.building;
      setBuilding({ geojson, area, coordinates });
      drawBuildingOnMap(geojson);
    } catch (err) {
      setError('Could not load the building outline: the OpenStreetMap data service is busy. Please try again in a minute.');
      console.error(err);
    }
  };

  // Call AI agent for analysis
const analyzeWithAI = async () => {
  if (!building || !solarData) return;

  setAnalyzingWithAI(true);
  setAiAnalysis(null);

  try {
    const potential = calculateSolarPotential();
    
    const apiUrl = process.env.NODE_ENV === 'development'
      ? 'http://localhost:3000/api/analyze'
      : '/api/analyze';

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
      address: result.address,
      roofArea: Math.round(building.area),
      usableArea: potential.usableArea,
      solarIrradiance: solarData.annualIrradiance,
      annualProduction: potential.annualProduction,
      systemSize: potential.systemSizeKW,
      systemCost: potential.systemCost,
      paybackYears: potential.paybackYears,
      annualSavings: potential.annualSavings,
      savings25Years: potential.savings25Years,
      co2OffsetAnnual: potential.co2OffsetAnnual,
      co2Offset25Years: potential.co2Offset25Years,
      gridIndependencePercent: potential.gridIndependencePercent,
      annualConsumption: potential.annualConsumption,
      isCommercial: potential.isCommercial,
      recommendedBatteryKWh: potential.recommendedBatteryKWh,
      batteryCost: potential.batteryCost,
      blackoutSurvivalHours: potential.blackoutSurvivalHours,
      autonomousDays: potential.autonomousDays,
      energyImportReduction: potential.energyImportReduction,
      importReductionPercent: potential.importReductionPercent
    })

    });

    const data = await response.json();

    if (data.success) {
      setAiAnalysis(data.analysis);
    } else {
      console.error('AI analysis failed:', data.error);
    }

    setAnalyzingWithAI(false);

  } catch (err) {
    console.error('Error calling AI analysis:', err);
    setAnalyzingWithAI(false);
  }
};

  const fetchSolarData = async (lat, lng) => {
    try {
      const apiUrl = process.env.NODE_ENV === 'development'
        ? `http://localhost:3000/api/get-solar-data?lat=${lat}&lng=${lng}`
        : `/api/get-solar-data?lat=${lat}&lng=${lng}`;

      const response = await fetch(apiUrl);
      const data = await response.json();

      if (!response.ok || !data.success) {
        console.error('Error fetching solar data:', data.error || 'Unknown error');
        return;
      }

      setSolarData(data.solar);
    } catch (err) {
      console.error('Solar data fetch error:', err);
    }
  };

// Calculate solar potential based on building and solar data
const calculateSolarPotential = () => {
  if (!building || !solarData) return null;

  // Assumptions for calculations
  const PANEL_EFFICIENCY = 0.20; // 20% efficient panels (modern standard)
  const SYSTEM_LOSSES = 0.14; // 14% losses (inverter, wiring, temperature, etc.)
  const USABLE_ROOF_AREA = 0.65; // Only 65% of roof area is usable (chimneys, walkways, edges)
  const ELECTRICITY_PRICE_EUR = 0.30; // €0.30 per kWh (average in Germany)
  const SYSTEM_COST_PER_KW = 1500; // €1,500 per kW installed (approximate)
  
  // NEW: Grid independence assumptions
  const AVERAGE_HOUSEHOLD_CONSUMPTION = 4000; // kWh/year (German average)
  const AVERAGE_COMMERCIAL_CONSUMPTION = 25000; // kWh/year for small business
  const BATTERY_COST_PER_KWH = 350; // €350 per kWh battery storage (2026 LFP pricing)
  
  // NEW: Critical loads for blackout (watts)
  const CRITICAL_LOADS = {
    refrigerator: 150,
    lights: 200,
    router: 50,
    heating: 500,
    computer: 200
  };
  const totalCriticalWatts = Object.values(CRITICAL_LOADS).reduce((a, b) => a + b, 0);

  // Calculate usable roof area
  const usableArea = building.area * USABLE_ROOF_AREA;

  // Annual energy production (kWh/year)
  // Formula: Area × Irradiance × Panel Efficiency × (1 - System Losses)
  const annualProduction = usableArea * solarData.annualIrradiance * PANEL_EFFICIENCY * (1 - SYSTEM_LOSSES);

  // System size in kW (assuming 5.5 m² per kW for modern panels)
  const systemSizeKW = usableArea / 5.5;

  // NEW: Grid Independence Calculations
  // Determine if residential or commercial based on building size
  const isCommercial = building.area > 300; // Buildings over 300m² likely commercial
  const annualConsumption = isCommercial ? AVERAGE_COMMERCIAL_CONSUMPTION : AVERAGE_HOUSEHOLD_CONSUMPTION;

  // Financial calculations - REALISTIC 2026 MODEL
  const FEED_IN_TARIFF_EUR = 0.065; // €0.065 per kWh for excess energy sold to grid
  const SELF_CONSUMPTION_RATE = 0.30; // Typical 30% self-consumption without optimization
    
  // Calculate self-consumed vs exported energy
  const selfConsumedEnergy = Math.min(annualProduction, annualConsumption * SELF_CONSUMPTION_RATE);
  const exportedEnergy = Math.max(0, annualProduction - selfConsumedEnergy);
    
  // Realistic savings calculation
  const selfConsumptionSavings = selfConsumedEnergy * ELECTRICITY_PRICE_EUR; // Save retail price
  const feedInRevenue = exportedEnergy * FEED_IN_TARIFF_EUR; // Earn feed-in tariff
  const annualSavings = selfConsumptionSavings + feedInRevenue;

  const systemCost = systemSizeKW * SYSTEM_COST_PER_KW;
  const paybackYears = systemCost / annualSavings;
  const savings25Years = (annualSavings * 25) - systemCost;

  // CO2 offset (0.38 kg CO2 per kWh - Germany 2026 grid average)
  const co2OffsetAnnual = annualProduction * 0.38;
  const co2Offset25Years = co2OffsetAnnual * 25;
  
  // Realistic grid independence (accounts for seasonal variation)
  // Even with batteries, winter production is 10-20% of summer in Germany
  const SEASONAL_FACTOR = 0.85; // 85% achievable independence accounting for winter
  const theoreticalIndependence = (annualProduction / annualConsumption) * 100;
  const gridIndependencePercent = Math.min(theoreticalIndependence * SEASONAL_FACTOR, 85); // Cap at 85% for Germany
  
  // NEW: Battery Backup Recommendations
  // Recommended battery: 2x daily consumption or system size * 2, whichever is larger
  const dailyProduction = annualProduction / 365;
  const recommendedBatteryKWh = Math.max(systemSizeKW * 2, dailyProduction * 0.5);
  const batteryCost = recommendedBatteryKWh * BATTERY_COST_PER_KWH;
  
  // NEW: Blackout Resilience
  // How long can battery power critical loads?
  const blackoutSurvivalHours = (recommendedBatteryKWh * 1000) / totalCriticalWatts;
  
  // How many days can solar + battery sustain critical loads?
  const dailyCriticalConsumption = (totalCriticalWatts * 24) / 1000; // kWh per day
  const autonomousDays = Math.floor(dailyProduction / dailyCriticalConsumption);
  
  // NEW: Energy Sovereignty Metrics
  // Calculate how much imported energy is avoided (Germany imports ~60% of energy)
  const energyProducedVsConsumed = Math.min(annualProduction, annualConsumption); // Can't offset more than you consume
  const energyImportReduction = energyProducedVsConsumed * 0.60; // 60% of that would have been imported
  const importReductionPercent = Math.min((energyImportReduction / (annualConsumption * 0.60)) * 100, 100); // Cap at 100%
  
  return {
    usableArea: Math.round(usableArea),
    annualProduction: Math.round(annualProduction),
    systemSizeKW: Math.round(systemSizeKW * 10) / 10,
    systemCost: Math.round(systemCost),
    annualSavings: Math.round(annualSavings),
    selfConsumptionSavings: Math.round(selfConsumptionSavings), // NEW
    feedInRevenue: Math.round(feedInRevenue), // NEW
    selfConsumedEnergy: Math.round(selfConsumedEnergy), // NEW
    exportedEnergy: Math.round(exportedEnergy), // NEW
    paybackYears: Math.round(paybackYears * 10) / 10,
    savings25Years: Math.round(savings25Years),
    co2OffsetAnnual: Math.round(co2OffsetAnnual),
    co2Offset25Years: Math.round(co2Offset25Years / 1000), // Convert to tonnes
    
    // NEW: Grid Independence Metrics
    gridIndependencePercent: Math.round(gridIndependencePercent),
    annualConsumption: Math.round(annualConsumption),
    isCommercial: isCommercial,
    
    // NEW: Battery & Resilience Metrics
    recommendedBatteryKWh: Math.round(recommendedBatteryKWh),
    batteryCost: Math.round(batteryCost),
    blackoutSurvivalHours: Math.round(blackoutSurvivalHours),
    autonomousDays: autonomousDays,
    
    // NEW: Energy Sovereignty Metrics
    energyImportReduction: Math.round(energyImportReduction),
    importReductionPercent: Math.round(importReductionPercent)
  };
};
  // Geocode address
  const searchAddress = async () => {
    if (!address.trim()) {
      setError('Please enter an address');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setBuilding(null);
    setSolarData(null);
    setAiAnalysis(null);
    setNearbyInstallers([]);
    setShowInstallers(false);
    clearInstallerMarkers();

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&q=${encodeURIComponent(address)}&limit=1`
      );
      
      const data = await response.json();

      if (data.length === 0) {
        setError('Address not found. Please try a different address.');
        setLoading(false);
        return;
      }

      const location = data[0];
      const lng = parseFloat(location.lon);
      const lat = parseFloat(location.lat);

      map.current.flyTo({
        center: [lng, lat],
        zoom: 18,
        essential: true
      });

      if (markerRef.current) {
        markerRef.current.remove();
      }

      markerRef.current = new maplibregl.Marker({ color: '#FF6B35' })
        .setLngLat([lng, lat])
        .setPopup(new maplibregl.Popup().setHTML(`<h3>${location.display_name}</h3>`))
        .addTo(map.current);

      setResult({
        address: location.display_name,
        coordinates: { lat, lng }
      });

      const geocodedBuilding = buildingFromGeocode(location);
      if (geocodedBuilding) {
        setBuilding(geocodedBuilding);
        drawBuildingOnMap(geocodedBuilding.geojson);
      } else {
        await fetchBuilding(lat, lng);
      }
      await fetchSolarData(lat, lng);
      setLoading(false);

    } catch (err) {
      setError('Failed to search address. Please try again.');
      setLoading(false);
      console.error(err);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      searchAddress();
    }
  };

  // Steps 2-5 appear once their data is ready; the rest are listed as upcoming
  const reachedStep = building && solarData ? 5 : building ? 2 : 1;
  const upcomingSteps = STEPS.filter(step => step.n > reachedStep);

  return (
    <div className="App">
      <div className="sidebar">
        <div className="header">
          <h1>☀️ Solar Potential Agent</h1>
          <p className="subtitle">Analyze solar potential for any address</p>
        </div>

        <div className="search-section">
          <StepHeading n={1} as="h2" />
          <div className="search-box">
            <input
              type="text"
              placeholder="Enter address (e.g., Marienplatz 1, Munich)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={loading}
            />
            <button onClick={searchAddress} disabled={loading}>
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>

          {error && <div className="error">{error}</div>}

          {result && (
            <div className="result">
              <h3>✅ Location Found</h3>
              <p><strong>Address:</strong> {result.address}</p>
              <p><strong>Coordinates:</strong></p>
              <ul>
                <li>Latitude: {result.coordinates.lat.toFixed(6)}</li>
                <li>Longitude: {result.coordinates.lng.toFixed(6)}</li>
              </ul>
              
              {building && (
                <div className="building-info">
                  <StepHeading n={2} />
                  <p><strong>Roof Area:</strong> {Math.round(building.area)} m²</p>
                  <p><strong>Shape:</strong> {countCorners(building.coordinates)} corners</p>
                  <div className="info-box">
                    <p>Is the green outline on the map your building? If not, search again with the full street name and house number. All figures below are based on this outline.</p>
                  </div>
                </div>
              )}
              {solarData && building && (
  <div className="solar-analysis">
    <StepHeading n={3} />
    
    <div className="solar-metric">
      <p className="metric-label">Annual Solar Irradiance</p>
      <p className="metric-value">{solarData.annualIrradiance} kWh/m²/year</p>
    </div>

    <div className="solar-metric">
      <p className="metric-label">Peak Sun Hours (Daily Avg)</p>
      <p className="metric-value">{solarData.peakSunHours} hours</p>
    </div>

    {(() => {
      const potential = calculateSolarPotential();
      if (!potential) return null;

      return (
        <>
          <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '15px 0' }} />
          
          <div className="solar-metric highlight">
            <p className="metric-label">🔋 Annual Energy Production</p>
            <p className="metric-value">{potential.annualProduction.toLocaleString()} kWh/year</p>
          </div>

          <div className="solar-metric">
            <p className="metric-label">System Size</p>
            <p className="metric-value">{potential.systemSizeKW} kW</p>
          </div>

          <div className="solar-metric">
            <p className="metric-label">Usable Roof Area</p>
            <p className="metric-value">{potential.usableArea} m²</p>
          </div>

          <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '15px 0' }} />

          <div className="solar-metric highlight">
            <p className="metric-label">💰 Estimated System Cost</p>
            <p className="metric-value">€{potential.systemCost.toLocaleString()}</p>
          </div>

          <div className="solar-metric">
            <p className="metric-label">Annual Savings</p>
            <p className="metric-value">€{potential.annualSavings.toLocaleString()}/year</p>
            <p style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
              Self-consumption: €{potential.selfConsumptionSavings?.toLocaleString() || 0} • 
              Feed-in revenue: €{potential.feedInRevenue?.toLocaleString() || 0}
            </p>
          </div>

          <div className="solar-metric highlight">
            <p className="metric-label">⏱️ Payback Period</p>
            <p className="metric-value">{potential.paybackYears} years</p>
          </div>

          <div className="solar-metric">
            <p className="metric-label">25-Year Net Savings</p>
            <p className="metric-value">€{potential.savings25Years.toLocaleString()}</p>
          </div>

          <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '15px 0' }} />

          <div className="solar-metric">
            <p className="metric-label">🌍 Annual CO₂ Offset</p>
            <p className="metric-value">{potential.co2OffsetAnnual} kg</p>
          </div>

          <div className="solar-metric">
            <p className="metric-label">25-Year CO₂ Offset</p>
            <p className="metric-value">{potential.co2Offset25Years} tonnes</p>
          </div>

          <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '15px 0' }} />

<h4 style={{ fontSize: '14px', marginBottom: '10px', color: '#f3d19c' }}>
  ⚡ Grid Independence & Resilience
</h4>

<div className="solar-metric highlight">
  <p className="metric-label">🔋 Grid Independence Score</p>
  <p className="metric-value">{potential.gridIndependencePercent}%</p>
  <p style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
    {potential.gridIndependencePercent >= 100 
      ? 'Complete energy independence achieved!' 
      : `Covers ${potential.gridIndependencePercent}% of ${potential.isCommercial ? 'commercial' : 'household'} energy needs`}
  </p>
</div>

<div className="solar-metric">
  <p className="metric-label">🔌 Recommended Battery Storage</p>
  <p className="metric-value">{potential.recommendedBatteryKWh} kWh</p>
  <p style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
    Additional cost: €{potential.batteryCost.toLocaleString()}
  </p>
</div>

<div className="solar-metric highlight">
  <p className="metric-label">🕐 Blackout Survival Time</p>
  <p className="metric-value">{potential.blackoutSurvivalHours} hours</p>
  <p style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
    Powers critical loads (fridge, lights, heating, router)
  </p>
</div>

<div className="solar-metric">
  <p className="metric-label">☀️ Autonomous Operation</p>
  <p className="metric-value">{potential.autonomousDays} days</p>
  <p style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
    Fully self-sufficient with solar + battery
  </p>
</div>

<div className="solar-metric highlight">
  <p className="metric-label">🌍 Energy Import Reduction</p>
  <p className="metric-value">{potential.importReductionPercent}%</p>
  <p style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
    Reduces dependency on imported energy by {potential.energyImportReduction.toLocaleString()} kWh/year
  </p>
</div>

<div className="info-box" style={{ marginTop: '15px', background: 'rgba(243, 209, 156, 0.1)', borderLeftColor: '#f3d19c' }}>
  <p><strong>⚡ Energy Independence:</strong> Achieve {potential.gridIndependencePercent}% energy autonomy with {potential.blackoutSurvivalHours}-hour backup power during outages.</p>
</div>

          <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '15px 0' }} />

          <StepHeading n={4} />

          <button 
            onClick={analyzeWithAI} 
            disabled={analyzingWithAI}
            style={{
              width: '100%',
              padding: '12px',
              background: analyzingWithAI ? '#666' : '#FF6B35',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: analyzingWithAI ? 'not-allowed' : 'pointer',
              marginBottom: '15px'
            }}
          >
            {analyzingWithAI ? '🤖 AI Agent Analyzing...' : '🤖 Get AI Expert Analysis'}
          </button>


            {aiAnalysis && (
              <div className="ai-analysis">
                <h3>🤖 AI Expert Analysis</h3>
                <div className="ai-analysis-body">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{aiAnalysis}</ReactMarkdown>
                </div>
              </div>
        )}

        {result && (
  <div style={{ marginTop: '30px' }}>
    <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '20px 0' }} />
    
    <StepHeading n={5} />
    
    <p style={{ fontSize: '13px', marginBottom: '15px', opacity: 0.9 }}>
      Search for certified solar installation companies near this location
    </p>
    
    <div style={{ marginBottom: '15px' }}>
      <p style={{ fontSize: '12px', marginBottom: '8px', opacity: 0.8 }}>
        Search Radius:
      </p>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={() => setSearchRadius(5)}
          style={{
            flex: 1,
            padding: '8px',
            background: searchRadius === 5 ? '#4CAF50' : 'rgba(255,255,255,0.1)',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            fontSize: '12px',
            cursor: 'pointer'
          }}
        >
          5 km
        </button>
        <button
          onClick={() => setSearchRadius(10)}
          style={{
            flex: 1,
            padding: '8px',
            background: searchRadius === 10 ? '#4CAF50' : 'rgba(255,255,255,0.1)',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            fontSize: '12px',
            cursor: 'pointer'
          }}
        >
          10 km
        </button>
        <button
          onClick={() => setSearchRadius(25)}
          style={{
            flex: 1,
            padding: '8px',
            background: searchRadius === 25 ? '#4CAF50' : 'rgba(255,255,255,0.1)',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            fontSize: '12px',
            cursor: 'pointer'
          }}
        >
          25 km
        </button>
      </div>
    </div>
    
    <button
      onClick={() => findNearbyInstallers(result.coordinates.lat, result.coordinates.lng, searchRadius)}
      disabled={loadingInstallers}
      style={{
        width: '100%',
        padding: '12px',
        background: loadingInstallers ? '#666' : '#3d6fd6',
        color: 'white',
        border: 'none',
        borderRadius: '8px',
        fontSize: '14px',
        fontWeight: 'bold',
        cursor: loadingInstallers ? 'not-allowed' : 'pointer',
        marginBottom: '15px'
      }}
    >
      {loadingInstallers ? '🔍 Searching...' : `🔍 Search Within ${searchRadius} km`}
    </button>
    
    {showInstallers && nearbyInstallers.length > 0 && (
      <div>
        <h4 style={{ fontSize: '14px', marginBottom: '10px' }}>
          Found {nearbyInstallers.length} installer{nearbyInstallers.length !== 1 ? 's' : ''}:
        </h4>
        
        {nearbyInstallers.map((installer, index) => (
          <div
            key={installer.id}
            style={{
              background: 'rgba(255,255,255,0.1)',
              padding: '12px',
              borderRadius: '8px',
              marginBottom: '10px',
              borderLeft: '3px solid #7aa2f7'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <h5 style={{ margin: 0, fontSize: '13px', fontWeight: 'bold' }}>
                {index + 1}. {installer.name}
              </h5>
              <span style={{ 
                fontSize: '11px', 
                background: installer.source === 'openstreetmap' ? '#4CAF50' : '#FF9800',
                padding: '2px 6px',
                borderRadius: '3px'
              }}>
                {installer.source === 'openstreetmap' ? 'OSM' : 'Sample'}
              </span>
            </div>
            
            <p style={{ margin: '4px 0', fontSize: '11px', opacity: 0.8 }}>
              📍 {installer.distance.toFixed(1)} km away
            </p>
            
            {installer.phone && installer.phone !== 'N/A' && (
              <p style={{ margin: '4px 0', fontSize: '11px', opacity: 0.8 }}>
                📞 {installer.phone}
              </p>
            )}
            
            {installer.rating && (
              <p style={{ margin: '4px 0', fontSize: '11px', opacity: 0.8 }}>
                ⭐ {installer.rating.toFixed(1)}/5
              </p>
            )}
            
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${installer.lat},${installer.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-block',
                marginTop: '8px',
                padding: '6px 12px',
                background: '#4CAF50',
                color: 'white',
                textDecoration: 'none',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: 'bold'
              }}
            >
              Get Directions →
            </a>
          </div>
        ))}
      </div>
    )}
    
    {showInstallers && !loadingInstallers && nearbyInstallers.length === 0 && (
      <div style={{ 
        padding: '15px', 
        background: 'rgba(243,209,156,0.1)', 
        borderRadius: '8px',
        fontSize: '13px'
      }}>
        No installers found within {searchRadius} km. Try increasing the search radius.
      </div>
    )}
  </div>
)}          

          <div className="info-box" style={{ marginTop: '15px' }}>
            <p><strong>Note:</strong> These are estimates based on ideal conditions. Actual values depend on roof orientation, shading, and local factors.</p>
          </div>
        </>
      );
    })()}
  </div>
)}
            </div>
          )}
        </div>

        {upcomingSteps.length > 0 && (
          <div className="upcoming-steps">
            <p className="upcoming-steps-title">Next steps</p>
            {upcomingSteps.map(step => (
              <div key={step.n} className="upcoming-step">
                <StepLabel step={step} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="map-container">
        <div ref={mapContainer} className="map" />
      </div>
    </div>
  );
}

export default App;