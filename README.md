# ☀️ Solar Energy Agent

An AI-powered web application that analyzes solar potential for any building, with a focus on **energy independence and grid resilience** in addition to financial returns.

### 👉 [Try it live: solar-agent-app.vercel.app](https://solar-agent-app.vercel.app)

Enter any address (e.g. *Marienplatz 1, Munich*) to see the building's solar potential, costs, payback and blackout resilience, plus an optional AI expert analysis.

[![Live demo](https://img.shields.io/badge/Live%20demo-solar--agent--app.vercel.app-black?logo=vercel)](https://solar-agent-app.vercel.app)
![Status](https://img.shields.io/badge/Status-Active-success)
![React](https://img.shields.io/badge/React-19-blue)
![AI](https://img.shields.io/badge/AI-GPT--OSS%20120B-purple)

---

## 🎯 Project Overview

This application goes beyond traditional solar calculators by analyzing **energy sovereignty** alongside financial viability. In an era of increasing grid vulnerabilities and energy security concerns, it provides homeowners and businesses with comprehensive insights into their potential for energy independence.

### Key Features

- 🗺️ **Building Detection** - Automatic roof footprint extraction from OpenStreetMap
- ☀️ **Solar Resource Analysis** - NASA POWER API for accurate irradiance data
- 💰 **Realistic Financial Modeling** - Separates self-consumption savings from feed-in revenue
- 🔋 **Battery Storage Recommendations** - Optimal sizing for energy autonomy
- ⚡ **Grid Independence Score** - Percentage of energy needs met by solar (accounting for seasonal variation)
- 🛡️ **Blackout Resilience** - Calculates backup power duration for critical loads
- 🤖 **AI Expert Analysis** - GPT-OSS 120B via Groq provides professional assessment
- 🌍 **Environmental Impact** - CO₂ offset calculations and energy import reduction

---

## 🏗️ Architecture

### Frontend
- **React 19** - Modern UI with real-time calculations
- **MapLibre GL JS** - Interactive mapping and building visualization
- **Vercel Serverless** - API endpoints for building and solar data

### Backend
- **Vercel Serverless Functions** (`api/`) - building data, solar data and AI analysis
- **Groq Cloud** - Fast GPT-OSS 120B inference
- `python-backend/` - optional legacy Flask version of the AI endpoint (not needed for deployment)

### Data Sources
- **Overture Maps / OpenStreetMap** - Building footprints
- **NASA POWER** - Solar irradiance data
- **Nominatim** - Address geocoding

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Vercel CLI (`npm i -g vercel`)
- Groq API key ([Get one free](https://console.groq.com/))

### Installation

**1. Clone the repository**
```bash
git clone https://github.com/bruce-lijoodi/Solar-Energy-Agent.git
cd Solar-Energy-Agent
```

**2. Install frontend dependencies**
```bash
npm install
```

**3. Configure environment variables**

Create a `.env` file in the project root (it is gitignored):
```
GROQ_API_KEY=your_groq_api_key_here
```

**4. Run the application**
```bash
vercel dev
```

**5. Deploy**
```bash
vercel env add GROQ_API_KEY production
vercel --prod
```

**Open the app locally**

Navigate to `http://localhost:3000`

---

## 📊 How It Works

### 1. Address Input
Enter any address - the app uses Nominatim to geocode it.

### 2. Building Detection
Queries OpenStreetMap Overpass API to find the nearest building footprint and calculate usable roof area.

### 3. Solar Analysis
Fetches location-specific solar irradiance data from NASA POWER and calculates:
- Annual energy production
- System size recommendation
- Financial projections (realistic 2026 model with feed-in tariff)

### 4. Energy Independence Metrics
Calculates:
- **Grid Independence Score** - Accounts for seasonal variation (capped at 85% for Germany)
- **Battery Storage Needs** - Optimal capacity for autonomy
- **Blackout Survival Time** - Hours of backup power for critical loads
- **Import Reduction** - Decreased dependency on external energy sources

### 5. AI Expert Analysis
GPT-OSS 120B analyzes all metrics and provides:
- Overall assessment (financial + resilience perspective)
- Key strengths and considerations
- Battery investment recommendations
- Energy security context
- Actionable next steps

---

## 💡 Technical Highlights

### Realistic Financial Modeling (2026)
Unlike typical calculators that overestimate savings, this app:
- Separates **self-consumption** (€0.30/kWh retail price) from **grid export** (€0.065/kWh feed-in tariff)
- Assumes realistic 30% self-consumption rate without optimization
- Uses updated 2026 battery costs (€350/kWh, down from €800/kWh in 2020)
- Calculates payback based on actual savings, not gross production

### Seasonal Reality
- Grid independence capped at **85%** for Germany (accounts for winter production drop)
- Blackout survival calculations based on critical loads only (1.1 kW)
- Autonomous operation days reflect realistic daily production averages

### AI Integration
- Uses Groq's inference infrastructure for fast responses
- GPT-OSS 120B for high-quality analysis
- Structured prompts ensure consistent, professional output
- Context-aware: emphasizes energy sovereignty alongside ROI

---

## 🔮 Future Enhancements

- [ ] Export analysis as PDF report
- [ ] Multi-building comparison mode
- [ ] 3D roof visualization with slope analysis
- [ ] Real-time electricity price integration
- [ ] Local solar installer database
- [ ] Seasonal production breakdown charts
- [ ] Off-grid capability calculator

---

## 🤝 Contributing

Contributions welcome! Please open an issue or submit a pull request.

---

## 📄 License

MIT License - feel free to use this project for learning or commercial purposes.

---

## 🙏 Acknowledgments

- **NASA POWER** - Solar irradiance data
- **OpenStreetMap Contributors** - Building footprint data
- **Groq** - Fast LLM inference infrastructure
- **Anthropic** - Claude for development assistance

---

## 📧 Contact

**Bruce Lijoodi** - [LinkedIn](https://www.linkedin.com/in/bruce-lijoodi-7106b81aa/)

Project Link: [https://github.com/bruce-lijoodi/Solar-Energy-Agent](https://github.com/bruce-lijoodi/Solar-Energy-Agent)

---

**Built with ❤️ for a sustainable energy future**