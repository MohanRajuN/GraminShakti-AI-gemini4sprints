/**
 * ============================================================================
 * FEATURE: System Architecture Blueprint & Competition Pitch Deck View
 * ============================================================================
 * Presents the complete GraminShakti AI architecture overview for judges and
 * stakeholders, including:
 * 1. The 4-step live multimodal Gemini execution loop.
 * 2. The centralized Gemini model stack and server-side API route registry.
 * 3. Measurable rural cold-chain and diesel-reduction impact targets.
 * 4. Embedded viewer and direct link to the competition 3-slide pitch deck
 *    (`/assets/aistudio/GraminShakti_AI_3_Slide_Deck_dfc8c0ff.pdf`).
 *
 * Use Cases:
 * 1. Providing expert reviewers an instant architecture walkthrough alongside
 *    the live operational Command Center and Reasoning Trace.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import { PitchDeckPdfViewer } from './PitchDeckPdfViewer';

const PIPELINE_STEPS = [
  {
    index: '01.',
    title: 'Multimodal Vernacular Capture',
    detail:
      'Operators upload a photo of the solar inverter LCD, cold-room temperature controller, or mandi crate receipt, or record a voice note in Hindi, Kannada, Marathi, or English.',
    endpoint: 'POST /api/intake/transcribe',
    model: APP_CONFIG.models.audioTranscription,
  },
  {
    index: '02.',
    title: 'Gemini Vision + Strict JSON Extraction',
    detail:
      'Extracts battery % SOC, chamber temperature, ambient heatwave temperature, crop type, tonnage (MT), and outage alerts into a strictly typed JSON schema.',
    endpoint: 'POST /api/intake/extract',
    model: APP_CONFIG.models.visionExtraction,
  },
  {
    index: '03.',
    title: 'Multi-Step Agentic Tool Simulation',
    detail:
      'Autonomous function-calling loop invokes thermal-decay Q10 spoilage physics, 24-hour solar/tariff window arbitrage, and controllable micro-grid power budget validation.',
    endpoint: 'POST /api/orchestrate',
    model: APP_CONFIG.models.multimodalAgent,
  },
  {
    index: '04.',
    title: 'Vernacular Dispatch Cards & WAV Audio Briefing',
    detail:
      'Outputs prioritized step-by-step load-shedding actions, fast Flash-Lite urgency triage, and downloadable 24kHz WAV vernacular voice alerts for rural Android phones.',
    endpoint: 'POST /api/dispatch/audio',
    model: APP_CONFIG.models.vernacularTts,
  },
];

/**
 * Renders the GraminShakti AI architecture blueprint, active Gemini model
 * registry, and embedded 3-slide pitch deck PDF.
 *
 * @returns Architecture overview JSX element.
 */
export function ArchitectureBlueprintView() {
  const pitchDeckUrl = APP_CONFIG.assets.pitchDeckPdfPath;
  const pitchDeckTitle = 'GraminShakti AI — 3-Slide Architecture & Pitch Deck';

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
          System Architecture &amp; Cloud Run Blueprint
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Containerized full-stack Node.js/Express + React TypeScript application with 100% server-side Gemini API calls, deterministic post-harvest physics tools, and zero IoT retrofit requirements.
        </p>
      </div>

      {/* 4-Step Pipeline Grid */}
      <section aria-label="4-Step Real-Time Gemini Execution Loop">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {PIPELINE_STEPS.map((step) => (
            <div key={step.index} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-mono font-semibold text-orange-700">
                  {step.index}
                </p>
                <h2 className="text-base font-semibold text-slate-950">
                  {step.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {step.detail}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-500 space-y-0.5">
                <p className="text-slate-900 font-medium">{step.model}</p>
                <p>{step.endpoint}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Centralized Model & Tool Registry + Impact Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-950">
              Active Server-Side Gemini Model Stack
            </h2>
            <p className="text-xs text-slate-500">
              All models centralized in src/config/appConfig.ts and audited via console.info with inline data stripped.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2 pr-3">Capability</th>
                  <th className="py-2 px-3">Model ID</th>
                  <th className="py-2 pl-3">Role in Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Calibrated Routing &amp; Safety Gate</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.decisionsGate}</td>
                  <td className="py-2.5 pl-3 text-slate-600">v1beta Decisions API (noul, choice, score) · 0 output tokens</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Multimodal Vision &amp; Agent</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.multimodalAgent}</td>
                  <td className="py-2.5 pl-3 text-slate-600">Meter OCR JSON schema + 3-tool function-calling loop</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Fast Telemetry Triage</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.fastTelemetryTriage}</td>
                  <td className="py-2.5 pl-3 text-slate-600">Sub-second risk classification &amp; vernacular alerts</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Vernacular Audio Alerts</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.vernacularTts}</td>
                  <td className="py-2.5 pl-3 text-slate-600">24 kHz mono WAV briefings in Hindi, Kannada, Marathi, English</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Voice Note Transcription</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.audioTranscription}</td>
                  <td className="py-2.5 pl-3 text-slate-600">Transcribes recorded FPO operator field audio</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Google Search Grounding</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.searchGrounding}</td>
                  <td className="py-2.5 pl-3 text-slate-600">Live APMC mandi rates, heatwave alerts, and feeder news with citations</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Multi-Turn FPO Advisor Chat</td>
                  <td className="py-2.5 px-3 font-mono text-teal-800">{APP_CONFIG.models.chatGeneral} / {APP_CONFIG.models.chatFast}</td>
                  <td className="py-2.5 pl-3 text-slate-600">Stateful multi-turn operational Q&amp;A with live site telemetry context</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Rural Cold-Chain &amp; Micro-Grid Impact
          </h2>
          <dl className="divide-y divide-slate-800 text-xs">
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-slate-400">Cold-Room Outage Holdover</dt>
              <dd className="font-mono font-semibold text-teal-300 tabular-nums">+4 to 6 hrs</dd>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-slate-400">Diesel Generator Runtime Cut</dt>
              <dd className="font-mono font-semibold text-orange-300 tabular-nums">Up to 25%+</dd>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-slate-400">Target FPO Addressable Base</dt>
              <dd className="font-mono font-semibold text-white tabular-nums">10,000+ FPOs</dd>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-slate-400">Hardware Retrofit Cost</dt>
              <dd className="font-mono font-semibold text-white tabular-nums">₹0 (Photo + Voice)</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Zero-Dependency High-DPI 3-Slide Pitch Deck Viewer (immune to iframe PDF blocking and pdfjs ES2025 incompatibilities) */}
      <PitchDeckPdfViewer
        slides={APP_CONFIG.assets.pitchDeckSlides}
        pdfUrl={pitchDeckUrl}
        title={pitchDeckTitle}
        subtitle="GraminShakti AI Architecture & Pitch Reference Deck"
      />
    </div>
  );
}
