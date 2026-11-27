/**
 * ============================================================================
 * FEATURE: Operator, Manager & Customer Self-Explanatory Guide Content Catalog
 * ============================================================================
 * Defines all structured, role-tailored walkthrough video chapters, illustrated
 * step-by-step visual reference guides, and effective-usage playbooks for
 * GraminShakti AI from the perspective of:
 *   1. Cold-Room Operators (shift floor staff logging meters & running pre-cool)
 *   2. FPO Managers (approving dispatches, battery maintenance & PDF audits)
 *   3. Farmers & Mandi Customers (harvest shelf-life, APMC routes & savings)
 *
 * Kept intentionally free of binary image imports so deterministic unit tests
 * (`node:test`) can validate all chapters, cue timelines, role filters, and
 * clip builder rules in milliseconds.
 *
 * Use Cases:
 * 1. Driving the interactive self-explanatory animated video walkthrough player.
 * 2. Filtering visual reference guides and best-practice checklists by user role.
 * 3. Validating user inputs in the Field Training Photo-to-Clip Builder.
 * ============================================================================
 */

import { APP_CONFIG } from '../config/appConfig';
import type {
  ClipAspectRatio,
  GuideAudienceRole,
  RoleBestPracticePlaybook,
  VisualReferenceGuide,
  WalkthroughChapter,
  WalkthroughStepCue,
} from '../types/graminshakti';
import { logFunctionCall } from './logger';

