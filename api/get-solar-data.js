// Serverless function to fetch solar irradiance data from NASA POWER API
export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  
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

    // NASA POWER API - get solar irradiance data
    // We're requesting:
    // - ALLSKY_SFC_SW_DWN: Solar irradiance at surface (kWh/m²/day)
    const nasaUrl = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=${lngNum}&latitude=${latNum}&format=JSON`;

    const response = await fetch(nasaUrl);

    if (!response.ok) {
      throw new Error('Failed to fetch solar data from NASA POWER');
    }

    const data = await response.json();

    // Extract annual average solar irradiance
    const parameters = data.properties.parameter;
    const monthlyData = parameters.ALLSKY_SFC_SW_DWN;

    // Calculate annual average (kWh/m²/day)
    const monthlyValues = Object.values(monthlyData);
    const annualAverage = monthlyValues.reduce((sum, val) => sum + val, 0) / 12;

    // Convert to annual total (kWh/m²/year)
    const annualIrradiance = annualAverage * 365;

    // Get peak sun hours (useful metric for solar)
    // Peak sun hours = daily irradiance / 1 kW/m² (standard test condition)
    const peakSunHours = annualAverage;

    return res.status(200).json({
      success: true,
      solar: {
        annualIrradiance: Math.round(annualIrradiance),
        dailyAverage: Math.round(annualAverage * 100) / 100,
        peakSunHours: Math.round(peakSunHours * 100) / 100,
        monthlyData: monthlyData,
        location: {
          lat: latNum,
          lng: lngNum
        }
      }
    });

  } catch (error) {
    console.error('Error fetching solar data:', error);
    return res.status(500).json({ 
      error: 'Failed to fetch solar data',
      message: error.message 
    });
  }
}