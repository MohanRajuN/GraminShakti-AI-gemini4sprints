# GraminShakti AI — System Design & Feature Documentation

## Overview
**GraminShakti AI** is a vernacular rural micro-grid and cold-chain load orchestrator built to prevent post-harvest spoilage and grid brownouts across rural Indian mandis, Farmer Producer Organizations (FPOs), and solar micro-grids.

Rather than relying on English-only SCADA consoles or static rules, GraminShakti AI pairs multimodal Gemini API reasoning with deterministic thermal-decay and micro-grid power-budget simulation tools to deliver step-by-step load-shifting plans and vernacular audio briefings in **English, Hindi (हिन्दी), Kannada (ಕನ್ನಡ), and Marathi (मराठी)**.

---

## Feature Architecture

### 1. Centralized Configuration (`src/config/appConfig.ts`)
- Centralizes all configurable system constants:
  - **Gemini Models**: `gemini-4-hydrogen` (multimodal vision + JSON extraction + multi-step function calling), `gemini-3.1-flash-lite` (fast telemetry urgency triage), `gemini-3.8-flash-lite-tts` (vernacular WAV audio briefing synthesis), `gemini-3.5-transcribe` (operator voice note transcription).
  - **Crop Thermal & Spoilage Profiles**: Optimal storage temperature, critical spoilage temperature, Q10 respiration multiplier, baseline shelf life, thermal mass factor, and farm-gate value (₹/MT) for Tomato, Banana, Grapes, Okra, Onion, and Green Chilli.
  - **Rural Feeder Tariff & Solar Constants**: Off-peak, standard, and peak tariff rates (₹/kWh), diesel generator fuel burn and cost (₹/L), inverter capacity, and battery reserve floors.
  - **FPO Preset Scenarios**: Realistic rural Indian cold-storage presets (Nashik Tomato & Onion FPO, Mandya Banana Cold-Store, Solapur Grape Micro-Grid).
  - **Language Catalog & TTS Voice Profiles**: Supported regional languages (`en`, `hi`, `kn`, `mr`), native script labels, TTS voice configurations, and vernacular UI copy.

### 2. Structured Logging with Inline Data Redaction (`src/utils/logger.ts`)
- Logs every function invocation with its parameters via `console.info`.
- Logs every `@google/genai` SDK request (model, prompt/contents, config) and response output via `console.info`.
- Recursively redacts inline base64 media payloads (`inlineData.data` and data URLs) into compact metadata summaries (`[INLINE_DATA_STRIPPED: mimeType, ~N bytes]`) to keep server and browser logs readable and performant.

### 3. Deterministic Engineering Simulation Tools
- **Thermal Decay & Spoilage Physics (`src/utils/thermalSpoilageModel.ts`)**:
  - Models cold-room internal temperature drift across a 24-hour horizon given ambient heatwave temperatures, crop respiration heat, insulation U-value, outage windows, and pre-cooling depth.
  - Computes Q10-accelerated spoilage percentage, hours-to-spoilage (baseline vs. pre-cooled), cold-room thermal holdover extension (hours), and farm-gate crop value protected (₹ INR).
- **Solar Generation, Tariff Arbitrage & Load Shedding (`src/utils/solarTariffModel.ts`)**:
  - Simulates 24-hour rural solar PV generation curves, battery State-of-Charge (SOC %) trajectories, peak feeder tariff windows, and diesel backup avoidance (liters & ₹ saved).
  - Validates controllable micro-grid load schedules (Cold Room Compressor, Pre-Cool Booster, Community Irrigation Pump, Grain Mill / Flour Chakki, Village Essential Loads) against available solar + battery + feeder capacity to prevent brownouts.
- **Predictive LiFePO4 Battery Degradation & Maintenance Engine (`src/utils/batteryDegradationModel.ts`, `src/utils/batteryMaintenanceAlert.ts`)**:
  - Evaluates Equivalent Full Cycles (EFC/day), Depth-of-Discharge (DoD %) power-law stress, deep-floor (<25% SOC) cycling penalties, and ambient heatwave thermal stress from live 24-hour discharge patterns.
  - Renders both a 24-hour discharge wear trend overlay and a 36-month State-of-Health (SOH %) degradation trend chart on `ThermalSolarChart` to predict when preventive maintenance / BMS cell balancing will be required (80% SOH floor) under unshifted vs. load-shifted regimes.
  - Surfaces an interactive **30-Day Maintenance Notification Badge** and expandable **Discharge Threshold Warning Breakdown** on `ThermalSolarChart` whenever predicted maintenance falls within 30 days (highlighting specific breaches such as `<20%` SOC hard reserve floor violations, `>=70%` daily DoD, sustained `<25%` deep-knee cycling, high daily EFC, or imminent `80%` SOH floor).
  - Automatically triggers a high-visibility **15-Day Automated Command Center Warning Banner** (`src/components/BatteryMaintenanceAlertBanner.tsx`) whenever predicted maintenance drops within 15 days (`criticalMaintenanceBannerDaysThreshold`), providing a direct **Schedule Technician Visit** link that opens an interactive certified BMS Technician Visit Scheduler (`src/components/TechnicianVisitSchedulerModal.tsx`) with strict form validation, regional field-unit matching, live ticket confirmation (`GS-BMS-...`), direct `mailto:` dispatch, and offline `.ics` calendar invite export.