export const WALKTHROUGH_CHAPTERS: ReadonlyArray<WalkthroughChapter> = [
  {
    id: 'ch-how-it-works',
    chapterNumber: 1,
    title: 'How GraminShakti AI Works (End-to-End 4-Step Loop)',
    audienceLabel: 'All Users · Operators · FPO Managers · Farmers',
    roles: ['operator', 'manager', 'customer'],
    durationSec: 20,
    imageKey: 'thermal_microgrid',
    targetTab: 'command',
    targetTabLabel: 'Open Command Center',
    summary:
      'See how GraminShakti AI converts live solar, battery, and cold-room readings into predictive pre-cooling schedules, brownout protection, and vernacular voice briefings.',
    voiceoverScriptEn:
      'Welcome to GraminShakti AI. First, capture your solar battery and cold-room readings using sliders or a smartphone photo. Second, our thermal and solar physics engines forecast crop spoilage risk and battery stress before a feeder cut begins. Third, the AI Decision Gate schedules midday solar pre-cooling and defers heavy irrigation pumps. Finally, operators receive clear step-by-step dispatch cards, vernacular audio briefings, and offline PDF field reports.',
    cues: [
      {
        stepNumber: 1,
        startSec: 0,
        endSec: 5,
        shortTitle: 'Capture Live Site Telemetry',
        caption:
          'Pick an FPO preset, adjust live sliders, or upload a photo of your solar inverter LCD display and mandi crate slip.',
        uiTargetHint: 'Command Center · Telemetry Controls or Intake Tab',
        metricHighlight: 'Battery SOC · Cold-Room °C · Outage Window',
      },
      {
        stepNumber: 2,
        startSec: 5,
        endSec: 10,
        shortTitle: 'Simulate Thermal & Solar Physics',
        caption:
          'Instant deterministic curves show how midday solar pre-cooling extends holdover hours and keeps battery SOC above the 20% safety floor.',
        uiTargetHint: 'Command Center · Thermal Drift & Battery Charts',
        metricHighlight: '+6 to +9 hrs Holdover · 0 Brownouts',
      },
      {
        stepNumber: 3,
        startSec: 10,
        endSec: 15,
        shortTitle: 'Run Calibrated Decision Gate & Agent',
        caption:
          'Click Run Load Agent to score pre-cool urgency, defer 3-phase pumps during outages, and flag human approval whenever community loads are shifted.',
        uiTargetHint: 'Top Bar · Run Load Agent CTA',
        metricHighlight: 'Human-in-the-Loop Approval Gate',
      },
      {
        stepNumber: 4,
        startSec: 15,
        endSec: 20,
        shortTitle: 'Dispatch in Local Language & Export Report',
        caption:
          'Play spoken Hindi, Kannada, or Marathi instructions for shift staff and download a complete offline PDF report with crop shelf-life parameters.',
        uiTargetHint: 'Dispatch Cards · Vernacular TTS & Download Report',
        metricHighlight: 'EN · HI · KN · MR Audio + Offline PDF',
      },
    ],
  },
  {
    id: 'ch-operator-routine',
    chapterNumber: 2,
    title: 'Cold-Room Operator Daily Shift Routine',
    audienceLabel: 'Cold-Room & Micro-Grid Floor Operators',
    roles: ['operator'],
    durationSec: 20,
    imageKey: 'multimodal_intake',
    targetTab: 'intake',
    targetTabLabel: 'Open Multimodal Intake',
    summary:
      'A 3-minute floor routine for operators: snap a photo of the inverter or thermometer, speak a quick note in your own language, apply readings, and follow the pre-cool schedule.',
    voiceoverScriptEn:
      'For cold-room operators starting a shift: open the Intake tab and take a clear photo of your solar inverter display or cold-room thermometer. You can also record a short voice note in Hindi, Kannada, Marathi, or English. Click Extract Telemetry to auto-fill all numbers, then click Apply and Run Load Agent. Follow the numbered dispatch cards to pre-cool during peak solar and keep chamber doors sealed during feeder cuts.',
    cues: [
      {
        stepNumber: 1,
        startSec: 0,
        endSec: 5,
        shortTitle: 'Snap Meter Photo or Load Field Sample',
        caption:
          'Open the Intake tab and upload a smartphone photo of your solar inverter LCD, cold-room controller, or mandi weighbridge slip.',
        uiTargetHint: 'Intake Tab · Photo Upload / Field Capture Samples',
        metricHighlight: 'Auto-reads SOC %, Temp °C & Tonnage',
      },
      {
        stepNumber: 2,
        startSec: 5,
        endSec: 10,
        shortTitle: 'Add Voice Note in Your Local Language',
        caption:
          'Tap Record Voice Note to mention feeder cut announcements or fresh crate arrivals in Hindi, Kannada, Marathi, or English.',
        uiTargetHint: 'Intake Tab · Voice Note Recorder',
        metricHighlight: 'Vernacular Speech-to-Text Extraction',
      },
      {
        stepNumber: 3,
        startSec: 10,
        endSec: 15,
        shortTitle: 'Apply Extracted Readings & Pre-Cool',
        caption:
          'Review extracted numbers, then tap Apply & Run Agent to launch midday solar pre-cooling while respecting the crop chilling-injury floor.',
        uiTargetHint: 'Intake Tab · Apply & Run Load Agent',
        metricHighlight: 'Zero Manual Spreadsheet Typing',
      },
      {
        stepNumber: 4,
        startSec: 15,
        endSec: 20,
        shortTitle: 'Follow Vernacular Audio Dispatch Cards',
        caption:
          'Play the vernacular audio briefing over speaker so gatekeepers and pump operators know exact shutoff and resume times.',
        uiTargetHint: 'Command Center · Vernacular Audio Briefing',
        metricHighlight: 'Clear Time-Windowed Shift Steps',
      },
    ],
  },
  {
    id: 'ch-manager-playbook',
    chapterNumber: 3,
    title: 'FPO Manager Playbook: Decisions, Battery Alerts & PDF Reports',
    audienceLabel: 'FPO Managers & Micro-Grid Supervisors',
    roles: ['manager'],
    durationSec: 20,
    imageKey: 'command_center',
    targetTab: 'command',
    targetTabLabel: 'Open Command Center',
    summary:
      'How FPO managers verify human-in-the-loop dispatch approvals, respond to 15-day battery maintenance alerts, compare diesel vs. solar savings, and archive offline PDF reports.',
    voiceoverScriptEn:
      'FPO managers can supervise energy, battery health, and crop safety from one screen. Watch the top of the Command Center for automated 15-day battery maintenance banners and click Schedule Technician Visit to book a certified regional squad. Review the Calibrated Decision Gate before approving irrigation deferrals, inspect Diesel versus Solar savings across monthly and annual horizons, and click Download Report for an audit-ready PDF.',
    cues: [
      {
        stepNumber: 1,
        startSec: 0,
        endSec: 5,
        shortTitle: 'Monitor Automated 15-Day Battery Alerts',
        caption:
          'When heavy cycling or <20% SOC breaches predict service within 15 days, a warning banner triggers automatically with a Schedule Technician Visit link.',
        uiTargetHint: 'Command Center · Top Maintenance Alert Banner',
        metricHighlight: '15-Day Automated Alert + .ics Booking',
      },
      {
        stepNumber: 2,
        startSec: 5,
        endSec: 10,
        shortTitle: 'Review & Sign Off on Decision Gate',
        caption:
          'Inspect calibrated pre-cool probabilities and spoilage risk scores before clicking Approve & Dispatch Plan or Hold for Manual Review.',
        uiTargetHint: 'Command Center · Calibrated Decisions Gate',
        metricHighlight: 'Auditable Human-in-the-Loop Control',
      },
      {
        stepNumber: 3,
        startSec: 10,
        endSec: 15,
        shortTitle: 'Compare Diesel vs. Solar-Grid Savings',
        caption:
          'Toggle Per Day, 30-Day Monthly, and 12-Month Annual tabs to quantify fuel rupees, DG upkeep, peak tariff, and CO2 avoided.',
        uiTargetHint: 'Dispatch Panel · Projected FPO Savings Table',
        metricHighlight: 'Daily · Monthly · Annual INR Savings',
      },
      {
        stepNumber: 4,
        startSec: 15,
        endSec: 20,
        shortTitle: 'Export Offline PDF Report with Shelf-Life AI',
        caption:
          'Click Download Report to generate a print-ready A4 PDF with battery degradation charts, crop shelf-life parameters, and live AI recommendations.',
        uiTargetHint: 'Command Center Header · Download Report',
        metricHighlight: 'Shareable Offline FPO Board Report',
      },
    ],
  },
  {
    id: 'ch-customer-value',
    chapterNumber: 4,
    title: 'Farmer & Mandi Customer Guide: Shelf-Life & APMC Routing',
    audienceLabel: 'Member Farmers · Mandi Buyers · Cold-Chain Customers',
    roles: ['customer'],
    durationSec: 20,
    imageKey: 'mandi_dispatch',
    targetTab: 'map',
    targetTabLabel: 'Open Mandi Map',
    summary:
      'How farmers and cold-chain customers protect harvest freshness, inspect 3D facility cooling live, check regional mandi prices, and plan cold-truck transit routes.',
    voiceoverScriptEn:
      'For member farmers and mandi buyers, GraminShakti AI protects harvest grade and farm-gate income. Check the Command Center to see crop-specific temperature targets and rupees of spoilage prevented. Open the Mandi Map tab to locate nearby APMC market yards and commercial cold storages with live transit times, and explore the 3D Micro-Grid twin to visualize real-time cold-room and solar status.',
    cues: [
      {
        stepNumber: 1,
        startSec: 0,
        endSec: 5,
        shortTitle: 'Verify Crop-Safe Storage Guardrails',
        caption:
          'Every crop enforces its biological chilling-injury floor and target humidity so tomatoes, bananas, grapes, and okra stay Grade-A without chilling damage.',
        uiTargetHint: 'Command Center · Crop Selector & PDF Shelf-Life Table',
        metricHighlight: '6 Indian Crops · Chilling-Injury Safe',
      },
      {
        stepNumber: 2,
        startSec: 5,
        endSec: 10,
        shortTitle: 'Check Live Mandi Prices & Heatwave Alerts',
        caption:
          'Run the Live Mandi & Weather Advisory to view real-time regional APMC prices and heatwave warnings backed by verified web sources.',
        uiTargetHint: 'Command Center · Live Mandi & Weather Advisory',
        metricHighlight: 'Live Web-Grounded APMC & IMD Context',
      },
      {
        stepNumber: 3,
        startSec: 10,
        endSec: 15,
        shortTitle: 'Find Nearby APMC Mandis & Cold-Truck Routes',
        caption:
          'Use the Mandi Map to discover surrounding APMC yards and backup cold storages and calculate exact refrigerated van distance and travel duration.',
        uiTargetHint: 'Mandi Map Tab · Places & Route Planner',
        metricHighlight: 'Live Google Maps APMC Routing',
      },
      {
        stepNumber: 4,
        startSec: 15,
        endSec: 20,
        shortTitle: 'Inspect Facility Health in 3D & Ask FPO Advisor',
        caption:
          'Open the 3D Micro-Grid digital twin to inspect chamber fans and solar flow visually, or ask the FPO Advisor drawer any question in your language.',
        uiTargetHint: '3D Micro-Grid Tab · Floating Ask FPO Advisor',
        metricHighlight: 'Visual 3D Twin + Multilingual Q&A',
      },
    ],
  },
];

