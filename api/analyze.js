// Serverless function to generate an AI expert analysis via Groq (LLaMA 3.3 70B)
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GROQ_API_KEY) {
    return res.status(500).json({ success: false, error: 'GROQ_API_KEY not configured' });
  }

  const data = req.body || {};

  const prompt = `You are an expert solar energy consultant analyzing a building's solar potential.

Building Information:
- Address: ${data.address || 'Unknown'}
- Total Roof Area: ${data.roofArea || 0} m²
- Usable Roof Area: ${data.usableArea || 0} m²

Solar Data:
- Annual Solar Irradiance: ${data.solarIrradiance || 0} kWh/m²/year
- Estimated Annual Energy Production: ${(data.annualProduction || 0).toLocaleString()} kWh/year
- Recommended System Size: ${data.systemSize || 0} kW

Financial Analysis:
- Estimated System Cost: €${(data.systemCost || 0).toLocaleString()}
- Annual Electricity Savings: €${(data.annualSavings || 0).toLocaleString()}
- Payback Period: ${data.paybackYears || 0} years
- 25-Year Net Savings: €${(data.savings25Years || 0).toLocaleString()}

Environmental Impact:
- Annual CO₂ Offset: ${(data.co2OffsetAnnual || 0).toLocaleString()} kg
- 25-Year CO₂ Offset: ${data.co2Offset25Years || 0} tonnes

Grid Independence & Resilience:
- Grid Independence Score: ${data.gridIndependencePercent || 0}%
- Annual Energy Consumption: ${(data.annualConsumption || 0).toLocaleString()} kWh/year
- Building Type: ${data.isCommercial ? 'commercial' : 'residential'}
- Recommended Battery Storage: ${data.recommendedBatteryKWh || 0} kWh (€${(data.batteryCost || 0).toLocaleString()})
- Blackout Survival Time: ${data.blackoutSurvivalHours || 0} hours on battery alone
- Autonomous Operation: ${data.autonomousDays || 0} days fully self-sufficient
- Energy Import Reduction: ${data.importReductionPercent || 0}% (${(data.energyImportReduction || 0).toLocaleString()} kWh/year)

Context: Growing concerns about grid reliability and energy security make energy independence increasingly valuable. Analyze this installation not just as a financial investment, but as an energy resilience and autonomy solution.

Provide a professional analysis covering:

1. **Overall Assessment** (2-3 sentences)
   - Is this an excellent, good, or poor solar opportunity?
   - Focus on BOTH financial viability AND energy security/independence

2. **Energy Independence Analysis** (2-3 sentences)
   - Discuss the ${data.gridIndependencePercent || 0}% grid independence score
   - What does ${data.blackoutSurvivalHours || 0} hours of backup power mean in practice?
   - How does ${data.autonomousDays || 0} days of autonomous operation provide security?

3. **Key Strengths** (2-3 bullet points)
   - What makes this attractive from BOTH financial AND resilience perspectives?

4. **Important Considerations** (2-3 bullet points)
   - Battery storage investment (€${(data.batteryCost || 0).toLocaleString()} additional for ${data.recommendedBatteryKWh || 0} kWh)
   - Roof condition, orientation, shading
   - Regulatory requirements
   - Grid connection vs. off-grid capabilities

5. **Financial Viability**
   - How does the ${data.paybackYears || 0} year payback compare to Germany's typical 8-12 years?
   - Is the battery investment worth it for energy security?

6. **Resilience & Energy Security**
   - How does this system provide protection during grid disruptions?
   - Reduction in dependency on external energy sources
   - Critical infrastructure capabilities during power outages

7. **Environmental Impact Context**
   - Put ${data.co2Offset25Years || 0} tonnes CO₂ in perspective

8. **Next Steps** (3 specific actions)
   - Prioritize actions that maximize BOTH financial return AND energy independence
   - Include battery storage considerations

Keep it clear, actionable, and around 400-450 words. Emphasize energy sovereignty and resilience given current European energy landscape.`;

  try {
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        temperature: 0.7,
        max_tokens: 1024,
        messages: [
          {
            role: 'system',
            content: 'You are an expert solar energy consultant providing professional analysis.'
          },
          { role: 'user', content: prompt }
        ]
      })
    });

    const result = await groqResponse.json();

    if (!groqResponse.ok) {
      throw new Error(result.error?.message || 'Groq API request failed');
    }

    const analysis = result.choices?.[0]?.message?.content || '';

    return res.status(200).json({ success: true, analysis });
  } catch (error) {
    console.error('Error during AI analysis:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