- **FPO Diesel Generator vs. Optimized Solar-Grid Savings Comparator (`src/utils/fpoSavingsComparator.ts` & `src/components/FpoDieselVsSolarTable.tsx`)**:
  - Embedded inside `DispatchCardsPanel`, compares Diesel Generator Baseline vs. Optimized Solar-Grid across Diesel Fuel Burn (L & ₹), DG Service Wear vs. Solar/BMS Upkeep, Peak Feeder Tariff Spend, Post-Harvest Cold-Chain Spoilage Loss, and CO₂ Emissions (`2.68 kg CO₂e/L`).
  - Supports instant switching across **Per Day**, **30-Day Monthly**, and **12-Month Annual** projection horizons with deterministic `node:test` coverage (`src/utils/fpoSavingsComparator.test.ts`).

### 4. Multimodal Vernacular Intake (`src/server/intakeService.ts` & `src/components/MultimodalIntakeView.tsx`)
- Supports uploading any real solar inverter display photo, cold-room temperature controller photo, or mandi crate receipt—or selecting realistic locally synthesized field capture samples (`src/utils/sampleMeterGenerator.ts`).
- Supports recording live voice notes via browser `MediaRecorder` or selecting vernacular sample voice queries, transcribed via `gemini-3.5-transcribe`.
- Extracts structured telemetry (`batterySocPct`, `coldRoomTempC`, `ambientTempC`, `cropType`, `tonnageMt`, `solarGenerationKw`, `outageStartHour`, `outageDurationHours`, `operatorNotes`, `confidence`, `detectedLanguage`) using `gemini-4-hydrogen` with strict `responseSchema`.

### 5. Autonomous Multi-Step Load Orchestrator Agent (`src/server/orchestratorAgent.ts`)
- Runs a genuine multi-turn `@google/genai` function-calling loop on `gemini-4-hydrogen`.
- Exposes three server-side `FunctionDeclaration` tools (`compute_thermal_decay_and_spoilage`, `evaluate_tariff_and_solar_window`, `generate_load_shedding_schedule`).
- Captures every model reasoning turn, function call argument payload, deterministic tool response JSON, duration, and token count into an inspectable **Live Reasoning Trace**.
- Produces prioritized Actionable Dispatch Cards and a concise operator briefing in the selected vernacular language.

### 6. Calibrated Gemini Decisions API Gate & Human-in-the-Loop Control (`src/server/decisionGateService.ts`, `src/utils/decisionGatePolicy.ts`, `src/components/DecisionGatePanel.tsx`)
- Uses `gemini-decision-1` (`ai.decisions.create` on `apiVersion: "v1beta"`) to evaluate 4 independent calibrated questions (`noul`, `choice`, `score`) over live FPO telemetry (and optional photos) in one ~200ms forward pass with **0 output tokens**.
- Scores immediate pre-cooling probability, multi-class dispatch routing (`normal_solar_schedule`, `predictive_precool_only`, `load_shed_and_precool`, `emergency_diesel_hold`, `other`), combined spoilage/brownout rubric risk (`0.00–3.00`), and whether explicit human FPO operator sign-off is required.
- Enforces human-in-the-loop controls (`Approve & Dispatch Plan` / `Hold for Manual Review`) whenever community irrigation pumps, grain mills, or high-value cargo are affected or routing confidence is below `0.75`.