export const VISUAL_REFERENCE_GUIDES: ReadonlyArray<VisualReferenceGuide> = [
  {
    id: 'guide-command-center',
    stepIndex: '01',
    title: 'Command Center: Live Monitoring, Alerts & Offline PDF Reports',
    subtitle: 'Monitor solar battery SOC, cold-room drift, automated 15-day battery warnings, and export field reports.',
    roles: ['manager', 'operator'],
    audienceSummary: 'FPO Managers & Shift Supervisors',
    imageKey: 'command_center',
    targetTab: 'command',
    ctaLabel: 'Open Command Center',
    steps: [
      {
        action: 'Select FPO Preset or Adjust Sliders',
        detail:
          'Choose Nashik, Mandya, or Solapur presets—or slide Battery SOC, Cold-Room Temp, Ambient Heatwave, and Outage Hours to match your live site conditions.',
      },
      {
        action: 'Act on Automated 15-Day Battery Warnings',
        detail:
          'If deep discharges push predicted maintenance within 15 days, click Schedule Technician Visit in the top warning banner to book a regional BMS squad and export a .ics invite.',
      },
      {
        action: 'Approve Dispatch & Download Offline PDF',
        detail:
          'Click Run Load Agent, sign off in the Calibrated Decision Gate, and click Download Report for a print-ready A4 report with shelf-life targets and battery health charts.',
      },
    ],
    proTip:
      'Switch the Projected FPO Savings table between Per Day, 30-Day Monthly, and 12-Month Annual before sharing board updates with cooperative members.',
  },
  {
    id: 'guide-multimodal-intake',
    stepIndex: '02',
    title: 'Multimodal Field Intake: Photo & Voice Telemetry Logging',
    subtitle: 'Skip manual keypad entry by photographing solar inverters, digital thermostats, or mandi weighbridge slips.',
    roles: ['operator'],
    audienceSummary: 'Cold-Room & Micro-Grid Floor Operators',
    imageKey: 'multimodal_intake',
    targetTab: 'intake',
    ctaLabel: 'Open Intake Tool',
    steps: [
      {
        action: 'Upload Meter Photo or Select Sample Capture',
        detail:
          'Snap a photo of your inverter LCD or cold-room controller (or test with a built-in field capture sample) directly from a phone or tablet.',
      },
      {
        action: 'Record a Vernacular Voice Note',
        detail:
          'Speak naturally in Hindi, Kannada, Marathi, or English about new harvest arrivals or DISCOM feeder outage notices.',
      },
      {
        action: 'Extract & Apply Directly to Command Center',
        detail:
          'Click Extract Structured Telemetry to inspect parsed values and confidence score, then click Apply & Run Load Agent in one tap.',
      },
    ],
    proTip:
      'Take inverter photos straight-on with glare minimized so SOC percentage and kW load figures extract with 90%+ confidence.',
  },
  {
    id: 'guide-thermal-microgrid',
    stepIndex: '03',
    title: 'Solar Pre-Cooling, Load Deferral & 3D Micro-Grid Twin',
    subtitle: 'Understand how midday solar thermal storage protects produce during feeder cuts without burning diesel.',
    roles: ['operator', 'manager', 'customer'],
    audienceSummary: 'Operators · FPO Managers · Technical Reviewers',
    imageKey: 'thermal_microgrid',
    targetTab: 'twin3d',
    ctaLabel: 'Explore 3D Micro-Grid',
    steps: [
      {
        action: 'Pre-Cool Using Midday Solar Surplus',
        detail:
          'Between 11:00 and 14:00, excess rooftop PV drives the compressor down to the safe pre-cool setpoint—storing cold energy inside the produce mass before the grid cut.',
      },
      {
        action: 'Defer Heavy Non-Critical Loads During Outage',
        detail:
          'The scheduler automatically defers 3-phase irrigation pumps and village grain mills out of the outage window so the LiFePO4 battery stays above 20% SOC.',
      },
      {
        action: 'Inspect Energy Flows in the 3D Digital Twin',
        detail:
          'Open the 3D Micro-Grid tab to switch camera angles, inspect active vs. deferred power conduits, and toggle the cutaway roof to view chamber cooling fans.',
      },
    ],
    proTip:
      'Keeping battery depth-of-discharge shallower during heatwaves extends LiFePO4 pack maintenance intervals by 12–24+ months.',
  },
  {
    id: 'guide-mandi-dispatch',
    stepIndex: '04',
    title: 'Mandi Routing, Vernacular Audio & Shelf-Life Protection',
    subtitle: 'Deliver fresher Grade-A harvests to nearby APMC markets while sharing clear instructions in local languages.',
    roles: ['customer', 'manager'],
    audienceSummary: 'Member Farmers · Mandi Buyers · Dispatch Coordinators',
    imageKey: 'mandi_dispatch',
    targetTab: 'map',
    ctaLabel: 'Open Mandi Map',
    steps: [
      {
        action: 'Discover Verified APMC Mandis & Cold Hubs',
        detail:
          'Open the Mandi Map tab to search real-world APMC market yards and backup cold storages around Nashik, Mandya, or Solapur.',
      },
      {
        action: 'Plan Refrigerated Transit Routes',
        detail:
          'Select any market pin to compute driving distance and transit duration so cold-chain vans depart before peak afternoon heat.',
      },
      {
        action: 'Share Audio Briefings & Ask the FPO Advisor',
        detail:
          'Generate spoken Hindi, Kannada, or Marathi shift briefings for loading crews and use the floating Ask FPO Advisor drawer for instant crop storage guidance.',
      },
    ],
    proTip:
      'Keep cold-room doors sealed (0 openings) throughout scheduled feeder cuts—each 2-minute door opening during a 42°C heatwave erases up to 25 minutes of thermal holdover.',
  },
];

