import React, { useState, useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './App.css';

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


  // Initialize map
  useEffect(() => {
    if (map.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://demotiles.maplibre.org/style.json',
      center: [10.4515, 51.1657],
      zoom: 5
    });

    map.current.addControl(new maplibregl.NavigationControl(), 'top-right');
  }, []);

  // Helper function to calculate polygon area
  const calculatePolygonArea = (coordinates) => {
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
      'line-color': '#2E7D32',
      'line-width': 3
    }
  });
};

  // Fetch building footprint
  const fetchBuilding = async (lat, lng) => {
    setBuilding(null);
    try {
      const bbox = {
        minLon: lng - 0.005,
        maxLon: lng + 0.005,
        minLat: lat - 0.005,
        maxLat: lat + 0.005
      };

      const response = await fetch(
        `https://overpass-api.de/api/interpreter?data=[out:json];way["building"](${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon});out geom;`
      );

      const data = await response.json();
      console.log('Buildings found:', data.elements.length);

      if (data.elements && data.elements.length > 0) {
        let closestBuilding = null;
        let minDistance = Infinity;

        data.elements.forEach(element => {
          if (element.geometry && element.geometry.length > 0) {
            const coords = element.geometry;
            const centerLat = coords.reduce((sum, c) => sum + c.lat, 0) / coords.length;
            const centerLon = coords.reduce((sum, c) => sum + c.lon, 0) / coords.length;
            
            const distance = Math.sqrt(
              Math.pow(centerLat - lat, 2) + Math.pow(centerLon - lng, 2)
            );

            if (distance < minDistance) {
              minDistance = distance;
              closestBuilding = element;
            }
          }
        });

        if (closestBuilding) {
          const coordinates = closestBuilding.geometry.map(coord => [coord.lon, coord.lat]);
          coordinates.push(coordinates[0]);

          const geojson = {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [coordinates]
            },
            properties: closestBuilding.tags || {}
          };

          const area = calculatePolygonArea(coordinates);

          setBuilding({
            geojson: geojson,
            area: area,
            coordinates: coordinates
          });

          drawBuildingOnMap(geojson);
        } else {
          setError('No building found at this location');
        }
      } else {
        setError('No building found at this location');
      }
    } catch (err) {
      setError('Failed to fetch building data');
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
    
    const response = await fetch('http://localhost:5000/analyze', {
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
      co2Offset25Years: potential.co2Offset25Years,  // ← ADDED COMMA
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

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`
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

      await fetchBuilding(lat, lng);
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

  return (
    <div className="App">
      <div className="sidebar">
        <div className="header">
          <h1>☀️ Solar Potential Agent</h1>
          <p className="subtitle">Analyze solar potential for any address</p>
        </div>

        <div className="search-section">
          <h2>Step 1: Enter Address</h2>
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
                  <h3>🏠 Building Found</h3>
                  <p><strong>Roof Area:</strong> {Math.round(building.area)} m²</p>
                  <p><strong>Shape:</strong> {building.coordinates.length - 1} corners</p>
                  <div className="info-box">
                    <p>✅ Green polygon on map shows the building footprint</p>
                  </div>
                </div>
              )}
              {solarData && building && (
  <div className="solar-analysis">
    <h3>☀️ Solar Potential Analysis</h3>
    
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

<h4 style={{ fontSize: '14px', marginBottom: '10px', color: '#FFC107' }}>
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

<div className="info-box" style={{ marginTop: '15px', background: 'rgba(255, 193, 7, 0.2)' }}>
  <p><strong>⚡ Energy Independence:</strong> Achieve {potential.gridIndependencePercent}% energy autonomy with {potential.blackoutSurvivalHours}-hour backup power during outages.</p>
</div>

          <hr style={{ border: '1px solid rgba(255,255,255,0.2)', margin: '15px 0' }} />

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
                <div style={{
                  whiteSpace: 'pre-wrap',
                  lineHeight: '1.8',
                  fontSize: '14px'
                }}>
                  {aiAnalysis}
                </div>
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

        <div className="info-section">
          <h3>📋 Progress</h3>
          <ul>
            <li>✅ Address input</li>
            <li>✅ Geocoding</li>
            <li>✅ Interactive map</li>
            <li>✅ Building footprint</li>
            <li>✅ Solar analysis</li>
            <li>⏳ Solar analysis (Phase 3)</li>
            <li>⏳ AI agent (Phase 4)</li>
          </ul>
        </div>
      </div>

      <div className="map-container">
        <div ref={mapContainer} className="map" />
      </div>
    </div>
  );
}

export default App;