### 7. Fast Telemetry Triage & Vernacular Audio Dispatch (`src/server/triageAndAudioService.ts`)
- **Fast Telemetry Routing**: `POST /api/telemetry/triage` calls `gemini-3.1-flash-lite` to assess risk severity (`NOMINAL` | `WATCH` | `CRITICAL`) and generate a one-line vernacular alert whenever an operator adjusts battery SOC, tonnage, or outage parameters.
- **Vernacular Audio Briefing**: `POST /api/dispatch/audio` calls `gemini-3.8-flash-lite-tts` (`responseModalities: ["AUDIO"]`) on `v1beta` to synthesize a complete 24kHz mono WAV (`audio/wav`) operator announcement ready for playback or download on low-end Android phones.

### 8. Offline PDF Field Report with Shelf-Life Parameters & Genuine Gemini AI Suggestions (`src/utils/cropShelfLifeAdvisor.ts`, `src/server/shelfLifeReportService.ts`, `src/utils/pdfReportBuilder.ts`, `src/utils/pdfReportGenerator.ts`)
- Clicking **Download Report** in the Command Center calls `POST /api/report/shelf-life-suggestions` (`gemini-4-hydrogen` with strict JSON `responseSchema`) to synthesize genuine, site-specific post-harvest shelf-life recommendations grounded in live telemetry, crop Q10 physics, and battery constraints, logging the invocation to the live **Reasoning Trace** (`SHELF_LIFE_ADVISORY`).
- Generates a structured, print-ready A4 PDF snapshot (`jsPDF`) containing:
  1. Live FPO telemetry & projected spoilage/diesel savings.
  2. **Suggested Parameters to Extend Crop Harvest Shelf-Life** (4-column table covering safe pre-cool setpoint, chilling-injury floor guardrail, target Relative Humidity % band, midday solar pre-cool window, ethylene/ventilation ACH, and outage compressor duty-cycle & door-seal rules).
  3. **Genuine Gemini AI Shelf-Life & Cold-Chain Suggestions** (live model provenance & latency ribbon, executive AI strategy, prioritized actionable cards with exact parameter adjustments and expected shelf-life impact, plus chilling-injury/condensation cautions — or an explicit offline notice without fabricated AI text if the API is unreachable).
  4. **Visual 36-Month LiFePO4 Battery Health Degradation Forecast** (4-card maintenance KPI strip, embedded jsPDF vector SOH trend chart comparing unshifted vs. load-shifted cycling against the 80% preventive maintenance floor, and technician service guidance).
  5. Calibrated `gemini-decision-1` Decision Gate & Operator Sign-Off status, controllable load schedule table, prioritized dispatch directives, and **Latest Google Search Grounded Advisory Key Points** with verified web source citations.

### 9. Live Google Maps Platform Mandi & Cold-Chain Explorer (`src/components/MandiMapView.tsx`)
- Built on `@vis.gl/react-google-maps` using modern zero-legacy APIs (`<APIProvider>`, `<Map>`, `<AdvancedMarker>`, `<Pin>`, anchored `<InfoWindow>`, Places API New `Place.searchByText`, and Routes API `Route.computeRoutes`).
- Discovers real-world APMC mandis, commercial cold storages, and solar micro-grid hubs around the active Indian district strictly from live Google Maps Platform responses and calculates cold-chain truck transit distance and duration.

### 10. Interactive Three.js 3D Solar Micro-Grid Digital Twin (`src/components/MicroGrid3DView.tsx`, `src/three/microGridBuilder.ts`, `src/three/proceduralTextures.ts`, `src/utils/microGrid3DMetrics.ts`)
- Full-bleed PBR Three.js Digital Twin featuring composite procedural `THREE.Group` models (Insulated Cold Room with detachable cutaway roof & spinning condenser fans, Tilted Solar PV Banks, LiFePO4 Battery Shed with dynamic SOC% column, Irrigation Pump House + Water Tank, Grain Mill Chakki, and extended Deccan landscape).
- Synchronizes live sun elevation, battery SOC gauge, thermal risk beacon, and active/deferred feeder power conduits with live Command Center telemetry, complete with smooth damped camera presets and a collapsible bottom control dock.

### 11. Google Search Grounded Mandi & Heatwave Advisory (`src/server/searchGroundingService.ts` & `src/components/SearchGroundingPanel.tsx`)
- Invokes `gemini-4-hydrogen` with `tools: [{ googleSearch: {} }]` to surface real-time APMC mandi wholesale prices, IMD regional weather/heatwave alerts, and DISCOM agricultural feeder updates with verified clickable `groundingChunks` web citations.