export const ROLE_BEST_PRACTICE_PLAYBOOKS: ReadonlyArray<RoleBestPracticePlaybook> = [
  {
    role: 'operator',
    roleTitle: 'Cold-Room Operator',
    personaSubtitle: 'Floor technician managing chamber doors, inverters & pumps',
    whenToUse: 'At shift start (09:00), on fresh crate arrival, and 2 hours before any DISCOM feeder cut.',
    checklist: [
      'Capture inverter LCD and cold-room temperature via Multimodal Intake (photo or voice note).',
      'Trigger midday solar pre-cool window without breaching the crop chilling-injury floor.',
      'Play the Hindi, Kannada, or Marathi audio briefing for pump and mill staff before cutover.',
      'Seal cold-room doors throughout the outage window to preserve thermal holdover.',
    ],
    outcomeMetric: '+6 to +9 hrs outage holdover without manual calculations',
  },
  {
    role: 'manager',
    roleTitle: 'FPO Manager',
    personaSubtitle: 'Cooperative supervisor overseeing costs, approvals & asset health',
    whenToUse: 'Daily pre-dispatch sign-off, weekly battery health review, and monthly cooperative reporting.',
    checklist: [
      'Watch for the automated 15-day battery maintenance banner and book a regional BMS technician visit early.',
      'Review Calibrated Decision Gate probabilities before approving irrigation or grain-mill deferrals.',
      'Audit Diesel vs. Solar-Grid savings across daily, monthly, and annual tabs.',
      'Click Download Report to archive offline A4 PDF snapshots with shelf-life targets and AI guidance.',
    ],
    outcomeMetric: 'Up to 100% diesel reduction & 12–24+ mos longer battery life',
  },
  {
    role: 'customer',
    roleTitle: 'Farmer & Mandi Customer',
    personaSubtitle: 'Produce owners & APMC buyers tracking freshness and dispatch timing',
    whenToUse: 'Before bringing harvested crates to storage and when scheduling APMC market dispatch.',
    checklist: [
      'Verify crop-specific optimal temperature, chilling floor, and target humidity for your harvest lot.',
      'Check Live Mandi & Weather Advisory for same-day APMC price signals and heatwave alerts.',
      'Use Mandi Map to compare transit distance and travel time to nearby APMC yards.',
      'Inspect the 3D Micro-Grid view or ask the FPO Advisor how long your crates remain Grade-A.',
    ],
    outcomeMetric: 'Higher Grade-A mandi yield & measurable INR spoilage prevented',
  },
];

