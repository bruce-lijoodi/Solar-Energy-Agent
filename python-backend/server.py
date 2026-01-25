from flask import Flask, request, jsonify
from flask_cors import CORS
from groq import Groq
from dotenv import load_dotenv
import os

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)

# Initialize Groq client
GROQ_API_KEY = os.getenv('GROQ_API_KEY')
if not GROQ_API_KEY:
    raise ValueError("GROQ_API_KEY not found. Please set it in .env file")
client = Groq(api_key=GROQ_API_KEY)

@app.route('/analyze', methods=['POST'])
def analyze_solar():
    try:
        data = request.json
        
        # Build the analysis prompt
        prompt = f"""You are an expert solar energy consultant analyzing a building's solar potential.

Building Information:
- Address: {data.get('address', 'Unknown')}
- Total Roof Area: {data.get('roofArea', 0)} m²
- Usable Roof Area: {data.get('usableArea', 0)} m²

Solar Data:
- Annual Solar Irradiance: {data.get('solarIrradiance', 0)} kWh/m²/year
- Estimated Annual Energy Production: {data.get('annualProduction', 0):,} kWh/year
- Recommended System Size: {data.get('systemSize', 0)} kW

Financial Analysis:
- Estimated System Cost: €{data.get('systemCost', 0):,}
- Annual Electricity Savings: €{data.get('annualSavings', 0):,}
- Payback Period: {data.get('paybackYears', 0)} years
- 25-Year Net Savings: €{data.get('savings25Years', 0):,}

Environmental Impact:
- Annual CO₂ Offset: {data.get('co2OffsetAnnual', 0):,} kg
- 25-Year CO₂ Offset: {data.get('co2Offset25Years', 0)} tonnes

Grid Independence & Resilience:
- Grid Independence Score: {data.get('gridIndependencePercent', 0)}%
- Annual Energy Consumption: {data.get('annualConsumption', 0):,} kWh/year
- Building Type: {'commercial' if data.get('isCommercial', False) else 'residential'}
- Recommended Battery Storage: {data.get('recommendedBatteryKWh', 0)} kWh (€{data.get('batteryCost', 0):,})
- Blackout Survival Time: {data.get('blackoutSurvivalHours', 0)} hours on battery alone
- Autonomous Operation: {data.get('autonomousDays', 0)} days fully self-sufficient
- Energy Import Reduction: {data.get('importReductionPercent', 0)}% ({data.get('energyImportReduction', 0):,} kWh/year)

Context: Growing concerns about grid reliability and energy security make energy independence increasingly valuable. Analyze this installation not just as a financial investment, but as an energy resilience and autonomy solution.


Provide a professional analysis covering:

1. **Overall Assessment** (2-3 sentences)
   - Is this an excellent, good, or poor solar opportunity?
   - Focus on BOTH financial viability AND energy security/independence

2. **Energy Independence Analysis** (2-3 sentences)
   - Discuss the {data.get('gridIndependencePercent', 0)}% grid independence score
   - What does {data.get('blackoutSurvivalHours', 0)} hours of backup power mean in practice?
   - How does {data.get('autonomousDays', 0)} days of autonomous operation provide security?

3. **Key Strengths** (2-3 bullet points)
   - What makes this attractive from BOTH financial AND resilience perspectives?

4. **Important Considerations** (2-3 bullet points)
   - Battery storage investment (€{data.get('batteryCost', 0):,} additional for {data.get('recommendedBatteryKWh', 0)} kWh)
   - Roof condition, orientation, shading
   - Regulatory requirements
   - Grid connection vs. off-grid capabilities

5. **Financial Viability**
   - How does the {data.get('paybackYears', 0)} year payback compare to Germany's typical 8-12 years?
   - Is the battery investment worth it for energy security?

6. **Resilience & Energy Security**
   - How does this system provide protection during grid disruptions?
   - Reduction in dependency on external energy sources
   - Critical infrastructure capabilities during power outages

7. **Environmental Impact Context**
   - Put {data.get('co2Offset25Years', 0)} tonnes CO₂ in perspective

8. **Next Steps** (3 specific actions)
   - Prioritize actions that maximize BOTH financial return AND energy independence
   - Include battery storage considerations

Keep it clear, actionable, and around 400-450 words. Emphasize energy sovereignty and resilience given current European energy landscape."""

        print(f"Analyzing solar potential for: {data.get('address', 'Unknown')}")
        
        # Call Groq API
        chat_completion = client.chat.completions.create(
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert solar energy consultant providing professional analysis."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            model="llama-3.3-70b-versatile",
            temperature=0.7,
            max_tokens=1024
        )

        analysis = chat_completion.choices[0].message.content

        return jsonify({
            'success': True,
            'analysis': analysis
        })

    except Exception as e:
        print(f"Error during analysis: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy',
        'provider': 'Groq',
        'model': 'llama-3.3-70b-versatile',
        'message': 'Solar analysis agent is running'
    })

if __name__ == '__main__':
    print("="*50)
    print("🤖 Solar Analysis Agent Starting...")
    print("="*50)
    print("Provider: Groq Cloud")
    print("Model: LLaMA 3.3 70B")
    print("Server: http://localhost:5000")
    print("="*50)
    app.run(debug=True, port=5000)