### 12. FPO Support Agent — Multi-Turn Chat & Gemini Live API Voice Commands (`src/server/chatService.ts`, `src/server/liveAdvisorService.ts`, `src/hooks/useLiveVoiceAdvisor.ts`, `src/utils/liveVoiceCommands.ts`, `src/components/FpoAdvisorChatDrawer.tsx`)
- Collapsible floating **FPO Support Agent** drawer uniting two real-time operational modes:
  1. **Text Chat**: Powered by server-side `ai.chats.create` / `chat.sendMessage`, preserving full conversation history across turns with live telemetry context and optional Google Search Grounding (`gemini-4-hydrogen` or `gemini-3.1-flash-lite`).
  2. **Live Voice Commands (Gemini Live API)**: Powered by server-side `ai.live.connect({ model: 'gemini-3.8-live' })` bridged over WebSocket (`WS /api/live/advisor`). Streams 16kHz PCM16 microphone audio to Gemini Live and plays gapless 24kHz PCM16 voice responses with barge-in interruption, live operator/advisor transcripts, and hands-free structured voice command execution (`navigate_workspace_tab`, `select_fpo_preset`, `update_telemetry_parameter`, `set_operator_language`, `run_load_agent`, `run_decision_gate`, `download_fpo_report`, `open_technician_scheduler`).

### 13. Operator & Customer Workspace Views (5 Streamlined Tabs)
- **Command Center**: Compact **Quick-Start Walkthrough Video** (`src/components/CommandCenterVideoIntro.tsx`) directly beneath the heading, automated 15-day battery maintenance banner & technician visit scheduler, live telemetry controls, **Download Report** offline PDF snapshot button, FPO presets, 24-hour Thermal Decay & Solar/SOC/Battery Degradation charts (`src/components/ThermalSolarChart.tsx`), Calibrated Decisions Gate (`src/components/DecisionGatePanel.tsx`), Dispatch Cards & Diesel-vs-Solar Savings (`src/components/DispatchCardsPanel.tsx`), and Live Google Search Grounded Advisory (`src/components/SearchGroundingPanel.tsx`).
- **User Guide (`src/components/OperatorGuideView.tsx`, `src/components/OperatorWalkthroughPlayer.tsx`, `src/components/PhotoWalkthroughClipBuilder.tsx`)**: Positioned immediately next to **Command Center** for fast discovery; provides persona-filtered 4-chapter animated walkthrough videos (with vernacular TTS voiceover & `.webm` export), 4 illustrated step-by-step reference guides with lightbox zoom, 3-column role playbooks, and a browser-native `16:9`/`9:16` photo-to-clip field training builder.
- **Mandi Map**: Live Google Maps Platform APMC mandi & cold-storage network explorer with cold-chain transit route calculation.
- **3D Micro-Grid**: Full-viewport PBR Three.js Digital Twin synchronized to live telemetry and load schedule.
- **Multimodal Intake**: Photo upload, sample field captures, voice recorder/text intake, and live JSON extraction verification.