/**
 * Filters visual reference guides by the selected audience role.
 *
 * @param role - Active role filter (`all`, `operator`, `manager`, or `customer`).
 * @returns Filtered list of visual reference guides.
 */
export function filterGuidesByRole(
  role: GuideAudienceRole
): VisualReferenceGuide[] {
  logFunctionCall('filterGuidesByRole', { role });
  if (role === 'all') {
    return [...VISUAL_REFERENCE_GUIDES];
  }
  return VISUAL_REFERENCE_GUIDES.filter((guide) => guide.roles.includes(role));
}

/**
 * Filters walkthrough video chapters by the selected audience role, always
 * falling back to all chapters if a role has no isolated subset.
 *
 * @param role - Active audience role filter.
 * @returns Ordered list of matching walkthrough chapters.
 */
export function filterWalkthroughChaptersByRole(
  role: GuideAudienceRole
): WalkthroughChapter[] {
  logFunctionCall('filterWalkthroughChaptersByRole', { role });
  if (role === 'all') {
    return [...WALKTHROUGH_CHAPTERS];
  }
  const matched = WALKTHROUGH_CHAPTERS.filter((ch) => ch.roles.includes(role));
  return matched.length > 0 ? matched : [...WALKTHROUGH_CHAPTERS];
}

/**
 * Resolves the active timed step cue for a walkthrough chapter at a given
 * playback timestamp in seconds.
 *
 * @param chapter - Active walkthrough chapter.
 * @param elapsedSec - Current playback position in seconds.
 * @returns Matching `WalkthroughStepCue`.
 */
export function getActiveCueForTime(
  chapter: WalkthroughChapter,
  elapsedSec: number
): WalkthroughStepCue {
  const clamped = Math.max(0, Math.min(chapter.durationSec, elapsedSec));
  const match = chapter.cues.find(
    (cue) => clamped >= cue.startSec && clamped < cue.endSec
  );
  return match ?? chapter.cues[chapter.cues.length - 1];
}

/**
 * Formats seconds into a crisp `MM:SS` playback timestamp.
 *
 * @param totalSeconds - Playback time in seconds.
 * @returns Zero-padded `MM:SS` label.
 */
export function formatSecondsToClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Validates input parameters for the browser-native Photo-to-Clip Field
 * Explainer Builder before rendering or exporting a `.webm` clip.
 *
 * @param params - Headline, caption, aspect ratio, and image availability.
 * @returns Validation object with per-field error strings when invalid.
 */
export function validatePhotoClipBuilderInput(params: {
  title: string;
  caption: string;
  aspectRatio: ClipAspectRatio;
  hasImage: boolean;
}): {
  valid: boolean;
  errors: Partial<Record<'title' | 'caption' | 'aspectRatio' | 'image', string>>;
} {
  const errors: Partial<Record<'title' | 'caption' | 'aspectRatio' | 'image', string>> =
    {};

  if (!params.hasImage) {
    errors.image = 'Upload a site photo or select one of the reference visuals first.';
  }
  if (params.title.trim().length < 3) {
    errors.title = 'Enter a short clip headline (at least 3 characters).';
  }
  if (params.caption.trim().length < 8) {
    errors.caption =
      'Enter an operator instruction or explanation (at least 8 characters).';
  }
  if (!(params.aspectRatio in APP_CONFIG.operatorGuide.aspectRatios)) {
    errors.aspectRatio = 'Aspect ratio must be 16:9 or 9:16.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates an uploaded image file's MIME type and byte size against the
 * centralized `APP_CONFIG.operatorGuide` limits.
 *
 * @param mimeType - Browser File `type` string.
 * @param sizeBytes - File byte length.
 * @returns Error message string if invalid, or `null` if valid.
 */
export function validateUploadedGuidePhoto(
  mimeType: string,
  sizeBytes: number
): string | null {
  if (!APP_CONFIG.operatorGuide.allowedPhotoMimeTypes.includes(mimeType)) {
    return 'Please upload a JPEG, PNG, or WebP photo.';
  }
  if (sizeBytes <= 0 || sizeBytes > APP_CONFIG.operatorGuide.maxPhotoUploadBytes) {
    return 'Photo must be smaller than 8 MB.';
  }
  return null;
}