### 14. Full-Page 4-Language Localization & Responsive Design (`src/utils/uiTranslations.ts`, `src/utils/uiTranslations.test.ts`, `src/index.css`)
- **Complete UI Translation (`en`, `hi`, `kn`, `mr`)**: Every view—top navigation, global language switcher, Command Center hero, walkthrough video chapters, telemetry controls, KPI cards, charts, maintenance alerts, dispatch cards, diesel-vs-solar savings table, mandi advisory, User Guide, Mandi Map, 3D Micro-Grid HUD, Field Intake, and FPO Support Agent drawer (including suggested voice commands)—dynamically updates in real time when the user switches between `English`, `हिन्दी`, `ಕನ್ನಡ`, and `मराठी`, syncing `<html lang="...">` and loading Noto Sans Devanagari and Noto Sans Kannada webfonts.
- **Responsive Mobile / Tablet / Desktop Layout**: Designed for zero horizontal overflow (`overflow-x: clip`) across `390×844` mobile, `768×1024` tablet, and `1440×900` desktop viewports. Features a clean 3-zone header with inline desktop tabs (`lg+`) and scrollable tab bar (`<lg`), gap-spaced responsive KPI and slider grids (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-4`), calm `#f6f7f9` mineral canvas with pure-white `rounded-2xl` single-elevation cards, custom tactile range sliders, and viewport-clamped drawers and 3D HUD panels.

### 15. Regional Performance Multi-Site Recharts Dashboard (`src/components/RegionalPerformancePanel.tsx`, `src/utils/regionalPerformanceModel.ts`, `src/utils/regionalPerformanceModel.test.ts`)
- **Aggregated Fleet Energy Efficiency**: Evaluates all connected FPO micro-grids (`Nashik Tomato FPO`, `Mandya Banana Cold-Store`, `Solapur Grape Micro-Grid`) using live deterministic thermal, solar/tariff, load-shedding, and diesel-savings models, automatically syncing live Command Center slider edits for the active site.
- **Interactive Recharts Visualizations**: Supports switching across three views—**Efficiency Mix** (grouped bar chart with 80% target benchmark line comparing Energy Efficiency %, Solar Utilization %, and Minimum Battery Reserve %), **24h Fleet Load** (composed area/bar/line chart of combined solar generation kW, smart-shifted load kW, and average battery SOC %), and **Savings & Diesel** (dual-axis daily FPO savings ₹ and diesel displaced L).
- **Site Filtering & Head-to-Head Comparison**: Allows toggling sites in/out of the regional aggregation, comparing any two sites directly with signed metric deltas, and switching active Command Center telemetry to any site in one click—fully translated in English, Hindi, Kannada, and Marathi.

### 16. Subtle Framer Motion Entry & Tab Transitions (`src/components/DashboardMotion.tsx`, `src/utils/dashboardMotion.ts`, `src/utils/dashboardMotion.test.ts`, `src/components/TopNavBar.tsx`)
- **Compositor-Only Staggered Panel Reveals**: Every Command Center dashboard section enters with a restrained 10px upward glide and smooth fade (`cubic-bezier(0.16, 1, 0.3, 1)`, 280ms duration, capped stagger delay from `APP_CONFIG.motion`) on initial load and when navigating back to Command Center—animating only `opacity` and `transform` with zero layout shift.
- **Workspace Tab Transitions & Active Underline**: Switching across workspace tabs mounts immediately with a keyed fade-and-glide reveal (zero blank-screen exit pause; Command Center delegates directly to its staggered `DashboardPanelReveal` cards) paired with a sliding `layoutId` active indicator in `TopNavBar`.
- **Reduced Motion Compliance**: Wrapped globally in `<MotionConfig reducedMotion="user">` so OS accessibility preferences are honored automatically.

---

## API & WebSocket Endpoints (`server.ts`, `src/utils/serverConfig.ts`)
- **Instant Non-Blocking Port Binding**: `server.ts` binds `httpServer.listen` immediately (with automatic `EADDRINUSE` retry across rapid restarts and graceful `SIGTERM`/`SIGINT` cleanup) before lazily initializing `@google/genai` route handlers and Vite dev middleware in parallel, preventing cold-start timeouts while pre-bundling frontend packages.
- **Reverse-Proxy Port Safety**: `resolveServerRuntimeConfig` honors `--port` / `--host` CLI flags and automatically avoids `NGINX_PORT` (`8080`) collisions in development preview containers while preserving standard `PORT` binding in production Cloud Run deployments.

| Method | Endpoint | Model | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | Service readiness and configured model manifest |
| `GET` | `/api/maps/config` | — | Resolves provisioned Google Maps Platform API key for `@vis.gl/react-google-maps` |
| `WS` | `/api/live/advisor` | `gemini-3.8-live` | Real-time bidirectional voice streaming (16kHz in / 24kHz out) & hands-free voice commands |
| `POST` | `/api/decisions/gate` | `gemini-decision-1` | Calibrated `noul` / `choice` / `score` pre-dispatch gate (0 output tokens, `v1beta`) |
| `POST` | `/api/intake/extract` | `gemini-4-hydrogen` | Multimodal photo + text extraction into strict telemetry JSON |
| `POST` | `/api/intake/transcribe` | `gemini-3.5-transcribe` | Vernacular audio note transcription |
| `POST` | `/api/orchestrate` | `gemini-decision-1` + `gemini-4-hydrogen` | Calibrated gate + multi-step agentic tool-calling loop + dispatch plan |
| `POST` | `/api/telemetry/triage` | `gemini-3.1-flash-lite` | Low-latency telemetry risk triage in operator language |
| `POST` | `/api/dispatch/audio` | `gemini-3.8-flash-lite-tts` | Vernacular WAV audio briefing synthesis (`v1beta`) |
| `POST` | `/api/grounding/advisory` | `gemini-4-hydrogen` (`googleSearch`) | Live web-grounded mandi price, heatwave, and feeder advisory with citations |
| `POST` | `/api/report/shelf-life-suggestions` | `gemini-4-hydrogen` | Live structured JSON genuine crop harvest shelf-life extension suggestions for PDF field reports |
| `POST` | `/api/chat` | `gemini-4-hydrogen` / `gemini-3.1-flash-lite` | Multi-turn context-aware FPO Operations Advisor chat with optional Google Search |

