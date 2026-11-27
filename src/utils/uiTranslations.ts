/**
 * ============================================================================
 * FEATURE: Complete Full-Page Multilingual Localization Dictionary (i18n)
 * ============================================================================
 * Provides comprehensive, plain-language UI translations across all four
 * supported Indian operator & farmer languages:
 *   - `en`: English
 *   - `hi`: हिन्दी (Hindi)
 *   - `kn`: ಕನ್ನಡ (Kannada)
 *   - `mr`: मराठी (Marathi)
 *
 * Switching the active language updates EVERY visible screen across the entire
 * GraminShakti AI application—Top Navigation Bar, Command Center hero, inline
 * Quick-Start Walkthrough Video, Live Site Controls, KPI Impact Strip, Thermal
 * & Solar/Battery Charts, Automated Maintenance Alert, Decision Gate, Dispatch
 * Cards, Audio Briefing, Diesel vs. Solar Savings Table, Live Mandi Advisory,
 * User Guide, Mandi Map, 3D Micro-Grid HUD, Multimodal Intake, FPO Support
 * Agent (Chat + Live Voice), and Footer.
 *
 * Use Cases:
 * 1. Instant full-page translation with zero reload when an operator taps
 *    English / हिन्दी / ಕನ್ನಡ / मराठी or speaks a Live Voice language command.
 * 2. Unit-tested key parity ensuring no language ever drops to blank labels.
 * ============================================================================
 */

import type {
  GuideAudienceRole,
  SupportedLanguage,
  WorkspaceTab,
} from '../types/graminshakti';
import { logFunctionCall } from './logger';

export interface UiCopy {
  brandName: string;
  nav: Record<WorkspaceTab, string>;
  actions: {
    runLoadAgent: string;
    runningAgent: string;
    downloadReport: string;
    generatingReport: string;
    quickRiskCheck: string;
    checkingRisk: string;
    runDecisionGate: string;
    scoringGate: string;
    runLoadAgentNow: string;
    approveDispatch: string;
    approvedForDispatch: string;
    holdManualReview: string;
    generateAudioPrefix: string;
    synthesizingAudio: string;
    downloadWav: string;
    fetchLiveAdvisory: string;
    searchingWeb: string;
    scheduleTechnician: string;
    rescheduleTechnician: string;
    viewDegradation: string;
    downloadIcs: string;
    emailDispatch: string;
  };
  commandCenter: {
    title: string;
    subtitle: string;
    languageLabel: string;
    reportReadyPrefix: string;
    liveVoiceCommandPrefix: string;
  };
  videoIntro: {
    heading: string;
    subheading: string;
    openFullGuide: string;
    hideVideo: string;
    watchVideo: string;
    playWalkthrough: string;
    play: string;
    pause: string;
    voice: string;
    chapters: Record<
      string,
      {
        shortTab: string;
        title: string;
        summary: string;
        steps: Array<{ title: string; caption: string }>;
      }
    >;
  };
  controls: {
    sectionTitle: string;
    presetsLabel: string;
    scheduledCutLabel: string;
    presetNames: Record<string, string>;
    batterySoc: string;
    batteryMin: string;
    batteryMax: string;
    coldRoomTemp: string;
    optimalLabel: string;
    criticalLabel: string;
    ambientHeat: string;
    mildLabel: string;
    severeLabel: string;
    storedCrop: string;
    farmGateLabel: string;
    mandiLoad: string;
    feederCutStart: string;
    outageDuration: string;
    irrigationPump: string;
    idleLabel: string;
    threePhaseLabel: string;
    hrsUnit: string;
    hrUnit: string;
    mtUnit: string;
    kwhBank: string;
    kwpSolar: string;
    dieselLabel: string;
  };
  kpis: {
    holdoverGain: string;
    spoilageHorizon: string;
    cropValueProtected: string;
    savedLabel: string;
    lossLabel: string;
    dieselAvoided: string;
    fuelLabel: string;
    tariffLabel: string;
    batteryFloor: string;
    vsBase: string;
    riskLabel: string;
    brownoutPrevented: string;
    reserveTight: string;
  };
  charts: {
    thermalTitle: string;
    preCoolTarget: string;
    criticalTemp: string;
    preCooledLegend: string;
    baselineLegend: string;
    thermalHint: string;
    hoverInspect: string;
    solarTitle: string;
    preCoolWindow: string;
    reserveFloor: string;
    optimizedSoc: string;
    baseSoc: string;
    wearTrend: string;
    solarHint: string;
    peakAvoided: string;
    degradationTitle: string;
    degradationSub: string;
    loadShiftedSoh: string;
    unshiftedSoh: string;
    maintThreshold: string;
    unshiftedDue: string;
    shiftedDue: string;
    monthlyFade: string;
    recommendedAction: string;
    degradationHint: string;
    hoverTrend: string;
    healthyHorizon: string;
    planService: string;
    serviceSoon: string;
    urgentService: string;
    serviceIntervalGained: string;
    triggerFloor: string;
  };
  maintenanceBanner: {
    criticalTitle: string;
    warningTitle: string;
    dueBy: string;
    bodySuffix: string;
    scheduledTitle: string;
    minSoc: string;
    dailyDod: string;
    thresholdBreaches: string;
  };
  decisionGate: {
    title: string;
    subtitleIdle: string;
    emptyBody: string;
    immediatePreCool: string;
    calibratedRoute: string;
    spoilageRisk: string;
    operatorSignOff: string;
    triggered: string;
    standby: string;
    approvalRequired: string;
    safeAuto: string;
    routeProbTitle: string;
    hitlControl: string;
    statusLabel: string;
  };
  dispatch: {
    planTitle: string;
    planSubtitleIdle: string;
    runningMessage: string;
    emptyTitle: string;
    emptyBodyPrefix: string;
    expectedImpact: string;
    audioTitle: string;
    audioSubtitle: string;
    powerBudgetTitle: string;
    availableLabel: string;
    demandLabel: string;
    marginLabel: string;
    colFeederLoad: string;
    colKw: string;
    colAction: string;
    colWindow: string;
  };
  savingsTable: {
    title: string;
    feederCut: string;
    perDay: string;
    monthly: string;
    annual: string;
    totalSavings: string;
    totalReductionSuffix: string;
    directEnergySavings: string;
    directEnergySub: string;
    dieselCarbonAvoided: string;
    co2PreventedSuffix: string;
    colMetric: string;
    colDieselBaseline: string;
    colOptimizedSolar: string;
    colProjectedSavings: string;
    subtotalEnergy: string;
    totalImpact: string;
    netReduction: string;
  };
  advisory: {
    title: string;
    subtitleIdle: string;
    emptyBodyPrefix: string;
    emptyBodySuffix: string;
    verifiedSources: string;
  };
  guide: {
    pageTitle: string;
    pageSubtitle: string;
    filterLabel: string;
    roles: Record<GuideAudienceRole, string>;
    visualSectionTitle: string;
    visualSectionSubtitle: string;
    playbooksTitle: string;
    playbooksSubtitle: string;
    tryThisNow: string;
  };
  map: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    searchButton: string;
    discoveredTitle: string;
    transitTitle: string;
    transitButton: string;
  };
  twin3d: {
    title: string;
    cutawayOn: string;
    cutawayOff: string;
    hideDock: string;
    showControls: string;
    hourLabel: string;
    presets: {
      overview: string;
      coldroom: string;
      solar: string;
      battery: string;
      loads: string;
    };
  };
  intake: {
    pageTitle: string;
    pageSubtitle: string;
    photoStepTitle: string;
    uploadPhoto: string;
    samplePhotosLabel: string;
    voiceStepTitle: string;
    recordVoice: string;
    stopRecording: string;
    insertSampleNote: string;
    extractButton: string;
    extractingButton: string;
    applyAndRun: string;
    outputTitle: string;
  };
  supportAgent: {
    fabLabel: string;
    fabSubLabel: string;
    fabLiveActive: string;
    drawerTitle: string;
    textChatTab: string;
    liveVoiceTab: string;
    modelLabel: string;
    googleSearch: string;
    chatIntroPrefix: string;
    chatIntroSuffix: string;
    suggestedQuestions: string;
    chatPlaceholder: string;
    voiceTitleIdle: string;
    voiceTitleConnecting: string;
    voiceTitleListening: string;
    voiceTitleSpeaking: string;
    voiceTitleReady: string;
    startVoiceBtn: string;
    muteMic: string;
    unmuteMic: string;
    endCall: string;
    voiceIntro: string;
    supportedCommandsTitle: string;
    tapOrSpeak: string;
    speakAfterStart: string;
    voiceInputPlaceholderConnected: string;
    voiceInputPlaceholderIdle: string;
    commandExecutedTitle: string;
    suggestedVoiceCommands: string[];
  };
  regionalPerformance: {
    title: string;
    subtitle: string;
    connectedSitesSuffix: string;
    liveSyncedNote: string;
    tabEfficiency: string;
    tabHourly: string;
    tabSavings: string;
    compareSitesLabel: string;
    compareAllBtn: string;
    kpiFleetEfficiency: string;
    kpiTargetPrefix: string;
    kpiTopSitePrefix: string;
    kpiCombinedSolar: string;
    kpiCapacityFactorSuffix: string;
    kpiDailySavings: string;
    kpiSpoilageProtectedPrefix: string;
    kpiDieselCo2: string;
    kpiCo2AvoidedSuffix: string;
    chartEfficiencyHeading: string;
    chartEfficiencySub: string;
    chartHourlyHeading: string;
    chartHourlySub: string;
    chartSavingsHeading: string;
    chartSavingsSub: string;
    seriesEfficiency: string;
    seriesSolarUtil: string;
    seriesBatteryFloor: string;
    seriesFleetSolarKw: string;
    seriesFleetLoadKw: string;
    seriesAvgSocPct: string;
    seriesDailySavingsInr: string;
    seriesDieselLiters: string;
    targetBenchmarkLabel: string;
    headToHeadTitle: string;
    headToHeadSub: string;
    siteALabel: string;
    siteBLabel: string;
    deltaEfficiency: string;
    deltaSolarUtil: string;
    deltaBatteryFloor: string;
    deltaDailySavings: string;
    deltaHoldover: string;
    switchToSiteBtn: string;
    activeSiteTag: string;
    tableTitle: string;
    colSite: string;
    colCrop: string;
    colEfficiency: string;
    colSolarOutput: string;
    colBatteryFloor: string;
    colDailySavings: string;
    colAction: string;
    inspectSiteBtn: string;
    currentlyActiveLabel: string;
  };
  footer: {
    left: string;
    right: string;
  };
}

const EN_COPY: UiCopy = {
  brandName: 'GraminShakti AI',
  nav: {
    command: 'Command Center',
    guide: 'User Guide',
    map: 'Mandi Map',
    twin3d: '3D Micro-Grid',
    intake: 'Field Intake',
  },
  actions: {
    runLoadAgent: 'Run Load Agent',
    runningAgent: 'Running Agent...',
    downloadReport: 'Download Report',
    generatingReport: 'Preparing Report...',
    quickRiskCheck: 'Quick Risk Check',
    checkingRisk: 'Checking...',
    runDecisionGate: 'Check Decision Gate',
    scoringGate: 'Checking...',
    runLoadAgentNow: 'Generate Dispatch Plan',
    approveDispatch: 'Approve & Dispatch',
    approvedForDispatch: 'Approved for Dispatch',
    holdManualReview: 'Hold for Review',
    generateAudioPrefix: 'Play Voice Briefing',
    synthesizingAudio: 'Generating Audio...',
    downloadWav: 'Download WAV',
    fetchLiveAdvisory: 'Fetch Live Advisory',
    searchingWeb: 'Checking Updates...',
    scheduleTechnician: 'Schedule Technician Visit',
    rescheduleTechnician: 'Reschedule Visit',
    viewDegradation: 'View Battery Trend',
    downloadIcs: 'Download .ics',
    emailDispatch: 'Email Copy',
  },
  commandCenter: {
    title: 'Rural Micro-Grid & Cold-Chain Command Center',
    subtitle:
      'Protect fresh harvests and prevent rural grid brownouts with smart solar pre-cooling, hands-free voice commands, and local-language guidance.',
    languageLabel: 'Language',
    reportReadyPrefix: 'Offline PDF report ready',
    liveVoiceCommandPrefix: 'Voice Command',
  },
  videoIntro: {
    heading: 'Quick-Start Walkthrough Video',
    subheading: 'Learn how to protect cold storage, solar batteries & mandi harvests in 60 seconds',
    openFullGuide: 'Open Full User Guide',
    hideVideo: 'Hide Video',
    watchVideo: 'Watch Walkthrough',
    playWalkthrough: 'Play Walkthrough',
    play: 'Play',
    pause: 'Pause',
    voice: 'Voice',
    chapters: {
      'ch-how-it-works': {
        shortTab: '01. How It Works',
        title: 'How GraminShakti AI Works (4-Step Loop)',
        summary:
          'Convert live solar, battery, and cold-room readings into predictive pre-cooling schedules, brownout protection, and local-language audio briefings.',
        steps: [
          {
            title: '01. Capture Live Site Readings',
            caption: 'Pick an FPO preset, tune sliders, or upload a photo of your solar inverter or mandi slip.',
          },
          {
            title: '02. Preview Thermal & Solar Curves',
            caption: 'See immediately how midday solar pre-cooling extends holdover hours and protects battery health.',
          },
          {
            title: '03. Run Smart Load Agent',
            caption: 'Score pre-cool urgency, shift heavy pumps out of outage hours, and review operator sign-off.',
          },
          {
            title: '04. Share Voice Plan & PDF Report',
            caption: 'Play spoken local-language instructions for staff and export a complete offline PDF field report.',
          },
        ],
      },
      'ch-operator-routine': {
        shortTab: '02. Operator Shift',
        title: 'Cold-Room Operator Daily Shift Routine',
        summary:
          'A simple 3-minute floor routine: snap a meter photo, speak a quick note in your own language, apply readings, and follow the pre-cool schedule.',
        steps: [
          {
            title: '01. Snap Meter Photo',
            caption: 'Open Field Intake and upload a photo of your solar inverter LCD or cold-room controller.',
          },
          {
            title: '02. Speak a Quick Note',
            caption: 'Record feeder cut times or fresh crate arrivals in English, Hindi, Kannada, or Marathi.',
          },
          {
            title: '03. Apply Readings & Pre-Cool',
            caption: 'Confirm extracted numbers and start midday solar pre-cooling safely above chilling injury.',
          },
          {
            title: '04. Play Staff Voice Briefing',
            caption: 'Play the audio briefing over speaker so pump and gate staff know exact switch times.',
          },
        ],
      },
      'ch-manager-playbook': {
        shortTab: '03. Manager Playbook',
        title: 'FPO Manager Decisions, Alerts & Savings',
        summary:
          'Approve load-shifting plans, act on 15-day battery alerts, compare diesel vs. solar savings, and export shelf-life reports.',
        steps: [
          {
            title: '01. Check Battery Alerts',
            caption: 'Book a certified BMS technician right from the top alert banner if service is due within 15 days.',
          },
          {
            title: '02. Approve Community Load Shifts',
            caption: 'Review the Decision Gate and approve before pausing village irrigation pumps or grain mills.',
          },
          {
            title: '03. Compare Diesel vs. Solar Savings',
            caption: 'Switch between Per Day, Monthly, and Annual savings to share clear ROI with FPO members.',
          },
          {
            title: '04. Download Offline Field Report',
            caption: 'Export an A4 PDF with harvest shelf-life targets, AI guidance, and battery forecast charts.',
          },
        ],
      },
      'ch-customer-value': {
        shortTab: '04. Farmer & Mandi',
        title: 'Farmer Harvest Protection & Mandi Routes',
        summary:
          'Protect market grade during heatwaves, check live mandi rates, and calculate cold-chain travel times across nearby APMC hubs.',
        steps: [
          {
            title: '01. Check Harvest Shelf-Life',
            caption: 'See exact holdover hours gained and crop value protected in rupees before a feeder cut.',
          },
          {
            title: '02. Explore Nearby Mandi Map',
            caption: 'Locate verified APMC mandis and cold-storage hubs near your district with live Google Maps.',
          },
          {
            title: '03. Check Cold-Chain Transit Time',
            caption: 'Calculate real driving distance and time so produce arrives cool and fresh at market.',
          },
          {
            title: '04. Inspect 3D Micro-Grid Twin',
            caption: 'Explore the interactive 3D solar panels, cold room, battery shed, and village feeders.',
          },
        ],
      },
    },
  },
  controls: {
    sectionTitle: 'Live Site Controls',
    presetsLabel: 'Choose FPO Cold-Storage Site',
    scheduledCutLabel: 'Scheduled Feeder Cut',
    presetNames: {
      'nashik-tomato-fpo': 'Nashik Tomato FPO',
      'mandya-banana-hub': 'Mandya Banana Cold-Store',
      'solapur-grape-grid': 'Solapur Grape Micro-Grid',
    },
    batterySoc: 'Battery Charge Level',
    batteryMin: '15% Low',
    batteryMax: '98% Full',
    coldRoomTemp: 'Cold-Room Temperature',
    optimalLabel: 'Ideal',
    criticalLabel: 'Limit',
    ambientHeat: 'Outdoor Heatwave Temp',
    mildLabel: '24°C Mild',
    severeLabel: '48°C Extreme',
    storedCrop: 'Stored Perishable Crop',
    farmGateLabel: 'Farm-gate value',
    mandiLoad: 'Stored Harvest Load',
    feederCutStart: 'Power Cut Start Time',
    outageDuration: 'Power Cut Duration',
    irrigationPump: 'Irrigation Pump Load',
    idleLabel: '0 kW Off',
    threePhaseLabel: '15 kW Full',
    hrsUnit: 'hrs',
    hrUnit: 'hr',
    mtUnit: 'MT',
    kwhBank: 'kWh Battery',
    kwpSolar: 'kWp Solar',
    dieselLabel: 'Diesel',
  },
  kpis: {
    holdoverGain: 'Extra Cooling Holdover',
    spoilageHorizon: 'Safe storage',
    cropValueProtected: 'Crop Value Protected',
    savedLabel: 'kg saved',
    lossLabel: 'Loss',
    dieselAvoided: 'Diesel Backup Avoided',
    fuelLabel: 'Fuel',
    tariffLabel: 'Tariff',
    batteryFloor: 'Minimum Battery Level',
    vsBase: 'vs baseline',
    riskLabel: 'Risk',
    brownoutPrevented: 'Power Protected',
    reserveTight: 'Reserve Tight',
  },
  charts: {
    thermalTitle: '24-Hour Cold-Room Temperature',
    preCoolTarget: 'Pre-cool target',
    criticalTemp: 'Spoilage limit',
    preCooledLegend: 'Pre-Cooled',
    baselineLegend: 'Without Pre-Cool',
    thermalHint: 'Teal band: Pre-Cool · Red band: Power Cut',
    hoverInspect: 'Hover or tap to inspect hour',
    solarTitle: 'Solar Power & Battery Level (24h)',
    preCoolWindow: 'Best pre-cool window',
    reserveFloor: 'Safety reserve 20%',
    optimizedSoc: 'Smart Plan',
    baseSoc: 'Unshifted',
    wearTrend: 'Wear Trend',
    solarHint: 'Amber area: Solar generation · Dotted line: Battery wear',
    peakAvoided: 'Peak avoided',
    degradationTitle: '36-Month Battery Health & Service Forecast',
    degradationSub: 'Projected battery capacity from daily discharge depth and outdoor heatwave stress.',
    loadShiftedSoh: 'With Smart Shifting',
    unshiftedSoh: 'Unshifted Usage',
    maintThreshold: '80% Service Threshold',
    unshiftedDue: 'Unshifted Service Due',
    shiftedDue: 'Smart-Shifted Service Due',
    monthlyFade: 'Monthly Capacity Fade',
    recommendedAction: 'Recommended Action',
    degradationHint: 'Shaded band: Battery life saved · Rose zone: Service needed (<80%)',
    hoverTrend: 'Hover curve to inspect month',
    healthyHorizon: 'Healthy (>24 mos)',
    planService: 'Plan Service (13–24m)',
    serviceSoon: 'Service Soon (≤12m)',
    urgentService: 'Urgent Service (≤30d)',
    serviceIntervalGained: 'mos extra battery life',
    triggerFloor: 'Service trigger at 80% health',
  },
  maintenanceBanner: {
    criticalTitle: 'Urgent Battery Service Needed Within',
    warningTitle: 'Battery Maintenance Alert — Service Due Within',
    dueBy: 'Service by',
    bodySuffix: 'Schedule a certified battery technician to prevent cold-room shutdowns during outages.',
    scheduledTitle: 'Technician Visit Scheduled',
    minSoc: 'Min Battery',
    dailyDod: 'Daily Discharge',
    thresholdBreaches: 'threshold warnings',
  },
  decisionGate: {
    title: 'Smart Safety Check & Operator Approval',
    subtitleIdle: 'Instant pre-dispatch safety check before shifting community pumps or starting backup power.',
    emptyBody: 'Run the safety check (or click Run Load Agent) to verify pre-cooling urgency, best dispatch route, spoilage risk score, and whether operator approval is required.',
    immediatePreCool: 'Pre-Cool Urgency',
    calibratedRoute: 'Recommended Strategy',
    spoilageRisk: 'Spoilage & Grid Risk',
    operatorSignOff: 'Operator Sign-Off',
    triggered: 'RECOMMENDED',
    standby: 'STANDBY',
    approvalRequired: 'Approval Needed',
    safeAuto: 'Safe to Schedule',
    routeProbTitle: 'Strategy Confidence Breakdown',
    hitlControl: 'Operator Sign-Off Control',
    statusLabel: 'Status',
  },
  dispatch: {
    planTitle: 'Step-by-Step Operator Dispatch Plan',
    planSubtitleIdle: 'Click Run Load Agent to generate simple, prioritized instructions in your chosen language.',
    runningMessage: 'Analyzing cold-room thermal drift, solar generation, and feeder limits...',
    emptyTitle: 'Ready to Generate Your Shift Plan',
    emptyBodyPrefix: 'Tune any live control above or keep this FPO site, then generate step-by-step load-shifting instructions in',
    expectedImpact: 'Expected benefit',
    audioTitle: 'Spoken Local-Language Briefing',
    audioSubtitle: 'Play clear voice instructions over speaker for floor and pump staff',
    powerBudgetTitle: 'Outage Micro-Grid Power Budget',
    availableLabel: 'Available',
    demandLabel: 'Demand',
    marginLabel: 'Safety Margin',
    colFeederLoad: 'Equipment / Feeder',
    colKw: 'kW',
    colAction: 'Action',
    colWindow: 'Time Window',
  },
  savingsTable: {
    title: 'Projected Savings: Diesel Generator vs. Smart Solar-Grid',
    feederCut: 'feeder cut',
    perDay: 'Per Day',
    monthly: '30-Day Monthly',
    annual: '12-Month Annual',
    totalSavings: 'Total Projected FPO Savings',
    totalReductionSuffix: 'lower total operating & spoilage cost',
    directEnergySavings: 'Direct Fuel & Power Savings',
    directEnergySub: 'fuel, generator upkeep & peak tariff',
    dieselCarbonAvoided: 'Diesel & Carbon Avoided',
    co2PreventedSuffix: 'kg CO₂ emissions prevented',
    colMetric: 'Cost & Impact Item',
    colDieselBaseline: 'Diesel Generator',
    colOptimizedSolar: 'Smart Solar-Grid',
    colProjectedSavings: 'FPO Savings',
    subtotalEnergy: 'Subtotal: Direct Energy, Fuel & Tariff',
    totalImpact: 'Total Operating & Spoilage Impact',
    netReduction: 'net reduction',
  },
  advisory: {
    title: 'Live Mandi Prices, Weather & Feeder Updates',
    subtitleIdle: 'Web-verified local weather, APMC mandi spot rates, and rural feeder news',
    emptyBodyPrefix: 'Get live web updates for',
    emptyBodySuffix: 'including heatwave warnings, APMC mandi spot prices, and local solar/feeder alerts.',
    verifiedSources: 'Verified Web Sources',
  },
  guide: {
    pageTitle: 'How GraminShakti AI Works — User & Operator Guide',
    pageSubtitle: 'Interactive walkthrough videos, illustrated field references, and simple shift checklists for operators, FPO managers, and farmers.',
    filterLabel: 'Choose Your Role',
    roles: {
      all: 'All Roles',
      operator: 'Cold-Room Operator',
      manager: 'FPO Manager',
      customer: 'Farmer / Mandi',
    },
    visualSectionTitle: 'Illustrated Step-by-Step Field Workflows',
    visualSectionSubtitle: 'Explore visual guides and jump straight into any live screen.',
    playbooksTitle: 'Role-Based Daily Best Practices',
    playbooksSubtitle: 'Simple checklists designed for busy FPO teams.',
    tryThisNow: 'Try This Now',
  },
  map: {
    pageTitle: 'Nearby APMC Mandis & Cold-Storage Network',
    pageSubtitle: 'Discover verified APMC markets and cold-storage hubs near your district and check cold-chain road transit time.',
    searchPlaceholder: 'Search APMC mandis, cold storages, or solar hubs...',
    searchButton: 'Search Area',
    discoveredTitle: 'Verified Nearby Facilities',
    transitTitle: 'Cold-Chain Transit Time',
    transitButton: 'Transit Time',
  },
  twin3d: {
    title: '3D Solar Micro-Grid Digital Twin',
    cutawayOn: 'Close Roof',
    cutawayOff: 'Inspect Inside Cold Room',
    hideDock: 'Hide Controls',
    showControls: '3D Controls',
    hourLabel: 'Time of Day',
    presets: {
      overview: 'Overview',
      coldroom: 'Cold Room',
      solar: 'Solar Array',
      battery: 'Battery Shed',
      loads: 'Village Loads',
    },
  },
  intake: {
    pageTitle: 'Field Photo & Voice Intake',
    pageSubtitle: 'Upload a photo of your solar inverter, cold-room meter, or mandi slip — or speak a voice note — to auto-fill live site readings.',
    photoStepTitle: '01. Meter or Mandi Slip Photo',
    uploadPhoto: 'Upload Photo',
    samplePhotosLabel: 'Or try a ready-made rural field sample',
    voiceStepTitle: '02. Operator Voice or Text Note',
    recordVoice: 'Record Voice Note',
    stopRecording: 'Stop Recording',
    insertSampleNote: 'Insert Sample Note',
    extractButton: 'Extract Readings',
    extractingButton: 'Reading Photo & Note...',
    applyAndRun: 'Apply Readings & Run Agent',
    outputTitle: 'Extracted Live Telemetry',
  },
  supportAgent: {
    fabLabel: 'FPO Support Agent',
    fabSubLabel: 'Voice & Chat',
    fabLiveActive: 'Live Voice Active',
    drawerTitle: 'FPO Support Agent',
    textChatTab: 'Text Chat',
    liveVoiceTab: 'Live Voice',
    modelLabel: 'Mode',
    googleSearch: 'Live Web Search',
    chatIntroPrefix: 'Ask any question about',
    chatIntroSuffix: 'or switch to Live Voice for hands-free commands.',
    suggestedQuestions: 'Quick Questions',
    chatPlaceholder: 'Ask about load shifting, cooling, or mandi rates...',
    voiceTitleIdle: 'Hands-Free Live Voice Commands',
    voiceTitleConnecting: 'Connecting Live Voice...',
    voiceTitleListening: 'Listening for Voice Commands',
    voiceTitleSpeaking: 'Speaking Reply...',
    voiceTitleReady: 'Live Voice Connected',
    startVoiceBtn: 'Start Live Voice Session',
    muteMic: 'Mute Mic',
    unmuteMic: 'Unmute Mic',
    endCall: 'End',
    voiceIntro:
      'Speak naturally in English, Hindi, Kannada, or Marathi. The assistant replies aloud and runs commands across the app.',
    supportedCommandsTitle: 'Try Saying These Commands',
    tapOrSpeak: 'tap or speak aloud',
    speakAfterStart: 'start session first',
    voiceInputPlaceholderConnected: 'Speak aloud or type a voice command...',
    voiceInputPlaceholderIdle: 'Start Live Voice Session to speak or type commands...',
    commandExecutedTitle: 'Voice Command Executed',
    suggestedVoiceCommands: [
      'Switch to Mandya Banana Cold-Store',
      'Set battery charge to 28 percent',
      'Open the User Guide tab',
      'Run the Load Agent now',
      'Open the 3D Micro-Grid view',
      'Download the FPO PDF report',
    ],
  },
  regionalPerformance: {
    title: 'Regional Performance',
    subtitle:
      'Aggregated energy efficiency, solar utilization, and daily savings across all connected FPO micro-grids.',
    connectedSitesSuffix: 'connected micro-grids',
    liveSyncedNote: 'Live slider updates sync automatically',
    tabEfficiency: 'Efficiency Mix',
    tabHourly: '24h Fleet Load',
    tabSavings: 'Savings & Diesel',
    compareSitesLabel: 'Sites in comparison',
    compareAllBtn: 'Compare All',
    kpiFleetEfficiency: 'Fleet Energy Efficiency',
    kpiTargetPrefix: 'Target',
    kpiTopSitePrefix: 'Top',
    kpiCombinedSolar: 'Combined Solar Output',
    kpiCapacityFactorSuffix: 'fleet solar utilization',
    kpiDailySavings: 'Aggregated Daily Savings',
    kpiSpoilageProtectedPrefix: 'Crop protected',
    kpiDieselCo2: 'Diesel & CO₂ Avoided',
    kpiCo2AvoidedSuffix: 'CO₂ prevented today',
    chartEfficiencyHeading: 'Site-by-Site Energy Efficiency Comparison (%)',
    chartEfficiencySub:
      'Weighted score combining solar capture, diesel avoidance, battery reserve protection, and peak load shedding.',
    chartHourlyHeading: 'Aggregated 24-Hour Fleet Solar vs. Optimized Load',
    chartHourlySub:
      'Combined solar generation (kW), smart-shifted demand (kW), and mean battery state of charge (%) across selected sites.',
    chartSavingsHeading: 'Daily FPO Cost Savings (₹) & Diesel Displaced (L)',
    chartSavingsSub:
      'Direct fuel, peak-tariff, and cold-chain spoilage value preserved per outage day across connected sites.',
    seriesEfficiency: 'Efficiency Score (%)',
    seriesSolarUtil: 'Solar Utilization (%)',
    seriesBatteryFloor: 'Min Battery Floor (%)',
    seriesFleetSolarKw: 'Fleet Solar (kW)',
    seriesFleetLoadKw: 'Optimized Load (kW)',
    seriesAvgSocPct: 'Avg Battery SOC (%)',
    seriesDailySavingsInr: 'Daily Savings (₹)',
    seriesDieselLiters: 'Diesel Avoided (L)',
    targetBenchmarkLabel: '80% Target',
    headToHeadTitle: 'Head-to-Head Site Comparison',
    headToHeadSub: 'Compare any two connected FPO micro-grids directly.',
    siteALabel: 'Primary Site',
    siteBLabel: 'Compare Against',
    deltaEfficiency: 'Energy Efficiency',
    deltaSolarUtil: 'Solar Utilization',
    deltaBatteryFloor: 'Battery Reserve Floor',
    deltaDailySavings: 'Daily FPO Savings',
    deltaHoldover: 'Cooling Holdover Gain',
    switchToSiteBtn: 'Load Site in Command Center',
    activeSiteTag: 'Active Site',
    tableTitle: 'Connected FPO Micro-Grid Breakdown',
    colSite: 'FPO Site & District',
    colCrop: 'Stored Crop',
    colEfficiency: 'Efficiency',
    colSolarOutput: 'Solar Output',
    colBatteryFloor: 'Min SOC',
    colDailySavings: 'Daily Savings',
    colAction: 'Action',
    inspectSiteBtn: 'Inspect Site',
    currentlyActiveLabel: 'Active',
  },
  footer: {
    left: 'GraminShakti AI · Rural Micro-Grid & Cold-Chain Operations',
    right: 'Smart solar pre-cooling, live voice control & local-language dispatch',
  },
};

const HI_COPY: UiCopy = {
  brandName: 'ग्रामीणशक्ति AI',
  nav: {
    command: 'कमांड सेंटर',
    guide: 'उपयोगकर्ता गाइड',
    map: 'मंडी मानचित्र',
    twin3d: '3D माइक्रो-ग्रिड',
    intake: 'फील्ड इनटेक',
  },
  actions: {
    runLoadAgent: 'लोड एजेंट चलाएं',
    runningAgent: 'योजना बन रही है...',
    downloadReport: 'रिपोर्ट डाउनलोड करें',
    generatingReport: 'रिपोर्ट तैयार हो रही है...',
    quickRiskCheck: 'त्वरित जोखिम जांच',
    checkingRisk: 'जांच हो रही है...',
    runDecisionGate: 'सुरक्षा जांच चलाएं',
    scoringGate: 'जांच जारी...',
    runLoadAgentNow: 'डिस्पैच योजना बनाएं',
    approveDispatch: 'स्वीकृत करें और लागू करें',
    approvedForDispatch: 'डिस्पैच स्वीकृत',
    holdManualReview: 'समीक्षा के लिए रोकें',
    generateAudioPrefix: 'हिन्दी ऑडियो चलाएं',
    synthesizingAudio: 'ऑडियो बन रहा है...',
    downloadWav: 'WAV डाउनलोड करें',
    fetchLiveAdvisory: 'ताज़ा मंडी व मौसम जानकारी लें',
    searchingWeb: 'जानकारी खोज रहे हैं...',
    scheduleTechnician: 'टेक्नीशियन विजिट बुक करें',
    rescheduleTechnician: 'विजिट समय बदलें',
    viewDegradation: 'बैटरी स्वास्थ्य देखें',
    downloadIcs: 'कैलेंडर (.ics)',
    emailDispatch: 'ईमेल कॉपी',
  },
  commandCenter: {
    title: 'ग्रामीण माइक्रो-ग्रिड और कोल्ड-चेन कमांड सेंटर',
    subtitle:
      'सोलर प्री-कूलिंग, हैंड्स-फ्री वॉयस कमांड और स्थानीय भाषा में निर्देशों से ताज़ा फसल को खराब होने और बिजली कटौती से बचाएं।',
    languageLabel: 'भाषा चुनें',
    reportReadyPrefix: 'ऑफ़लाइन PDF रिपोर्ट तैयार है',
    liveVoiceCommandPrefix: 'वॉयस कमांड',
  },
  videoIntro: {
    heading: 'त्वरित उपयोग गाइड वीडियो',
    subheading: '60 सेकंड में जानें कि कोल्ड स्टोरेज, सोलर बैटरी और फसल की सुरक्षा कैसे करें',
    openFullGuide: 'पूरी उपयोगकर्ता गाइड खोलें',
    hideVideo: 'वीडियो छुपाएं',
    watchVideo: 'वीडियो देखें',
    playWalkthrough: 'गाइड वीडियो चलाएं',
    play: 'चलाएं',
    pause: 'रोकें',
    voice: 'आवाज़',
    chapters: {
      'ch-how-it-works': {
        shortTab: '01. यह कैसे काम करता है',
        title: 'ग्रामीणशक्ति AI कैसे काम करता है (4 आसान चरण)',
        summary:
          'सोलर, बैटरी और कोल्ड रूम के लाइव आंकड़ों से बिजली कटौती से पहले प्री-कूलिंग योजना और हिन्दी ऑडियो निर्देश तैयार करें।',
        steps: [
          {
            title: '01. साइट की लाइव रीडिंग दर्ज करें',
            caption: 'FPO केंद्र चुनें, स्लाइडर बदलें या सोलर इनवर्टर व मंडी पर्ची की फोटो अपलोड करें।',
          },
          {
            title: '02. तापमान और सोलर ग्राफ देखें',
            caption: 'तुरंत देखें कि दोपहर की सोलर प्री-कूलिंग से ठंडक कितने घंटे अधिक टिकती है और बैटरी सुरक्षित रहती है।',
          },
          {
            title: '03. स्मार्ट लोड एजेंट चलाएं',
            caption: 'बिजली कटौती के समय भारी पंप बंद रखकर कोल्ड रूम और फसल की सुरक्षा योजना तैयार करें।',
          },
          {
            title: '04. ऑडियो निर्देश सुनें व रिपोर्ट लें',
            caption: 'कर्मचारियों के लिए हिन्दी में आवाज़ निर्देश चलाएं और ऑफ़लाइन PDF रिपोर्ट डाउनलोड करें।',
          },
        ],
      },
      'ch-operator-routine': {
        shortTab: '02. ऑपरेटर दिनचर्या',
        title: 'कोल्ड-रूम ऑपरेटर की दैनिक कार्य विधि',
        summary:
          'सिर्फ 3 मिनट की आसान प्रक्रिया: मीटर की फोटो लें, अपनी भाषा में नोट बोलें और प्री-कूलिंग शुरू करें।',
        steps: [
          {
            title: '01. मीटर या पर्ची की फोटो लें',
            caption: 'फील्ड इनटेक टैब खोलें और सोलर इनवर्टर या कोल्ड रूम मीटर की फोटो अपलोड करें।',
          },
          {
            title: '02. अपनी भाषा में वॉयस नोट बोलें',
            caption: 'बिजली कटौती या नई फसल आवक की जानकारी हिन्दी, मराठी, कन्नड़ या अंग्रेज़ी में रिकॉर्ड करें।',
          },
          {
            title: '03. रीडिंग लागू कर प्री-कूलिंग करें',
            caption: 'निकाले गए आंकड़ों की जांच करें और दोपहर की सोलर बिजली से कोल्ड रूम ठंडा करें।',
          },
          {
            title: '04. स्टाफ के लिए ऑडियो चलाएं',
            caption: 'स्पीकर पर हिन्दी ऑडियो चलाएं ताकि पंप और गेट ऑपरेटर को सही समय पता चले।',
          },
        ],
      },
      'ch-manager-playbook': {
        shortTab: '03. प्रबंधक गाइड',
        title: 'FPO प्रबंधक निर्णय, अलर्ट और बचत',
        summary:
          'लोड-शिफ्टिंग की अनुमति दें, 15-दिन के बैटरी अलर्ट पर कार्रवाई करें, डीज़ल बनाम सोलर बचत देखें और रिपोर्ट डाउनलोड करें।',
        steps: [
          {
            title: '01. बैटरी मेंटेनेंस अलर्ट जांचें',
            caption: '15 दिन में सर्विस आवश्यक होने पर ऊपर के बैनर से सीधे टेक्नीशियन विजिट बुक करें।',
          },
          {
            title: '02. लोड शिफ्टिंग की स्वीकृति दें',
            caption: 'सिंचाई पंप या आटा चक्की रोकने से पहले सुरक्षा जांच देखें और अनुमति दें।',
          },
          {
            title: '03. डीज़ल बनाम सोलर बचत तुलना करें',
            caption: 'दैनिक, मासिक और वार्षिक बचत तालिका से FPO समिति को स्पष्ट लाभ दिखाएं।',
          },
          {
            title: '04. ऑफ़लाइन PDF रिपोर्ट डाउनलोड करें',
            caption: 'फसल शेल्फ-लाइफ मानकों और बैटरी स्वास्थ्य चार्ट के साथ प्रिंट-तैयार रिपोर्ट पाएं।',
          },
        ],
      },
      'ch-customer-value': {
        shortTab: '04. किसान और मंडी',
        title: 'किसान फसल सुरक्षा और मंडी मार्ग',
        summary:
          'गर्मी में फसल की गुणवत्ता बचाएं, मंडी के ताज़ा भाव जानें और नजदीकी APMC केंद्रों तक पहुंचने का समय देखें।',
        steps: [
          {
            title: '01. फसल की सुरक्षा अवधि देखें',
            caption: 'बिजली कटौती के दौरान कितने घंटे अधिक ठंडक और कितने रुपये की फसल बची, तुरंत देखें।',
          },
          {
            title: '02. नजदीकी मंडी मानचित्र देखें',
            caption: 'लाइव Google मानचित्र पर अपने जिले की APMC मंडी और कोल्ड स्टोरेज खोजें।',
          },
          {
            title: '03. कोल्ड-चेन परिवहन समय जांचें',
            caption: 'मंडी से कोल्ड स्टोरेज की दूरी और समय जांचकर फसल को ताज़ा पहुंचाएं।',
          },
          {
            title: '04. 3D माइक्रो-ग्रिड मॉडल देखें',
            caption: 'सोलर पैनल, कोल्ड रूम, बैटरी शेड और गांव की लाइनों को 3D में देखें।',
          },
        ],
      },
    },
  },
  controls: {
    sectionTitle: 'लाइव साइट नियंत्रण',
    presetsLabel: 'FPO कोल्ड-स्टोरेज केंद्र चुनें',
    scheduledCutLabel: 'निर्धारित बिजली कटौती',
    presetNames: {
      'nashik-tomato-fpo': 'नासिक टमाटर FPO',
      'mandya-banana-hub': 'मंड्या केला कोल्ड-स्टोर',
      'solapur-grape-grid': 'सोलापुर अंगूर माइक्रो-ग्रिड',
    },
    batterySoc: 'बैटरी चार्ज स्तर',
    batteryMin: '15% कम',
    batteryMax: '98% पूर्ण',
    coldRoomTemp: 'कोल्ड-रूम तापमान',
    optimalLabel: 'आदर्श',
    criticalLabel: 'सीमा',
    ambientHeat: 'बाहरी गर्मी का तापमान',
    mildLabel: '24°C सामान्य',
    severeLabel: '48°C भीषण गर्मी',
    storedCrop: 'संग्रहीत फसल',
    farmGateLabel: 'खेत मूल्य',
    mandiLoad: 'कुल संग्रहीत फसल',
    feederCutStart: 'बिजली कटौती शुरू समय',
    outageDuration: 'बिजली कटौती अवधि',
    irrigationPump: 'सिंचाई पंप लोड',
    idleLabel: '0 kW बंद',
    threePhaseLabel: '15 kW पूर्ण',
    hrsUnit: 'घंटे',
    hrUnit: 'घंटा',
    mtUnit: 'टन',
    kwhBank: 'kWh बैटरी',
    kwpSolar: 'kWp सोलर',
    dieselLabel: 'डीज़ल',
  },
  kpis: {
    holdoverGain: 'अतिरिक्त ठंडक सुरक्षा',
    spoilageHorizon: 'सुरक्षित अवधि',
    cropValueProtected: 'बचाई गई फसल का मूल्य',
    savedLabel: 'किग्रा सुरक्षित',
    lossLabel: 'नुकसान',
    dieselAvoided: 'डीज़ल की बचत',
    fuelLabel: 'ईंधन',
    tariffLabel: 'बिल बचत',
    batteryFloor: 'न्यूनतम बैटरी स्तर',
    vsBase: 'सामान्य से बेहतर',
    riskLabel: 'जोखिम',
    brownoutPrevented: 'बिजली सुरक्षित',
    reserveTight: 'रिज़र्व कम',
  },
  charts: {
    thermalTitle: '24-घंटे कोल्ड-रूम तापमान ग्राफ',
    preCoolTarget: 'प्री-कूल लक्ष्य',
    criticalTemp: 'खराब होने की सीमा',
    preCooledLegend: 'प्री-कूलिंग के साथ',
    baselineLegend: 'बिना प्री-कूलिंग',
    thermalHint: 'हरा क्षेत्र: प्री-कूलिंग · लाल क्षेत्र: बिजली कटौती',
    hoverInspect: 'घंटे का विवरण देखने के लिए माउस ले जाएं',
    solarTitle: 'सोलर उत्पादन और बैटरी स्तर (24 घंटे)',
    preCoolWindow: 'सर्वोत्तम प्री-कूल समय',
    reserveFloor: 'सुरक्षा स्तर 20%',
    optimizedSoc: 'स्मार्ट योजना',
    baseSoc: 'सामान्य उपयोग',
    wearTrend: 'बैटरी घिसाव',
    solarHint: 'पीला क्षेत्र: सोलर बिजली · बिंदु रेखा: बैटरी घिसाव',
    peakAvoided: 'पीक लोड बचाया',
    degradationTitle: '36-माह बैटरी स्वास्थ्य और मेंटेनेंस पूर्वानुमान',
    degradationSub: 'दैनिक बैटरी उपयोग और बाहरी गर्मी के आधार पर अनुमानित बैटरी जीवन।',
    loadShiftedSoh: 'स्मार्ट लोड शिफ्टिंग के साथ',
    unshiftedSoh: 'सामान्य उपयोग',
    maintThreshold: '80% सर्विस सीमा',
    unshiftedDue: 'सामान्य सर्विस समय',
    shiftedDue: 'स्मार्ट योजना सर्विस समय',
    monthlyFade: 'मासिक बैटरी गिरावट',
    recommendedAction: 'सुझाई गई कार्रवाई',
    degradationHint: 'बैंगनी क्षेत्र: बचाई गई बैटरी आयु · लाल क्षेत्र: सर्विस आवश्यक (<80%)',
    hoverTrend: 'माह का विवरण देखने के लिए माउस ले जाएं',
    healthyHorizon: 'स्वस्थ (>24 माह)',
    planService: 'सर्विस योजना (13–24 माह)',
    serviceSoon: 'शीघ्र सर्विस (≤12 माह)',
    urgentService: 'तत्काल सर्विस (≤30 दिन)',
    serviceIntervalGained: 'माह अतिरिक्त बैटरी आयु',
    triggerFloor: '80% स्वास्थ्य पर सर्विस अलर्ट',
  },
  maintenanceBanner: {
    criticalTitle: 'तत्काल बैटरी सर्विस आवश्यक — शेष दिन:',
    warningTitle: 'बैटरी मेंटेनेंस चेतावनी — सर्विस आवश्यक:',
    dueBy: 'अंतिम तिथि',
    bodySuffix: 'बिजली कटौती के दौरान कोल्ड रूम बंद होने से बचाने के लिए प्रमाणित टेक्नीशियन बुक करें।',
    scheduledTitle: 'टेक्नीशियन विजिट बुक हो गई',
    minSoc: 'न्यूनतम बैटरी',
    dailyDod: 'दैनिक डिस्चार्ज',
    thresholdBreaches: 'सीमा चेतावनियां',
  },
  decisionGate: {
    title: 'स्मार्ट सुरक्षा जांच और ऑपरेटर स्वीकृति',
    subtitleIdle: 'पंप या चक्की लोड बदलने से पहले त्वरित सुरक्षा जांच और स्वीकृति नियंत्रण।',
    emptyBody: 'प्री-कूलिंग की आवश्यकता, सर्वोत्तम रणनीति, फसल जोखिम स्कोर और ऑपरेटर स्वीकृति जांचने के लिए सुरक्षा जांच या लोड एजेंट चलाएं।',
    immediatePreCool: 'प्री-कूल आवश्यकता',
    calibratedRoute: 'सुझाई गई रणनीति',
    spoilageRisk: 'फसल व ग्रिड जोखिम',
    operatorSignOff: 'ऑपरेटर स्वीकृति',
    triggered: 'आवश्यक',
    standby: 'सामान्य',
    approvalRequired: 'स्वीकृति आवश्यक',
    safeAuto: 'स्वतः सुरक्षित',
    routeProbTitle: 'रणनीति विश्वास विवरण',
    hitlControl: 'ऑपरेटर स्वीकृति नियंत्रण',
    statusLabel: 'स्थिति',
  },
  dispatch: {
    planTitle: 'चरण-दर-चरण ऑपरेटर डिस्पैच योजना',
    planSubtitleIdle: 'अपनी भाषा में सरल और प्राथमिकता-आधारित निर्देश पाने के लिए लोड एजेंट चलाएं।',
    runningMessage: 'कोल्ड रूम तापमान, सोलर उत्पादन और फीडर सीमा की जांच हो रही है...',
    emptyTitle: 'शिफ्ट योजना बनाने के लिए तैयार',
    emptyBodyPrefix: 'ऊपर दिए गए स्लाइडर बदलें या वर्तमान FPO केंद्र रखें, फिर चरण-दर-चरण लोड शिफ्टिंग निर्देश पाएं — भाषा:',
    expectedImpact: 'अपेक्षित लाभ',
    audioTitle: 'स्थानीय भाषा में ऑडियो निर्देश',
    audioSubtitle: 'स्टाफ और पंप ऑपरेटर के लिए स्पीकर पर स्पष्ट आवाज़ संदेश चलाएं',
    powerBudgetTitle: 'बिजली कटौती पावर बजट',
    availableLabel: 'उपलब्ध',
    demandLabel: 'मांग',
    marginLabel: 'सुरक्षा मार्जिन',
    colFeederLoad: 'उपकरण / फीडर',
    colKw: 'kW',
    colAction: 'कार्रवाई',
    colWindow: 'समय अवधि',
  },
  savingsTable: {
    title: 'अनुमानित बचत: डीज़ल जनरेटर बनाम स्मार्ट सोलर-ग्रिड',
    feederCut: 'बिजली कटौती',
    perDay: 'प्रति दिन',
    monthly: '30-दिन मासिक',
    annual: '12-माह वार्षिक',
    totalSavings: 'कुल अनुमानित FPO बचत',
    totalReductionSuffix: 'कम कुल खर्च और फसल नुकसान',
    directEnergySavings: 'सीधी ईंधन व बिजली बचत',
    directEnergySub: 'डीज़ल, जनरेटर रखरखाव और पीक बिल',
    dieselCarbonAvoided: 'डीज़ल और कार्बन बचत',
    co2PreventedSuffix: 'किग्रा CO₂ उत्सर्जन रोका गया',
    colMetric: 'खर्च और प्रभाव मद',
    colDieselBaseline: 'डीज़ल जनरेटर',
    colOptimizedSolar: 'स्मार्ट सोलर-ग्रिड',
    colProjectedSavings: 'अनुमानित बचत',
    subtotalEnergy: 'उप-योग: सीधी ऊर्जा, डीज़ल व बिजली बिल',
    totalImpact: 'कुल संचालन और फसल नुकसान प्रभाव',
    netReduction: 'कुल कमी',
  },
  advisory: {
    title: 'लाइव मंडी भाव, मौसम और फीडर अपडेट',
    subtitleIdle: 'वेब-सत्यापित मौसम चेतावनी, APMC मंडी भाव और ग्रामीण फीडर समाचार',
    emptyBodyPrefix: 'लाइव वेब जानकारी प्राप्त करें — स्थान:',
    emptyBodySuffix: 'जिसमें गर्मी चेतावनी, APMC मंडी के ताज़ा भाव और स्थानीय सोलर/फीडर अपडेट शामिल हैं।',
    verifiedSources: 'सत्यापित वेब स्रोत',
  },
  guide: {
    pageTitle: 'ग्रामीणशक्ति AI कैसे काम करता है — उपयोगकर्ता गाइड',
    pageSubtitle: 'कोल्ड-रूम ऑपरेटर, FPO प्रबंधक और किसानों के लिए सरल वीडियो गाइड, चित्र निर्देश और दैनिक चेकलिस्ट।',
    filterLabel: 'अपनी भूमिका चुनें',
    roles: {
      all: 'सभी भूमिकाएं',
      operator: 'कोल्ड-रूम ऑपरेटर',
      manager: 'FPO प्रबंधक',
      customer: 'किसान / मंडी ग्राहक',
    },
    visualSectionTitle: 'चरण-दर-चरण सचित्र कार्य गाइड',
    visualSectionSubtitle: 'सरल चित्र गाइड देखें और एक क्लिक में सीधे संबंधित स्क्रीन पर जाएं।',
    playbooksTitle: 'भूमिका के अनुसार दैनिक कार्य सूची',
    playbooksSubtitle: 'व्यस्त FPO टीमों के लिए आसान और व्यावहारिक जांच सूची।',
    tryThisNow: 'अभी आज़माएं',
  },
  map: {
    pageTitle: 'नजदीकी APMC मंडी और कोल्ड-स्टोरेज मानचित्र',
    pageSubtitle: 'अपने जिले के पास सत्यापित APMC मंडियां व कोल्ड स्टोरेज खोजें और सड़क परिवहन समय जानें।',
    searchPlaceholder: 'APMC मंडी, कोल्ड स्टोरेज या सोलर हब खोजें...',
    searchButton: 'क्षेत्र खोजें',
    discoveredTitle: 'नजदीकी सत्यापित केंद्र',
    transitTitle: 'कोल्ड-चेन परिवहन समय',
    transitButton: 'यात्रा समय',
  },
  twin3d: {
    title: '3D सोलर माइक्रो-ग्रिड डिजिटल ट्विन',
    cutawayOn: 'छत बंद करें',
    cutawayOff: 'कोल्ड रूम अंदर से देखें',
    hideDock: 'नियंत्रण छुपाएं',
    showControls: '3D नियंत्रण',
    hourLabel: 'दिन का समय',
    presets: {
      overview: 'पूरा परिसर',
      coldroom: 'कोल्ड रूम',
      solar: 'सोलर पैनल',
      battery: 'बैटरी कक्ष',
      loads: 'गांव के लोड',
    },
  },
  intake: {
    pageTitle: 'फील्ड फोटो और वॉयस इनटेक',
    pageSubtitle: 'सोलर इनवर्टर, कोल्ड-रूम मीटर या मंडी पर्ची की फोटो अपलोड करें — या अपनी आवाज़ में नोट बोलें — लाइव रीडिंग स्वतः भर जाएगी।',
    photoStepTitle: '01. मीटर या मंडी पर्ची की फोटो',
    uploadPhoto: 'फोटो अपलोड करें',
    samplePhotosLabel: 'या तैयार ग्रामीण फील्ड सैंपल चुनें',
    voiceStepTitle: '02. ऑपरेटर वॉयस या टेक्स्ट नोट',
    recordVoice: 'वॉयस नोट रिकॉर्ड करें',
    stopRecording: 'रिकॉर्डिंग रोकें',
    insertSampleNote: 'सैंपल नोट डालें',
    extractButton: 'रीडिंग निकालें',
    extractingButton: 'फोटो व नोट पढ़ रहे हैं...',
    applyAndRun: 'रीडिंग लागू कर एजेंट चलाएं',
    outputTitle: 'निकाली गई लाइव रीडिंग',
  },
  supportAgent: {
    fabLabel: 'FPO सहायता एजेंट',
    fabSubLabel: 'वॉयस और चैट',
    fabLiveActive: 'लाइव वॉयस सक्रिय',
    drawerTitle: 'FPO सहायता एजेंट',
    textChatTab: 'टेक्स्ट चैट',
    liveVoiceTab: 'लाइव वॉयस',
    modelLabel: 'मोड',
    googleSearch: 'लाइव वेब खोज',
    chatIntroPrefix: 'कोई भी प्रश्न पूछें — केंद्र:',
    chatIntroSuffix: 'या हैंड्स-फ्री नियंत्रण के लिए लाइव वॉयस चुनें।',
    suggestedQuestions: 'त्वरित प्रश्न',
    chatPlaceholder: 'लोड शिफ्टिंग, कूलिंग या मंडी भाव के बारे में पूछें...',
    voiceTitleIdle: 'हैंड्स-फ्री लाइव वॉयस कमांड',
    voiceTitleConnecting: 'लाइव वॉयस जुड़ रहा है...',
    voiceTitleListening: 'वॉयस कमांड सुन रहा है',
    voiceTitleSpeaking: 'उत्तर बोल रहा है...',
    voiceTitleReady: 'लाइव वॉयस जुड़ा है',
    startVoiceBtn: 'लाइव वॉयस शुरू करें',
    muteMic: 'माइक म्यूट करें',
    unmuteMic: 'माइक चालू करें',
    endCall: 'बंद करें',
    voiceIntro:
      'हिन्दी, अंग्रेज़ी, कन्नड़ या मराठी में सहजता से बोलें। सहायक बोलकर उत्तर देगा और ऐप में कमांड चलाएगा।',
    supportedCommandsTitle: 'ये कमांड बोलकर आज़माएं',
    tapOrSpeak: 'टैप करें या बोलें',
    speakAfterStart: 'पहले सत्र शुरू करें',
    voiceInputPlaceholderConnected: 'बोलें या वॉयस कमांड टाइप करें...',
    voiceInputPlaceholderIdle: 'कमांड बोलने के लिए लाइव वॉयस शुरू करें...',
    commandExecutedTitle: 'वॉयस कमांड पूरा हुआ',
    suggestedVoiceCommands: [
      'मंड्या केला कोल्ड-स्टोर पर स्विच करें',
      'बैटरी चार्ज 28 प्रतिशत सेट करें',
      'उपयोगकर्ता गाइड टैब खोलें',
      'अभी लोड एजेंट चलाएं',
      '3D माइक्रो-ग्रिड व्यू खोलें',
      'FPO PDF रिपोर्ट डाउनलोड करें',
    ],
  },
  regionalPerformance: {
    title: 'क्षेत्रीय प्रदर्शन',
    subtitle:
      'सभी जुड़े FPO माइक्रो-ग्रिड केंद्रों की कुल ऊर्जा दक्षता, सोलर उपयोग और दैनिक बचत की लाइव तुलना।',
    connectedSitesSuffix: 'जुड़े माइक्रो-ग्रिड केंद्र',
    liveSyncedNote: 'लाइव स्लाइडर बदलाव तुरंत अपडेट होते हैं',
    tabEfficiency: 'ऊर्जा दक्षता',
    tabHourly: '24 घंटे फ्लीट लोड',
    tabSavings: 'बचत और डीज़ल',
    compareSitesLabel: 'तुलना में शामिल केंद्र',
    compareAllBtn: 'सभी की तुलना करें',
    kpiFleetEfficiency: 'कुल क्षेत्रीय ऊर्जा दक्षता',
    kpiTargetPrefix: 'लक्ष्य',
    kpiTopSitePrefix: 'शीर्ष',
    kpiCombinedSolar: 'कुल सोलर उत्पादन',
    kpiCapacityFactorSuffix: 'सोलर क्षमता उपयोग',
    kpiDailySavings: 'कुल दैनिक FPO बचत',
    kpiSpoilageProtectedPrefix: 'बचाई गई फसल',
    kpiDieselCo2: 'डीज़ल व CO₂ बचत',
    kpiCo2AvoidedSuffix: 'CO₂ उत्सर्जन रोका गया',
    chartEfficiencyHeading: 'केंद्र-वार ऊर्जा दक्षता तुलना (%)',
    chartEfficiencySub:
      'सोलर उपयोग, डीज़ल बचत, बैटरी सुरक्षा स्तर और पीक लोड शिफ्टिंग का संयुक्त स्कोर।',
    chartHourlyHeading: '24-घंटे संयुक्त सोलर उत्पादन बनाम स्मार्ट लोड',
    chartHourlySub:
      'चुने गए केंद्रों का कुल सोलर उत्पादन (kW), अनुकूलित लोड (kW) और औसत बैटरी स्तर (%)।',
    chartSavingsHeading: 'दैनिक FPO बचत (₹) और डीज़ल बचत (लीटर)',
    chartSavingsSub:
      'बिजली कटौती वाले दिन प्रति केंद्र ईंधन, टैरिफ और फसल सुरक्षा से हुई कुल बचत।',
    seriesEfficiency: 'ऊर्जा दक्षता (%)',
    seriesSolarUtil: 'सोलर उपयोग (%)',
    seriesBatteryFloor: 'न्यूनतम बैटरी (%)',
    seriesFleetSolarKw: 'कुल सोलर (kW)',
    seriesFleetLoadKw: 'स्मार्ट लोड (kW)',
    seriesAvgSocPct: 'औसत बैटरी SOC (%)',
    seriesDailySavingsInr: 'दैनिक बचत (₹)',
    seriesDieselLiters: 'डीज़ल बचत (ली.)',
    targetBenchmarkLabel: '80% लक्ष्य',
    headToHeadTitle: 'आमने-सामने केंद्र तुलना',
    headToHeadSub: 'किसी भी दो जुड़े FPO माइक्रो-ग्रिड की सीधी तुलना करें।',
    siteALabel: 'मुख्य केंद्र',
    siteBLabel: 'तुलना केंद्र',
    deltaEfficiency: 'ऊर्जा दक्षता अंतर',
    deltaSolarUtil: 'सोलर उपयोग अंतर',
    deltaBatteryFloor: 'न्यूनतम बैटरी अंतर',
    deltaDailySavings: 'दैनिक बचत अंतर',
    deltaHoldover: 'ठंडक अवधि लाभ',
    switchToSiteBtn: 'कमांड सेंटर में खोलें',
    activeSiteTag: 'सक्रिय केंद्र',
    tableTitle: 'जुड़े FPO माइक्रो-ग्रिड केंद्रों का विवरण',
    colSite: 'FPO केंद्र व जिला',
    colCrop: 'संग्रहीत फसल',
    colEfficiency: 'दक्षता',
    colSolarOutput: 'सोलर उत्पादन',
    colBatteryFloor: 'न्यूनतम SOC',
    colDailySavings: 'दैनिक बचत',
    colAction: 'कार्रवाई',
    inspectSiteBtn: 'केंद्र देखें',
    currentlyActiveLabel: 'सक्रिय',
  },
  footer: {
    left: 'ग्रामीणशक्ति AI · ग्रामीण माइक्रो-ग्रिड और कोल्ड-चेन संचालन',
    right: 'स्मार्ट सोलर प्री-कूलिंग, लाइव वॉयस नियंत्रण और स्थानीय भाषा निर्देश',
  },
};

const KN_COPY: UiCopy = {
  brandName: 'ಗ್ರಾಮೀಣಶಕ್ತಿ AI',
  nav: {
    command: 'ಕಮಾಂಡ್ ಸೆಂಟರ್',
    guide: 'ಬಳಕೆದಾರ ಮಾರ್ಗದರ್ಶಿ',
    map: 'ಮಂಡಿ ನಕ್ಷೆ',
    twin3d: '3D ಮೈಕ್ರೋ-ಗ್ರಿಡ್',
    intake: 'ಫೀಲ್ಡ್ ಇನ್‌ಟೇಕ್',
  },
  actions: {
    runLoadAgent: 'ಲೋಡ್ ಏಜೆಂಟ್ ಚಲಾಯಿಸಿ',
    runningAgent: 'ಯೋಜನೆ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    downloadReport: 'ವರದಿ ಡೌನ್‌ಲೋಡ್',
    generatingReport: 'ವರದಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    quickRiskCheck: 'ತ್ವರಿತ ಅಪಾಯ ಪರಿಶೀಲನೆ',
    checkingRisk: 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...',
    runDecisionGate: 'ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ',
    scoringGate: 'ಪರಿಶೀಲಿಸುತ್ತಿದೆ...',
    runLoadAgentNow: 'ಡಿಸ್ಪ್ಯಾಚ್ ಯೋಜನೆ ರಚಿಸಿ',
    approveDispatch: 'ಅನುಮೋದಿಸಿ ಮತ್ತು ಅನ್ವಯಿಸಿ',
    approvedForDispatch: 'ಡಿಸ್ಪ್ಯಾಚ್ ಅನುಮೋದಿಸಲಾಗಿದೆ',
    holdManualReview: 'ಪರಿಶೀಲನೆಗಾಗಿ ತಡೆಹಿಡಿಯಿರಿ',
    generateAudioPrefix: 'ಕನ್ನಡ ಧ್ವನಿ ಸೂಚನೆ ಕೇಳಿ',
    synthesizingAudio: 'ಧ್ವನಿ ರಚಿಸಲಾಗುತ್ತಿದೆ...',
    downloadWav: 'WAV ಡೌನ್‌ಲೋಡ್',
    fetchLiveAdvisory: 'ತಾಜಾ ಮಂಡಿ ಮತ್ತು ಹವಾಮಾನ ಮಾಹಿತಿ',
    searchingWeb: 'ಮಾಹಿತಿ ಹುಡುಕುತ್ತಿದೆ...',
    scheduleTechnician: 'ತಂತ್ರಜ್ಞರ ಭೇಟಿ ಬುಕ್ ಮಾಡಿ',
    rescheduleTechnician: 'ಭೇಟಿ ಸಮಯ ಬದಲಿಸಿ',
    viewDegradation: 'ಬ್ಯಾಟರಿ ಆರೋಗ್ಯ ನೋಡಿ',
    downloadIcs: 'ಕ್ಯಾಲೆಂಡರ್ (.ics)',
    emailDispatch: 'ಇಮೇಲ್ ಪ್ರತಿ',
  },
  commandCenter: {
    title: 'ಗ್ರಾಮೀಣ ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ಮತ್ತು ಕೋಲ್ಡ್-ಚೈನ್ ಕಮಾಂಡ್ ಸೆಂಟರ್',
    subtitle:
      'ಸೋಲಾರ್ ಪ್ರೀ-ಕೂಲಿಂಗ್, ಹ್ಯಾಂಡ್ಸ್-ಫ್ರೀ ಧ್ವನಿ ಆದೇಶಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಭಾಷೆಯ ಮಾರ್ಗದರ್ಶನದೊಂದಿಗೆ ತಾಜಾ ಬೆಳೆಗಳನ್ನು ಮತ್ತು ವಿದ್ಯುತ್ ಸರಬರಾಜನ್ನು ರಕ್ಷಿಸಿ.',
    languageLabel: 'ಭಾಷೆ ಆಯ್ಕೆ',
    reportReadyPrefix: 'ಆಫ್‌ಲೈನ್ PDF ವರದಿ ಸಿದ್ಧವಾಗಿದೆ',
    liveVoiceCommandPrefix: 'ಧ್ವನಿ ಆದೇಶ',
  },
  videoIntro: {
    heading: 'ತ್ವರಿತ ಮಾರ್ಗದರ್ಶಿ ವೀಡಿಯೊ',
    subheading: 'ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್, ಸೋಲಾರ್ ಬ್ಯಾಟರಿ ಮತ್ತು ಬೆಳೆ ರಕ್ಷಣೆಯನ್ನು 60 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ತಿಳಿಯಿರಿ',
    openFullGuide: 'ಪೂರ್ಣ ಮಾರ್ಗದರ್ಶಿ ತೆರೆಯಿರಿ',
    hideVideo: 'ವೀಡಿಯೊ ಮರೆಮಾಡಿ',
    watchVideo: 'ವೀಡಿಯೊ ನೋಡಿ',
    playWalkthrough: 'ವೀಡಿಯೊ ಪ್ಲೇ ಮಾಡಿ',
    play: 'ಪ್ಲೇ',
    pause: 'ವಿರಾಮ',
    voice: 'ಧ್ವನಿ',
    chapters: {
      'ch-how-it-works': {
        shortTab: '01. ಕಾರ್ಯವಿಧಾನ',
        title: 'ಗ್ರಾಮೀಣಶಕ್ತಿ AI ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ (4 ಹಂತಗಳು)',
        summary:
          'ಲೈವ್ ಸೋಲಾರ್, ಬ್ಯಾಟರಿ ಮತ್ತು ಕೋಲ್ಡ್-ರೂಮ್ ಅಳತೆಗಳಿಂದ ವಿದ್ಯುತ್ ಕಡಿತಕ್ಕೂ ಮುನ್ನ ಪ್ರೀ-ಕೂಲಿಂಗ್ ಯೋಜನೆ ಮತ್ತು ಕನ್ನಡ ಧ್ವನಿ ಸೂಚನೆಗಳನ್ನು ಪಡೆಯಿರಿ.',
        steps: [
          {
            title: '01. ಲೈವ್ ಸೈಟ್ ಅಳತೆಗಳನ್ನು ದಾಖಲಿಸಿ',
            caption: 'FPO ಕೇಂದ್ರ ಆಯ್ಕೆಮಾಡಿ, ಸ್ಲೈಡರ್ ಬದಲಿಸಿ ಅಥವಾ ಇನ್ವರ್ಟರ್ / ಮಂಡಿ ರಶೀದಿ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
          },
          {
            title: '02. ತಾಪಮಾನ ಮತ್ತು ಸೋಲಾರ್ ಗ್ರಾಫ್ ನೋಡಿ',
            caption: 'ಮಧ್ಯಾಹ್ನದ ಸೋಲಾರ್ ಪ್ರೀ-ಕೂಲಿಂಗ್ ಎಷ್ಟು ಗಂಟೆ ಹೆಚ್ಚುವರಿ ತಂಪನ್ನು ಮತ್ತು ಬ್ಯಾಟರಿ ಸುರಕ್ಷತೆಯನ್ನು ನೀಡುತ್ತದೆ ಎಂದು ನೋಡಿ.',
          },
          {
            title: '03. ಸ್ಮಾರ್ಟ್ ಲೋಡ್ ಏಜೆಂಟ್ ಚಲಾಯಿಸಿ',
            caption: 'ವಿದ್ಯುತ್ ಕಡಿತದ ಸಮಯದಲ್ಲಿ ನೀರಾವರಿ ಪಂಪ್‌ಗಳನ್ನು ಮುಂದೂಡಿ ಕೋಲ್ಡ್ ರೂಮ್ ರಕ್ಷಿಸಿ.',
          },
          {
            title: '04. ಧ್ವನಿ ಸೂಚನೆ ಮತ್ತು PDF ವರದಿ ಪಡೆಯಿರಿ',
            caption: 'ಸಿಬ್ಬಂದಿಗೆ ಕನ್ನಡದಲ್ಲಿ ಧ್ವನಿ ಸೂಚನೆ ಕೇಳಿಸಿ ಮತ್ತು ಆಫ್‌ಲೈನ್ PDF ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
          },
        ],
      },
      'ch-operator-routine': {
        shortTab: '02. ಆಪರೇಟರ್ ದಿನಚರಿ',
        title: 'ಕೋಲ್ಡ್-ರೂಮ್ ಆಪರೇಟರ್ ದೈನಂದಿನ ಕ್ರಮ',
        summary:
          'ಸರಳ 3 ನಿಮಿಷಗಳ ಕ್ರಮ: ಮೀಟರ್ ಫೋಟೋ ತೆಗೆಯಿರಿ, ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಹೇಳಿ ಮತ್ತು ಪ್ರೀ-ಕೂಲಿಂಗ್ ಆರಂಭಿಸಿ.',
        steps: [
          {
            title: '01. ಮೀಟರ್ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
            caption: 'ಫೀಲ್ಡ್ ಇನ್‌ಟೇಕ್ ಟ್ಯಾಬ್ ತೆರೆದು ಸೋಲಾರ್ ಇನ್ವರ್ಟರ್ ಅಥವಾ ಕೋಲ್ಡ್ ರೂಮ್ ಮೀಟರ್ ಫೋಟೋ ಹಾಕಿ.',
          },
          {
            title: '02. ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಹೇಳಿ',
            caption: 'ವಿದ್ಯುತ್ ಕಡಿತ ಅಥವಾ ಹೊಸ ಬೆಳೆ ಆಗಮನವನ್ನು ಕನ್ನಡ, ಹಿಂದಿ, ಮರಾಠಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ದಾಖಲಿಸಿ.',
          },
          {
            title: '03. ಅಳತೆಗಳನ್ನು ಅನ್ವಯಿಸಿ ಪ್ರೀ-ಕೂಲ್ ಮಾಡಿ',
            caption: 'ಪಡೆದ ಅಂಕಿಅಂಶಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮಧ್ಯಾಹ್ನದ ಸೋಲಾರ್ ವಿದ್ಯುತ್‌ನಿಂದ ಕೋಲ್ಡ್ ರೂಮ್ ತಂಪಾಗಿಸಿ.',
          },
          {
            title: '04. ಸಿಬ್ಬಂದಿಗೆ ಧ್ವನಿ ಸೂಚನೆ ಪ್ಲೇ ಮಾಡಿ',
            caption: 'ಸ್ಪೀಕರ್ ಮೂಲಕ ಕನ್ನಡ ಧ್ವನಿ ಸೂಚನೆ ಕೇಳಿಸಿ ಪಂಪ್ ಮತ್ತು ಗೇಟ್ ಸಮಯ ತಿಳಿಸಿ.',
          },
        ],
      },
      'ch-manager-playbook': {
        shortTab: '03. ವ್ಯವಸ್ಥಾಪಕ ಕೈಪಿಡಿ',
        title: 'FPO ವ್ಯವಸ್ಥಾಪಕ ನಿರ್ಧಾರಗಳು, ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಉಳಿತಾಯ',
        summary:
          'ಲೋಡ್ ಶಿಫ್ಟಿಂಗ್ ಅನುಮೋದಿಸಿ, 15-ದಿನದ ಬ್ಯಾಟರಿ ಎಚ್ಚರಿಕೆ ಪರಿಶೀಲಿಸಿ, ಡೀಸೆಲ್ vs ಸೋಲಾರ್ ಉಳಿತಾಯ ಹೋಲಿಸಿ.',
        steps: [
          {
            title: '01. ಬ್ಯಾಟರಿ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಗಮನಿಸಿ',
            caption: '15 ದಿನಗಳಲ್ಲಿ ಸೇವೆ ಅಗತ್ಯವಿದ್ದರೆ ಮೇಲಿನ ಬ್ಯಾನರ್‌ನಿಂದ ತಕ್ಷಣ ತಂತ್ರಜ್ಞರನ್ನು ಬುಕ್ ಮಾಡಿ.',
          },
          {
            title: '02. ಲೋಡ್ ಬದಲಾವಣೆಗೆ ಅನುಮೋದನೆ ನೀಡಿ',
            caption: 'ನೀರಾವರಿ ಪಂಪ್ ಅಥವಾ ಹಿಟ್ಟಿನ ಗಿರಣಿ ನಿಲ್ಲಿಸುವ ಮೊದಲು ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ ನೋಡಿ ಅನುಮೋದಿಸಿ.',
          },
          {
            title: '03. ಡೀಸೆಲ್ vs ಸೋಲಾರ್ ಉಳಿತಾಯ ಹೋಲಿಸಿ',
            caption: 'ದೈನಂದಿನ, ಮಾಸಿಕ ಮತ್ತು ವಾರ್ಷಿಕ ಉಳಿತಾಯ ಪಟ್ಟಿಯನ್ನು FPO ಸದಸ್ಯರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಿ.',
          },
          {
            title: '04. ಆಫ್‌ಲೈನ್ PDF ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
            caption: 'ಬೆಳೆ ಶೆಲ್ಫ್-ಲೈಫ್ ಸಲಹೆ ಮತ್ತು ಬ್ಯಾಟರಿ ಆರೋಗ್ಯ ಚಾರ್ಟ್‌ನೊಂದಿಗೆ ವರದಿ ಪಡೆಯಿರಿ.',
          },
        ],
      },
      'ch-customer-value': {
        shortTab: '04. ರೈತರು ಮತ್ತು ಮಂಡಿ',
        title: 'ರೈತ ಬೆಳೆ ರಕ್ಷಣೆ ಮತ್ತು ಮಂಡಿ ಮಾರ್ಗಗಳು',
        summary:
          'ಬಿಸಿಲಿನಲ್ಲೂ ಬೆಳೆಯ ಗುಣಮಟ್ಟ ಕಾಪಾಡಿ, ತಾಜಾ ಮಂಡಿ ದರ ನೋಡಿ ಮತ್ತು ಹತ್ತಿರದ APMC ಮಾರುಕಟ್ಟೆ ಪ್ರಯಾಣ ಸಮಯ ತಿಳಿಯಿರಿ.',
        steps: [
          {
            title: '01. ಬೆಳೆ ರಕ್ಷಣಾ ಅವಧಿ ಪರಿಶೀಲಿಸಿ',
            caption: 'ವಿದ್ಯುತ್ ಕಡಿತಕ್ಕೂ ಮುನ್ನ ಎಷ್ಟು ಗಂಟೆ ತಂಪು ಮತ್ತು ಎಷ್ಟು ರೂಪಾಯಿ ಬೆಳೆ ಉಳಿಯುತ್ತದೆ ಎಂದು ನೋಡಿ.',
          },
          {
            title: '02. ಹತ್ತಿರದ ಮಂಡಿ ನಕ್ಷೆ ನೋಡಿ',
            caption: 'ಲೈವ್ Google ನಕ್ಷೆಯಲ್ಲಿ ನಿಮ್ಮ ಜಿಲ್ಲೆಯ APMC ಮಂಡಿ ಮತ್ತು ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಹುಡುಕಿ.',
          },
          {
            title: '03. ಸಾಗಾಟದ ಸಮಯ ಪರಿಶೀಲಿಸಿ',
            caption: 'ರಸ್ತೆ ದೂರ ಮತ್ತು ಪ್ರಯಾಣ ಸಮಯ ತಿಳಿದು ಬೆಳೆಯನ್ನು ತಾಜಾವಾಗಿ ಮಾರುಕಟ್ಟೆಗೆ ತಲುಪಿಸಿ.',
          },
          {
            title: '04. 3D ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ನೋಡಿ',
            caption: 'ಸೋಲಾರ್ ಪ್ಯಾನೆಲ್, ಕೋಲ್ಡ್ ರೂಮ್, ಬ್ಯಾಟರಿ ಶೆಡ್ ಮತ್ತು ಗ್ರಾಮ ಲೈನ್‌ಗಳನ್ನು 3D ಯಲ್ಲಿ ನೋಡಿ.',
          },
        ],
      },
    },
  },
  controls: {
    sectionTitle: 'ಲೈವ್ ಸೈಟ್ ನಿಯಂತ್ರಣಗಳು',
    presetsLabel: 'FPO ಕೋಲ್ಡ್-ಸ್ಟೋರೇಜ್ ಕೇಂದ್ರ ಆಯ್ಕೆಮಾಡಿ',
    scheduledCutLabel: 'ನಿಗದಿತ ವಿದ್ಯುತ್ ಕಡಿತ',
    presetNames: {
      'nashik-tomato-fpo': 'ನಾಸಿಕ್ ಟೊಮೆಟೊ FPO',
      'mandya-banana-hub': 'ಮಂಡ್ಯ ಬಾಳೆಹಣ್ಣು ಕೋಲ್ಡ್-ಸ್ಟೋರ್',
      'solapur-grape-grid': 'ಸೊಲ್ಲಾಪುರ ದ್ರಾಕ್ಷಿ ಮೈಕ್ರೋ-ಗ್ರಿಡ್',
    },
    batterySoc: 'ಬ್ಯಾಟರಿ ಚಾರ್ಜ್ ಮಟ್ಟ',
    batteryMin: '15% ಕಡಿಮೆ',
    batteryMax: '98% ಪೂರ್ಣ',
    coldRoomTemp: 'ಕೋಲ್ಡ್-ರೂಮ್ ತಾಪಮಾನ',
    optimalLabel: 'ಆದರ್ಶ',
    criticalLabel: 'ಮಿತಿ',
    ambientHeat: 'ಹೊರಗಿನ ಬಿಸಿಲಿನ ತಾಪಮಾನ',
    mildLabel: '24°C ಸಾಮಾನ್ಯ',
    severeLabel: '48°C ತೀವ್ರ ಬಿಸಿಲು',
    storedCrop: 'ಸಂಗ್ರಹಿಸಿದ ಬೆಳೆ',
    farmGateLabel: 'ರೈತ ದರ',
    mandiLoad: 'ಒಟ್ಟು ಬೆಳೆ ಪ್ರಮಾಣ',
    feederCutStart: 'ವಿದ್ಯುತ್ ಕಡಿತ ಆರಂಭ',
    outageDuration: 'ವಿದ್ಯುತ್ ಕಡಿತ ಅವಧಿ',
    irrigationPump: 'ನೀರಾವರಿ ಪಂಪ್ ಲೋಡ್',
    idleLabel: '0 kW ಬಂದ್',
    threePhaseLabel: '15 kW ಪೂರ್ಣ',
    hrsUnit: 'ಗಂಟೆ',
    hrUnit: 'ಗಂಟೆ',
    mtUnit: 'ಟನ್',
    kwhBank: 'kWh ಬ್ಯಾಟರಿ',
    kwpSolar: 'kWp ಸೋಲಾರ್',
    dieselLabel: 'ಡೀಸೆಲ್',
  },
  kpis: {
    holdoverGain: 'ಹೆಚ್ಚುವರಿ ತಂಪು ಅವಧಿ',
    spoilageHorizon: 'ಸುರಕ್ಷಿತ ಅವಧಿ',
    cropValueProtected: 'ರಕ್ಷಿಸಿದ ಬೆಳೆ ಮೌಲ್ಯ',
    savedLabel: 'ಕೆಜಿ ಉಳಿತಾಯ',
    lossLabel: 'ನಷ್ಟ',
    dieselAvoided: 'ಡೀಸೆಲ್ ಉಳಿತಾಯ',
    fuelLabel: 'ಇಂಧನ',
    tariffLabel: 'ಬಿಲ್ ಉಳಿತಾಯ',
    batteryFloor: 'ಕನಿಷ್ಠ ಬ್ಯಾಟರಿ ಮಟ್ಟ',
    vsBase: 'ಸಾಮಾನ್ಯಕ್ಕಿಂತ ಹೆಚ್ಚು',
    riskLabel: 'ಅಪಾಯ',
    brownoutPrevented: 'ವಿದ್ಯುತ್ ಸುರಕ್ಷಿತ',
    reserveTight: 'ಮೀಸಲು ಕಡಿಮೆ',
  },
  charts: {
    thermalTitle: '24-ಗಂಟೆ ಕೋಲ್ಡ್-ರೂಮ್ ತಾಪಮಾನ',
    preCoolTarget: 'ಪ್ರೀ-ಕೂಲ್ ಗುರಿ',
    criticalTemp: 'ಹಾಳಾಗುವ ಮಿತಿ',
    preCooledLegend: 'ಪ್ರೀ-ಕೂಲಿಂಗ್ ಸಹಿತ',
    baselineLegend: 'ಪ್ರೀ-ಕೂಲಿಂಗ್ ಇಲ್ಲದೆ',
    thermalHint: 'ಹಸಿರು ಭಾಗ: ಪ್ರೀ-ಕೂಲ್ · ಕೆಂಪು ಭಾಗ: ವಿದ್ಯುತ್ ಕಡಿತ',
    hoverInspect: 'ಗಂಟೆಯ ವಿವರಕ್ಕೆ ಸ್ಪರ್ಶಿಸಿ / ಮೌಸ್ ಇಡಿ',
    solarTitle: 'ಸೋಲಾರ್ ವಿದ್ಯುತ್ ಮತ್ತು ಬ್ಯಾಟರಿ ಮಟ್ಟ (24 ಗಂಟೆ)',
    preCoolWindow: 'ಉತ್ತಮ ಪ್ರೀ-ಕೂಲ್ ಸಮಯ',
    reserveFloor: 'ಸುರಕ್ಷತಾ ಮಟ್ಟ 20%',
    optimizedSoc: 'ಸ್ಮಾರ್ಟ್ ಯೋಜನೆ',
    baseSoc: 'ಸಾಮಾನ್ಯ ಬಳಕೆ',
    wearTrend: 'ಬ್ಯಾಟರಿ ಸವೆತ',
    solarHint: 'ಹಳದಿ ಭಾಗ: ಸೋಲಾರ್ ಉತ್ಪಾದನೆ · ಚುಕ್ಕೆ ರೇಖೆ: ಬ್ಯಾಟರಿ ಸವೆತ',
    peakAvoided: 'ಪೀಕ್ ಲೋಡ್ ಉಳಿತಾಯ',
    degradationTitle: '36-ತಿಂಗಳ ಬ್ಯಾಟರಿ ಆರೋಗ್ಯ ಮತ್ತು ಸೇವಾ ಮುನ್ಸೂಚನೆ',
    degradationSub: 'ದೈನಂದಿನ ಬ್ಯಾಟರಿ ಬಳಕೆ ಮತ್ತು ಬಿಸಿಲಿನ ತಾಪಮಾನದ ಆಧಾರದ ಮೇಲೆ ಬ್ಯಾಟರಿ ಆಯಸ್ಸು.',
    loadShiftedSoh: 'ಸ್ಮಾರ್ಟ್ ಲೋಡ್ ಶಿಫ್ಟಿಂಗ್',
    unshiftedSoh: 'ಸಾಮಾನ್ಯ ಬಳಕೆ',
    maintThreshold: '80% ಸೇವಾ ಮಿತಿ',
    unshiftedDue: 'ಸಾಮಾನ್ಯ ಸೇವಾ ಸಮಯ',
    shiftedDue: 'ಸ್ಮಾರ್ಟ್ ಸೇವಾ ಸಮಯ',
    monthlyFade: 'ಮಾಸಿಕ ಕ್ಷೀಣತೆ',
    recommendedAction: 'ಸೂಚಿತ ಕ್ರಮ',
    degradationHint: 'ನೇರಳೆ ಭಾಗ: ಉಳಿಸಿದ ಬ್ಯಾಟರಿ ಆಯಸ್ಸು · ಕೆಂಪು ಭಾಗ: ಸೇವೆ ಅಗತ್ಯ (<80%)',
    hoverTrend: 'ತಿಂಗಳ ವಿವರಕ್ಕೆ ಮೌಸ್ ಇಡಿ',
    healthyHorizon: 'ಆರೋಗ್ಯಕರ (>24 ತಿಂಗಳು)',
    planService: 'ಸೇವೆ ಯೋಜಿಸಿ (13–24 ತಿಂ)',
    serviceSoon: 'ಶೀಘ್ರ ಸೇವೆ (≤12 ತಿಂ)',
    urgentService: 'ತುರ್ತು ಸೇವೆ (≤30 ದಿನ)',
    serviceIntervalGained: 'ತಿಂಗಳು ಹೆಚ್ಚುವರಿ ಆಯಸ್ಸು',
    triggerFloor: '80% ಆರೋಗ್ಯದಲ್ಲಿ ಸೇವಾ ಎಚ್ಚರಿಕೆ',
  },
  maintenanceBanner: {
    criticalTitle: 'ತುರ್ತು ಬ್ಯಾಟರಿ ಸೇವೆ ಅಗತ್ಯ — ಬಾಕಿ ದಿನಗಳು:',
    warningTitle: 'ಬ್ಯಾಟರಿ ನಿರ್ವಹಣಾ ಎಚ್ಚರಿಕೆ — ಸೇವೆ ಅಗತ್ಯ:',
    dueBy: 'ಕೊನೆಯ ದಿನಾಂಕ',
    bodySuffix: 'ವಿದ್ಯುತ್ ಕಡಿತದ ಸಮಯದಲ್ಲಿ ಕೋಲ್ಡ್ ರೂಮ್ ಸ್ಥಗಿತಗೊಳ್ಳದಂತೆ ಪ್ರಮಾಣಿತ ತಂತ್ರಜ್ಞರನ್ನು ಬುಕ್ ಮಾಡಿ.',
    scheduledTitle: 'ತಂತ್ರಜ್ಞರ ಭೇಟಿ ನಿಗದಿಯಾಗಿದೆ',
    minSoc: 'ಕನಿಷ್ಠ ಬ್ಯಾಟರಿ',
    dailyDod: 'ದೈನಂದಿನ ಬಳಕೆ',
    thresholdBreaches: 'ಮಿತಿ ಎಚ್ಚರಿಕೆಗಳು',
  },
  decisionGate: {
    title: 'ಸ್ಮಾರ್ಟ್ ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ ಮತ್ತು ಆಪರೇಟರ್ ಅನುಮೋದನೆ',
    subtitleIdle: 'ಗ್ರಾಮ ಪಂಪ್ ಅಥವಾ ಗಿರಣಿ ಲೋಡ್ ಬದಲಿಸುವ ಮೊದಲು ತ್ವರಿತ ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ.',
    emptyBody: 'ಪ್ರೀ-ಕೂಲಿಂಗ್ ಅಗತ್ಯ, ಉತ್ತಮ ತಂತ್ರ, ಬೆಳೆ ಅಪಾಯ ಅಂಕ ಮತ್ತು ಆಪರೇಟರ್ ಅನುಮೋದನೆ ಪರಿಶೀಲಿಸಲು ಸುರಕ್ಷತಾ ಪರಿಶೀಲನೆ ಅಥವಾ ಲೋಡ್ ಏಜೆಂಟ್ ಚಲಾಯಿಸಿ.',
    immediatePreCool: 'ಪ್ರೀ-ಕೂಲ್ ಅಗತ್ಯತೆ',
    calibratedRoute: 'ಸೂಚಿತ ತಂತ್ರ',
    spoilageRisk: 'ಬೆಳೆ ಮತ್ತು ಗ್ರಿಡ್ ಅಪಾಯ',
    operatorSignOff: 'ಆಪರೇಟರ್ ಅನುಮೋದನೆ',
    triggered: 'ಅಗತ್ಯವಿದೆ',
    standby: 'ಸಾಮಾನ್ಯ',
    approvalRequired: 'ಅನುಮೋದನೆ ಅಗತ್ಯ',
    safeAuto: 'ಸ್ವಯಂ ಸುರಕ್ಷಿತ',
    routeProbTitle: 'ತಂತ್ರದ ವಿಶ್ವಾಸಾರ್ಹತೆ ವಿವರ',
    hitlControl: 'ಆಪರೇಟರ್ ಅನುಮೋದನೆ ನಿಯಂತ್ರಣ',
    statusLabel: 'ಸ್ಥಿತಿ',
  },
  dispatch: {
    planTitle: 'ಹಂತ-ಹಂತದ ಆಪರೇಟರ್ ಡಿಸ್ಪ್ಯಾಚ್ ಯೋಜನೆ',
    planSubtitleIdle: 'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಸರಳ ಮತ್ತು ಆದ್ಯತೆಯ ಸೂಚನೆಗಳನ್ನು ಪಡೆಯಲು ಲೋಡ್ ಏಜೆಂಟ್ ಚಲಾಯಿಸಿ.',
    runningMessage: 'ಕೋಲ್ಡ್ ರೂಮ್ ತಾಪಮಾನ, ಸೋಲಾರ್ ಉತ್ಪಾದನೆ ಮತ್ತು ಫೀಡರ್ ಮಿತಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...',
    emptyTitle: 'ಶಿಫ್ಟ್ ಯೋಜನೆ ರಚಿಸಲು ಸಿದ್ಧವಾಗಿದೆ',
    emptyBodyPrefix: 'ಮೇಲಿನ ನಿಯಂತ್ರಣಗಳನ್ನು ಬದಲಿಸಿ ಅಥವಾ ಈ FPO ಕೇಂದ್ರವನ್ನು ಉಳಿಸಿಕೊಂಡು ಹಂತ-ಹಂತದ ಸೂಚನೆಗಳನ್ನು ಪಡೆಯಿರಿ — ಭಾಷೆ:',
    expectedImpact: 'ನಿರೀಕ್ಷಿತ ಲಾಭ',
    audioTitle: 'ಸ್ಥಳೀಯ ಭಾಷೆಯ ಧ್ವನಿ ಸೂಚನೆ',
    audioSubtitle: 'ಸಿಬ್ಬಂದಿ ಮತ್ತು ಪಂಪ್ ಆಪರೇಟರ್‌ಗಾಗಿ ಸ್ಪೀಕರ್‌ನಲ್ಲಿ ಸ್ಪಷ್ಟ ಧ್ವನಿ ಸಂದೇಶ ಕೇಳಿಸಿ',
    powerBudgetTitle: 'ವಿದ್ಯುತ್ ಕಡಿತ ಪವರ್ ಬಜೆಟ್',
    availableLabel: 'ಲಭ್ಯ',
    demandLabel: 'ಬೇಡಿಕೆ',
    marginLabel: 'ಸುರಕ್ಷತಾ ಅಂತರ',
    colFeederLoad: 'ಉಪಕರಣ / ಫೀಡರ್',
    colKw: 'kW',
    colAction: 'ಕ್ರಮ',
    colWindow: 'ಸಮಯ',
  },
  savingsTable: {
    title: 'ಅಂದಾಜು ಉಳಿತಾಯ: ಡೀಸೆಲ್ ಜನರೇಟರ್ vs ಸ್ಮಾರ್ಟ್ ಸೋಲಾರ್-ಗ್ರಿಡ್',
    feederCut: 'ವಿದ್ಯುತ್ ಕಡಿತ',
    perDay: 'ಪ್ರತಿ ದಿನ',
    monthly: '30-ದಿನ ಮಾಸಿಕ',
    annual: '12-ತಿಂಗಳ ವಾರ್ಷಿಕ',
    totalSavings: 'ಒಟ್ಟು ಅಂದಾಜು FPO ಉಳಿತಾಯ',
    totalReductionSuffix: 'ಕಡಿಮೆ ವೆಚ್ಚ ಮತ್ತು ಬೆಳೆ ನಷ್ಟ',
    directEnergySavings: 'ನೇರ ಇಂಧನ ಮತ್ತು ವಿದ್ಯುತ್ ಉಳಿತಾಯ',
    directEnergySub: 'ಡೀಸೆಲ್, ಜನರೇಟರ್ ಸೇವೆ ಮತ್ತು ಪೀಕ್ ಬಿಲ್',
    dieselCarbonAvoided: 'ಡೀಸೆಲ್ ಮತ್ತು ಕಾರ್ಬನ್ ಉಳಿತಾಯ',
    co2PreventedSuffix: 'ಕೆಜಿ CO₂ ಹೊರಸೂಸುವಿಕೆ ತಡೆಗಟ್ಟಲಾಗಿದೆ',
    colMetric: 'ವೆಚ್ಚ ಮತ್ತು ಪರಿಣಾಮ',
    colDieselBaseline: 'ಡೀಸೆಲ್ ಜನರೇಟರ್',
    colOptimizedSolar: 'ಸ್ಮಾರ್ಟ್ ಸೋಲಾರ್-ಗ್ರಿಡ್',
    colProjectedSavings: 'FPO ಉಳಿತಾಯ',
    subtotalEnergy: 'ಉಪ-ಒಟ್ಟು: ನೇರ ಇಂಧನ ಮತ್ತು ವಿದ್ಯುತ್ ವೆಚ್ಚ',
    totalImpact: 'ಒಟ್ಟು ನಿರ್ವಹಣೆ ಮತ್ತು ಬೆಳೆ ನಷ್ಟ ಪರಿಣಾಮ',
    netReduction: 'ಒಟ್ಟು ಕಡಿತ',
  },
  advisory: {
    title: 'ಲೈವ್ ಮಂಡಿ ದರ, ಹವಾಮಾನ ಮತ್ತು ಫೀಡರ್ ಮಾಹಿತಿ',
    subtitleIdle: 'ವೆಬ್-ಪರಿಶೀಲಿತ ಹವಾಮಾನ ಎಚ್ಚರಿಕೆ, APMC ಮಂಡಿ ದರ ಮತ್ತು ಗ್ರಾಮೀಣ ಫೀಡರ್ ಸುದ್ದಿ',
    emptyBodyPrefix: 'ಲೈವ್ ವೆಬ್ ಮಾಹಿತಿ ಪಡೆಯಿರಿ — ಸ್ಥಳ:',
    emptyBodySuffix: 'ಬಿಸಿಲಿನ ಎಚ್ಚರಿಕೆ, APMC ಮಂಡಿ ದರಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಸೋಲಾರ್/ಫೀಡರ್ ನವೀಕರಣಗಳನ್ನು ಒಳಗೊಂಡಿದೆ.',
    verifiedSources: 'ಪರಿಶೀಲಿಸಿದ ವೆಬ್ ಮೂಲಗಳು',
  },
  guide: {
    pageTitle: 'ಗ್ರಾಮೀಣಶಕ್ತಿ AI ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ — ಬಳಕೆದಾರ ಮಾರ್ಗದರ್ಶಿ',
    pageSubtitle: 'ಕೋಲ್ಡ್-ರೂಮ್ ಆಪರೇಟರ್, FPO ವ್ಯವಸ್ಥಾಪಕ ಮತ್ತು ರೈತರಿಗಾಗಿ ಸರಳ ವೀಡಿಯೊ ಮಾರ್ಗದರ್ಶಿ, ಚಿತ್ರ ಸೂಚನೆಗಳು ಮತ್ತು ದೈನಂದಿನ ಪಟ್ಟಿ.',
    filterLabel: 'ನಿಮ್ಮ ಪಾತ್ರ ಆಯ್ಕೆಮಾಡಿ',
    roles: {
      all: 'ಎಲ್ಲಾ ಪಾತ್ರಗಳು',
      operator: 'ಕೋಲ್ಡ್-ರೂಮ್ ಆಪರೇಟರ್',
      manager: 'FPO ವ್ಯವಸ್ಥಾಪಕ',
      customer: 'ರೈತರು / ಮಂಡಿ',
    },
    visualSectionTitle: 'ಹಂತ-ಹಂತದ ಚಿತ್ರ ಮಾರ್ಗದರ್ಶಿ',
    visualSectionSubtitle: 'ಸರಳ ಚಿತ್ರ ಸೂಚನೆಗಳನ್ನು ನೋಡಿ ಮತ್ತು ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಆ ಪುಟಕ್ಕೆ ಹೋಗಿ.',
    playbooksTitle: 'ಪಾತ್ರವಾರು ದೈನಂದಿನ ಉತ್ತಮ ಅಭ್ಯಾಸಗಳು',
    playbooksSubtitle: 'FPO ತಂಡಗಳಿಗಾಗಿ ಸರಳ ಮತ್ತು ಉಪಯುಕ್ತ ಪರಿಶೀಲನಾ ಪಟ್ಟಿ.',
    tryThisNow: 'ಈಗ ಪ್ರಯತ್ನಿಸಿ',
  },
  map: {
    pageTitle: 'ಹತ್ತಿರದ APMC ಮಂಡಿ ಮತ್ತು ಕೋಲ್ಡ್-ಸ್ಟೋರೇಜ್ ನಕ್ಷೆ',
    pageSubtitle: 'ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಹತ್ತಿರದ APMC ಮಾರುಕಟ್ಟೆ ಮತ್ತು ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಹುಡುಕಿ ಹಾಗೂ ರಸ್ತೆ ಪ್ರಯಾಣ ಸಮಯ ತಿಳಿಯಿರಿ.',
    searchPlaceholder: 'APMC ಮಂಡಿ, ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಅಥವಾ ಸೋಲಾರ್ ಹಬ್ ಹುಡುಕಿ...',
    searchButton: 'ಪ್ರದೇಶ ಹುಡುಕಿ',
    discoveredTitle: 'ಹತ್ತಿರದ ಪರಿಶೀಲಿಸಿದ ಕೇಂದ್ರಗಳು',
    transitTitle: 'ಕೋಲ್ಡ್-ಚೈನ್ ಪ್ರಯಾಣ ಸಮಯ',
    transitButton: 'ಪ್ರಯಾಣ ಸಮಯ',
  },
  twin3d: {
    title: '3D ಸೋಲಾರ್ ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ಡಿಜಿಟಲ್ ಟ್ವಿನ್',
    cutawayOn: 'ಛಾವಣಿ ಮುಚ್ಚಿ',
    cutawayOff: 'ಕೋಲ್ಡ್ ರೂಮ್ ಒಳಗೆ ನೋಡಿ',
    hideDock: 'ನಿಯಂತ್ರಣ ಮರೆಮಾಡಿ',
    showControls: '3D ನಿಯಂತ್ರಣಗಳು',
    hourLabel: 'ದಿನದ ಸಮಯ',
    presets: {
      overview: 'ಪೂರ್ಣ ನೋಟ',
      coldroom: 'ಕೋಲ್ಡ್ ರೂಮ್',
      solar: 'ಸೋಲಾರ್ ಪ್ಯಾನೆಲ್',
      battery: 'ಬ್ಯಾಟರಿ ಕೊಠಡಿ',
      loads: 'ಗ್ರಾಮ ಲೋಡ್‌ಗಳು',
    },
  },
  intake: {
    pageTitle: 'ಫೀಲ್ಡ್ ಫೋಟೋ ಮತ್ತು ಧ್ವನಿ ಇನ್‌ಟೇಕ್',
    pageSubtitle: 'ಸೋಲಾರ್ ಇನ್ವರ್ಟರ್, ಕೋಲ್ಡ್-ರೂಮ್ ಮೀಟರ್ ಅಥವಾ ಮಂಡಿ ರಶೀದಿ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ — ಅಥವಾ ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಹೇಳಿ.',
    photoStepTitle: '01. ಮೀಟರ್ ಅಥವಾ ಮಂಡಿ ರಶೀದಿ ಫೋಟೋ',
    uploadPhoto: 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    samplePhotosLabel: 'ಅಥವಾ ಸಿದ್ಧ ಗ್ರಾಮೀಣ ಸ್ಯಾಂಪಲ್ ಆಯ್ಕೆಮಾಡಿ',
    voiceStepTitle: '02. ಆಪರೇಟರ್ ಧ್ವನಿ ಅಥವಾ ಪಠ್ಯ ಟಿಪ್ಪಣಿ',
    recordVoice: 'ಧ್ವನಿ ಟಿಪ್ಪಣಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ',
    stopRecording: 'ರೆಕಾರ್ಡಿಂಗ್ ನಿಲ್ಲಿಸಿ',
    insertSampleNote: 'ಸ್ಯಾಂಪಲ್ ಟಿಪ್ಪಣಿ ಸೇರಿಸಿ',
    extractButton: 'ಅಳತೆಗಳನ್ನು ಪಡೆಯಿರಿ',
    extractingButton: 'ಫೋಟೋ ಮತ್ತು ಟಿಪ್ಪಣಿ ಓದುತ್ತಿದೆ...',
    applyAndRun: 'ಅಳತೆ ಅನ್ವಯಿಸಿ ಏಜೆಂಟ್ ಚಲಾಯಿಸಿ',
    outputTitle: 'ಪಡೆದ ಲೈವ್ ಅಳತೆಗಳು',
  },
  supportAgent: {
    fabLabel: 'FPO ಸಹಾಯ ಏಜೆಂಟ್',
    fabSubLabel: 'ಧ್ವನಿ ಮತ್ತು ಚಾಟ್',
    fabLiveActive: 'ಲೈವ್ ಧ್ವನಿ ಸಕ್ರಿಯ',
    drawerTitle: 'FPO ಸಹಾಯ ಏಜೆಂಟ್',
    textChatTab: 'ಪಠ್ಯ ಚಾಟ್',
    liveVoiceTab: 'ಲೈವ್ ಧ್ವನಿ',
    modelLabel: 'ವಿಧಾನ',
    googleSearch: 'ಲೈವ್ ವೆಬ್ ಹುಡುಕಾಟ',
    chatIntroPrefix: 'ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ — ಕೇಂದ್ರ:',
    chatIntroSuffix: 'ಅಥವಾ ಹ್ಯಾಂಡ್ಸ್-ಫ್ರೀ ನಿಯಂತ್ರಣಕ್ಕಾಗಿ ಲೈವ್ ಧ್ವನಿ ಆಯ್ಕೆಮಾಡಿ.',
    suggestedQuestions: 'ತ್ವರಿತ ಪ್ರಶ್ನೆಗಳು',
    chatPlaceholder: 'ಲೋಡ್ ಶಿಫ್ಟಿಂಗ್, ತಂಪಾಗಿಸುವಿಕೆ ಅಥವಾ ಮಂಡಿ ದರ ಕೇಳಿ...',
    voiceTitleIdle: 'ಹ್ಯಾಂಡ್ಸ್-ಫ್ರೀ ಲೈವ್ ಧ್ವನಿ ಆದೇಶಗಳು',
    voiceTitleConnecting: 'ಲೈವ್ ಧ್ವನಿ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ...',
    voiceTitleListening: 'ಧ್ವನಿ ಆದೇಶ ಕೇಳುತ್ತಿದೆ',
    voiceTitleSpeaking: 'ಉತ್ತರ ಹೇಳುತ್ತಿದೆ...',
    voiceTitleReady: 'ಲೈವ್ ಧ್ವನಿ ಸಂಪರ್ಕವಾಗಿದೆ',
    startVoiceBtn: 'ಲೈವ್ ಧ್ವನಿ ಆರಂಭಿಸಿ',
    muteMic: 'ಮೈಕ್ ಮ್ಯೂಟ್ ಮಾಡಿ',
    unmuteMic: 'ಮೈಕ್ ಆನ್ ಮಾಡಿ',
    endCall: 'ಮುಗಿಸಿ',
    voiceIntro:
      'ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಮರಾಠಿಯಲ್ಲಿ ಸಹಜವಾಗಿ ಮಾತನಾಡಿ. ಸಹಾಯಕ ಧ್ವನಿಯಲ್ಲಿ ಉತ್ತರಿಸಿ ಆ್ಯಪ್ ಆದೇಶಗಳನ್ನು ನಿರ್ವಹಿಸುತ್ತದೆ.',
    supportedCommandsTitle: 'ಈ ಆದೇಶಗಳನ್ನು ಹೇಳಿ ಪ್ರಯತ್ನಿಸಿ',
    tapOrSpeak: 'ಟ್ಯಾಪ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ',
    speakAfterStart: 'ಮೊದಲು ಸೆಷನ್ ಆರಂಭಿಸಿ',
    voiceInputPlaceholderConnected: 'ಮಾತನಾಡಿ ಅಥವಾ ಧ್ವನಿ ಆದೇಶ ಟೈಪ್ ಮಾಡಿ...',
    voiceInputPlaceholderIdle: 'ಆದೇಶ ನೀಡಲು ಲೈವ್ ಧ್ವನಿ ಆರಂಭಿಸಿ...',
    commandExecutedTitle: 'ಧ್ವನಿ ಆದೇಶ ಪೂರ್ಣಗೊಂಡಿದೆ',
    suggestedVoiceCommands: [
      'ಮಂಡ್ಯ ಬಾಳೆಹಣ್ಣು ಕೋಲ್ಡ್-ಸ್ಟೋರ್‌ಗೆ ಬದಲಾಯಿಸಿ',
      'ಬ್ಯಾಟರಿ ಚಾರ್ಜ್ 28 ಶೇಕಡಾ ಹೊಂದಿಸಿ',
      'ಬಳಕೆದಾರ ಮಾರ್ಗದರ್ಶಿ ಟ್ಯಾಬ್ ತೆರೆಯಿರಿ',
      'ಈಗ ಲೋಡ್ ಏಜೆಂಟ್ ಚಲಾಯಿಸಿ',
      '3D ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ವೀಕ್ಷಣೆ ತೆರೆಯಿರಿ',
      'FPO PDF ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
    ],
  },
  regionalPerformance: {
    title: 'ಪ್ರಾದೇಶಿಕ ಕಾರ್ಯಕ್ಷಮತೆ',
    subtitle:
      'ಸಂಪರ್ಕಿತ ಎಲ್ಲಾ FPO ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ಕೇಂದ್ರಗಳ ಒಟ್ಟು ಶಕ್ತಿ ದಕ್ಷತೆ, ಸೋಲಾರ್ ಬಳಕೆ ಮತ್ತು ದೈನಂದಿನ ಉಳಿತಾಯದ ಹೋಲಿಕೆ.',
    connectedSitesSuffix: 'ಸಂಪರ್ಕಿತ ಮೈಕ್ರೋ-ಗ್ರಿಡ್‌ಗಳು',
    liveSyncedNote: 'ಲೈವ್ ಸ್ಲೈಡರ್ ಬದಲಾವಣೆಗಳು ತಕ್ಷಣ ನವೀಕರಿಸುತ್ತವೆ',
    tabEfficiency: 'ಶಕ್ತಿ ದಕ್ಷತೆ',
    tabHourly: '24 ಗಂಟೆ ಲೋಡ್',
    tabSavings: 'ಉಳಿತಾಯ ಮತ್ತು ಡೀಸೆಲ್',
    compareSitesLabel: 'ಹೋಲಿಕೆಯಲ್ಲಿರುವ ಕೇಂದ್ರಗಳು',
    compareAllBtn: 'ಎಲ್ಲವನ್ನೂ ಹೋಲಿಸಿ',
    kpiFleetEfficiency: 'ಒಟ್ಟು ಪ್ರಾದೇಶಿಕ ಶಕ್ತಿ ದಕ್ಷತೆ',
    kpiTargetPrefix: 'ಗುರಿ',
    kpiTopSitePrefix: 'ಅಗ್ರ',
    kpiCombinedSolar: 'ಒಟ್ಟು ಸೋಲಾರ್ ಉತ್ಪಾದನೆ',
    kpiCapacityFactorSuffix: 'ಸೋಲಾರ್ ಸಾಮರ್ಥ್ಯ ಬಳಕೆ',
    kpiDailySavings: 'ಒಟ್ಟು ದೈನಂದಿನ ಉಳಿತಾಯ',
    kpiSpoilageProtectedPrefix: 'ಬೆಳೆ ರಕ್ಷಣೆ',
    kpiDieselCo2: 'ಡೀಸೆಲ್ ಮತ್ತು CO₂ ಉಳಿತಾಯ',
    kpiCo2AvoidedSuffix: 'CO₂ ತಪ್ಪಿಸಲಾಗಿದೆ',
    chartEfficiencyHeading: 'ಕೇಂದ್ರವಾರು ಶಕ್ತಿ ದಕ್ಷತೆ ಹೋಲಿಕೆ (%)',
    chartEfficiencySub:
      'ಸೋಲಾರ್ ಬಳಕೆ, ಡೀಸೆಲ್ ಉಳಿತಾಯ, ಬ್ಯಾಟರಿ ಮೀಸಲು ಮತ್ತು ಪೀಕ್ ಲೋಡ್ ನಿಯಂತ್ರಣದ ಸಂಯೋಜಿತ ಅಂಕ.',
    chartHourlyHeading: '24 ಗಂಟೆಗಳ ಒಟ್ಟು ಸೋಲಾರ್ vs ಸ್ಮಾರ್ಟ್ ಲೋಡ್',
    chartHourlySub:
      'ಆಯ್ದ ಕೇಂದ್ರಗಳ ಒಟ್ಟು ಸೋಲಾರ್ ಉತ್ಪಾದನೆ (kW), ಸ್ಮಾರ್ಟ್ ಲೋಡ್ (kW) ಮತ್ತು ಸರಾಸರಿ ಬ್ಯಾಟರಿ SOC (%).',
    chartSavingsHeading: 'ದೈನಂದಿನ FPO ಉಳಿತಾಯ (₹) ಮತ್ತು ಡೀಸೆಲ್ ಉಳಿತಾಯ (L)',
    chartSavingsSub:
      'ವಿದ್ಯುತ್ ಕಡಿತದ ದಿನದಲ್ಲಿ ಇಂಧನ, ದರ ಮತ್ತು ಬೆಳೆ ಹಾನಿ ತಡೆಗಟ್ಟುವಿಕೆಯಿಂದ ಉಳಿತಾಯ.',
    seriesEfficiency: 'ಶಕ್ತಿ ದಕ್ಷತೆ (%)',
    seriesSolarUtil: 'ಸೋಲಾರ್ ಬಳಕೆ (%)',
    seriesBatteryFloor: 'ಕನಿಷ್ಠ ಬ್ಯಾಟರಿ (%)',
    seriesFleetSolarKw: 'ಒಟ್ಟು ಸೋಲಾರ್ (kW)',
    seriesFleetLoadKw: 'ಸ್ಮಾರ್ಟ್ ಲೋಡ್ (kW)',
    seriesAvgSocPct: 'ಸರಾಸರಿ ಬ್ಯಾಟರಿ SOC (%)',
    seriesDailySavingsInr: 'ದೈನಂದಿನ ಉಳಿತಾಯ (₹)',
    seriesDieselLiters: 'ಡೀಸೆಲ್ ಉಳಿತಾಯ (L)',
    targetBenchmarkLabel: '80% ಗುರಿ',
    headToHeadTitle: 'ನೇರ ಕೇಂದ್ರ ಹೋಲಿಕೆ',
    headToHeadSub: 'ಯಾವುದೇ ಎರಡು ಸಂಪರ್ಕಿತ FPO ಕೇಂದ್ರಗಳನ್ನು ನೇರವಾಗಿ ಹೋಲಿಸಿ.',
    siteALabel: 'ಮುಖ್ಯ ಕೇಂದ್ರ',
    siteBLabel: 'ಹೋಲಿಕೆ ಕೇಂದ್ರ',
    deltaEfficiency: 'ಶಕ್ತಿ ದಕ್ಷತೆ ವ್ಯತ್ಯಾಸ',
    deltaSolarUtil: 'ಸೋಲಾರ್ ಬಳಕೆ ವ್ಯತ್ಯಾಸ',
    deltaBatteryFloor: 'ಬ್ಯಾಟರಿ ಮೀಸಲು ವ್ಯತ್ಯಾಸ',
    deltaDailySavings: 'ದೈನಂದಿನ ಉಳಿತಾಯ ವ್ಯತ್ಯಾಸ',
    deltaHoldover: 'ತಂಪು ಅವಧಿ ಲಾಭ',
    switchToSiteBtn: 'ಕಮಾಂಡ್ ಸೆಂಟರ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ',
    activeSiteTag: 'ಸಕ್ರಿಯ ಕೇಂದ್ರ',
    tableTitle: 'ಸಂಪರ್ಕಿತ FPO ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ಕೇಂದ್ರಗಳ ವಿವರ',
    colSite: 'FPO ಕೇಂದ್ರ ಮತ್ತು ಜಿಲ್ಲೆ',
    colCrop: 'ಸಂಗ್ರಹಿತ ಬೆಳೆ',
    colEfficiency: 'ದಕ್ಷತೆ',
    colSolarOutput: 'ಸೋಲಾರ್ ಉತ್ಪಾದನೆ',
    colBatteryFloor: 'ಕನಿಷ್ಠ SOC',
    colDailySavings: 'ದೈನಂದಿನ ಉಳಿತಾಯ',
    colAction: 'ಕ್ರಿಯೆ',
    inspectSiteBtn: 'ಕೇಂದ್ರ ನೋಡಿ',
    currentlyActiveLabel: 'ಸಕ್ರಿಯ',
  },
  footer: {
    left: 'ಗ್ರಾಮೀಣಶಕ್ತಿ AI · ಗ್ರಾಮೀಣ ಮೈಕ್ರೋ-ಗ್ರಿಡ್ ಮತ್ತು ಕೋಲ್ಡ್-ಚೈನ್ ನಿರ್ವಹಣೆ',
    right: 'ಸ್ಮಾರ್ಟ್ ಸೋಲಾರ್ ಪ್ರೀ-ಕೂಲಿಂಗ್, ಲೈವ್ ಧ್ವನಿ ನಿಯಂತ್ರಣ ಮತ್ತು ಸ್ಥಳೀಯ ಭಾಷೆಯ ಸೂಚನೆಗಳು',
  },
};

const MR_COPY: UiCopy = {
  brandName: 'ग्रामीणशक्ती AI',
  nav: {
    command: 'कमांड सेंटर',
    guide: 'वापरकर्ता मार्गदर्शक',
    map: 'मंडी नकाशा',
    twin3d: '3D मायक्रो-ग्रिड',
    intake: 'फील्ड इनटेक',
  },
  actions: {
    runLoadAgent: 'लोड एजंट चालवा',
    runningAgent: 'नियोजन सुरू आहे...',
    downloadReport: 'अहवाल डाउनलोड करा',
    generatingReport: 'अहवाल तयार होत आहे...',
    quickRiskCheck: 'त्वरित धोका तपासणी',
    checkingRisk: 'तपासणी सुरू...',
    runDecisionGate: 'सुरक्षा तपासणी चालवा',
    scoringGate: 'तपासत आहे...',
    runLoadAgentNow: 'डिस्पॅच योजना तयार करा',
    approveDispatch: 'मंजूर करा आणि लागू करा',
    approvedForDispatch: 'डिस्पॅच मंजूर झाले',
    holdManualReview: 'तपासणीसाठी थांबवा',
    generateAudioPrefix: 'मराठी ऑडिओ ऐका',
    synthesizingAudio: 'ऑडिओ तयार होत आहे...',
    downloadWav: 'WAV डाउनलोड करा',
    fetchLiveAdvisory: 'ताजे मंडी व हवामान अपडेट घ्या',
    searchingWeb: 'माहिती शोधत आहे...',
    scheduleTechnician: 'तंत्रज्ञ भेट बुक करा',
    rescheduleTechnician: 'भेटीची वेळ बदला',
    viewDegradation: 'बॅटरी आरोग्य पहा',
    downloadIcs: 'कॅलेंडर (.ics)',
    emailDispatch: 'ईमेल प्रत',
  },
  commandCenter: {
    title: 'ग्रामीण मायक्रो-ग्रिड आणि कोल्ड-चेन कमांड सेंटर',
    subtitle:
      'सोलर प्री-कूलिंग, हँड्स-फ्री व्हॉईस कमांड आणि स्थानिक भाषेतील सूचनांनी ताजी पिके खराब होण्यापासून व वीज कपातीपासून वाचवा.',
    languageLabel: 'भाषा निवडा',
    reportReadyPrefix: 'ऑफलाइन PDF अहवाल तयार आहे',
    liveVoiceCommandPrefix: 'व्हॉईस कमांड',
  },
  videoIntro: {
    heading: 'जलद वापर मार्गदर्शक व्हिडिओ',
    subheading: 'कोल्ड स्टोरेज, सोलर बॅटरी आणि मंडी पिकांचे संरक्षण कसे करावे ते 60 सेकंदांत शिका',
    openFullGuide: 'संपूर्ण मार्गदर्शक उघडा',
    hideVideo: 'व्हिडिओ लपवा',
    watchVideo: 'व्हिडिओ पहा',
    playWalkthrough: 'मार्गदर्शक व्हिडिओ चालवा',
    play: 'चालवा',
    pause: 'थांबवा',
    voice: 'आवाज',
    chapters: {
      'ch-how-it-works': {
        shortTab: '01. कसे काम करते',
        title: 'ग्रामीणशक्ती AI कसे काम करते (4 सोपे टप्पे)',
        summary:
          'सोलर, बॅटरी आणि कोल्ड-रूमच्या थेट नोंदींवरून वीज कपातीपूर्वी प्री-कूलिंग योजना आणि मराठी ऑडिओ सूचना तयार करा.',
        steps: [
          {
            title: '01. थेट साइट नोंदी भरा',
            caption: 'FPO केंद्र निवडा, स्लायडर बदला किंवा सोलर इन्व्हर्टर व मंडी पावतीचा फोटो अपलोड करा.',
          },
          {
            title: '02. तापमान व सोलर आलेख पहा',
            caption: 'दुपारच्या सोलर प्री-कूलिंगमुळे थंडावा किती तास जास्त टिकतो आणि बॅटरी कशी सुरक्षित राहते ते पहा.',
          },
          {
            title: '03. स्मार्ट लोड एजंट चालवा',
            caption: 'वीज कपातीच्या वेळी जड पंप पुढे ढकलून कोल्ड रूम व पिकांच्या संरक्षणाची योजना तयार करा.',
          },
          {
            title: '04. ऑडिओ सूचना ऐका व PDF घ्या',
            caption: 'कर्मचाऱ्यांसाठी मराठीत ऑडिओ सूचना चालवा आणि ऑफलाइन PDF अहवाल डाउनलोड करा.',
          },
        ],
      },
      'ch-operator-routine': {
        shortTab: '02. ऑपरेटर दिनक्रम',
        title: 'कोल्ड-रूम ऑपरेटरची दैनंदिन कार्यपद्धती',
        summary:
          'सोपी 3 मिनिटांची पद्धत: मीटरचा फोटो काढा, आपल्या भाषेत नोंद बोला आणि प्री-कूलिंग सुरू करा.',
        steps: [
          {
            title: '01. मीटरचा फोटो अपलोड करा',
            caption: 'फील्ड इनटेक टॅब उघडून सोलर इन्व्हर्टर किंवा कोल्ड रूम मीटरचा फोटो अपलोड करा.',
          },
          {
            title: '02. आपल्या भाषेत व्हॉईस नोट बोला',
            caption: 'वीज कपात किंवा नवीन आवक माहिती मराठी, हिंदी, कन्नड किंवा इंग्रजीत रेकॉर्ड करा.',
          },
          {
            title: '03. नोंदी लागू करून प्री-कूलिंग करा',
            caption: 'मिळालेले आकडे तपासून दुपारच्या सोलर विजेवर कोल्ड रूम सुरक्षितपणे थंड करा.',
          },
          {
            title: '04. कर्मचाऱ्यांसाठी ऑडिओ चालवा',
            caption: 'स्पीकरवर मराठी ऑडिओ चालवून पंप आणि गेट कर्मचाऱ्यांना अचूक वेळा कळवा.',
          },
        ],
      },
      'ch-manager-playbook': {
        shortTab: '03. व्यवस्थापक मार्गदर्शक',
        title: 'FPO व्यवस्थापक निर्णय, अलर्ट आणि बचत',
        summary:
          'लोड शिफ्टिंगला मंजुरी द्या, 15-दिवसांच्या बॅटरी अलर्टवर कृती करा, डिझेल विरुद्ध सोलर बचत पहा आणि PDF अहवाल घ्या.',
        steps: [
          {
            title: '01. बॅटरी अलर्ट तपासा',
            caption: '15 दिवसांत सर्व्हिस आवश्यक असल्यास वरील बॅनरवरून थेट तंत्रज्ञ भेट बुक करा.',
          },
          {
            title: '02. लोड शिफ्टिंगला मंजुरी द्या',
            caption: 'सिंचन पंप किंवा गिरणी थांबवण्यापूर्वी सुरक्षा तपासणी पाहून मंजुरी द्या.',
          },
          {
            title: '03. डिझेल विरुद्ध सोलर बचत पहा',
            caption: 'दैनिक, मासिक आणि वार्षिक बचत तक्त्याद्वारे FPO सदस्यांना स्पष्ट फायदा दाखवा.',
          },
          {
            title: '04. ऑफलाइन PDF अहवाल डाउनलोड करा',
            caption: 'पीक शेल्फ-लाइफ मानके आणि बॅटरी आरोग्य आलेखासह प्रिंट-तयार अहवाल मिळवा.',
          },
        ],
      },
      'ch-customer-value': {
        shortTab: '04. शेतकरी व मंडी',
        title: 'शेतकरी पीक संरक्षण आणि मंडी मार्ग',
        summary:
          'उन्हाळ्यात पिकाचा दर्जा टिकवा, ताजे मंडी भाव पहा आणि जवळच्या APMC केंद्रांपर्यंतचा प्रवास वेळ जाणा.',
        steps: [
          {
            title: '01. पीक संरक्षण वेळ तपासा',
            caption: 'वीज कपातीदरम्यान किती तास अतिरिक्त थंडावा आणि किती रुपयांचे पीक वाचले ते पहा.',
          },
          {
            title: '02. जवळचा मंडी नकाशा पहा',
            caption: 'थेट Google नकाशावर आपल्या जिल्ह्यातील APMC मंडी आणि कोल्ड स्टोरेज शोधा.',
          },
          {
            title: '03. वाहतूक वेळ तपासा',
            caption: 'मंडी ते कोल्ड स्टोरेज अंतर व वेळ जाणून पीक ताजे बाजारात पोहोचवा.',
          },
          {
            title: '04. 3D मायक्रो-ग्रिड मॉडेल पहा',
            caption: 'सोलर पॅनेल, कोल्ड रूम, बॅटरी कक्ष आणि गावातील लाईन्स 3D मध्ये पहा.',
          },
        ],
      },
    },
  },
  controls: {
    sectionTitle: 'थेट साइट नियंत्रण',
    presetsLabel: 'FPO कोल्ड-स्टोरेज केंद्र निवडा',
    scheduledCutLabel: 'नियोजित वीज कपात',
    presetNames: {
      'nashik-tomato-fpo': 'नाशिक टोमॅटो FPO',
      'mandya-banana-hub': 'मंड्या केळी कोल्ड-स्टोअर',
      'solapur-grape-grid': 'सोलापूर द्राक्षे मायक्रो-ग्रिड',
    },
    batterySoc: 'बॅटरी चार्ज पातळी',
    batteryMin: '15% कमी',
    batteryMax: '98% पूर्ण',
    coldRoomTemp: 'कोल्ड-रूम तापमान',
    optimalLabel: 'योग्य',
    criticalLabel: 'मर्यादा',
    ambientHeat: 'बाहेरील उष्णतेचे तापमान',
    mildLabel: '24°C सौम्य',
    severeLabel: '48°C तीव्र उन्हाळा',
    storedCrop: 'साठवलेले पीक',
    farmGateLabel: 'शेतभाव मूल्य',
    mandiLoad: 'एकूण पीक साठा',
    feederCutStart: 'वीज कपात सुरू वेळ',
    outageDuration: 'वीज कपात कालावधी',
    irrigationPump: 'सिंचन पंप लोड',
    idleLabel: '0 kW बंद',
    threePhaseLabel: '15 kW पूर्ण',
    hrsUnit: 'तास',
    hrUnit: 'तास',
    mtUnit: 'टन',
    kwhBank: 'kWh बॅटरी',
    kwpSolar: 'kWp सोलर',
    dieselLabel: 'डिझेल',
  },
  kpis: {
    holdoverGain: 'अतिरिक्त थंडावा संरक्षण',
    spoilageHorizon: 'सुरक्षित कालावधी',
    cropValueProtected: 'वाचवलेल्या पिकाचे मूल्य',
    savedLabel: 'किलो सुरक्षित',
    lossLabel: 'नुकसान',
    dieselAvoided: 'डिझेलची बचत',
    fuelLabel: 'इंधन',
    tariffLabel: 'बिल बचत',
    batteryFloor: 'किमान बॅटरी पातळी',
    vsBase: 'नेहमीपेक्षा चांगली',
    riskLabel: 'धोका',
    brownoutPrevented: 'वीज सुरक्षित',
    reserveTight: 'राखीव कमी',
  },
  charts: {
    thermalTitle: '24-तास कोल्ड-रूम तापमान आलेख',
    preCoolTarget: 'प्री-कूल लक्ष्य',
    criticalTemp: 'खराब होण्याची मर्यादा',
    preCooledLegend: 'प्री-कूलिंगसह',
    baselineLegend: 'प्री-कूलिंगशिवाय',
    thermalHint: 'हिरवा भाग: प्री-कूलिंग · लाल भाग: वीज कपात',
    hoverInspect: 'तासाची माहिती पाहण्यासाठी माउस न्या',
    solarTitle: 'सोलर वीज आणि बॅटरी पातळी (24 तास)',
    preCoolWindow: 'सर्वोत्तम प्री-कूल वेळ',
    reserveFloor: 'सुरक्षा मर्यादा 20%',
    optimizedSoc: 'स्मार्ट योजना',
    baseSoc: 'सामान्य वापर',
    wearTrend: 'बॅटरी झीज',
    solarHint: 'पिवळा भाग: सोलर निर्मिती · टिंब रेषा: बॅटरी झीज',
    peakAvoided: 'पीक लोड वाचवला',
    degradationTitle: '36-महिने बॅटरी आरोग्य आणि देखभाल अंदाज',
    degradationSub: 'दैनिक बॅटरी वापर आणि उष्णतेच्या ताणावर आधारित अपेक्षित बॅटरी आयुष्य.',
    loadShiftedSoh: 'स्मार्ट लोड शिफ्टिंगसह',
    unshiftedSoh: 'सामान्य वापर',
    maintThreshold: '80% सर्व्हिस मर्यादा',
    unshiftedDue: 'सामान्य सर्व्हिस वेळ',
    shiftedDue: 'स्मार्ट योजना सर्व्हिस वेळ',
    monthlyFade: 'मासिक क्षमता घट',
    recommendedAction: 'सुचवलेली कृती',
    degradationHint: 'जांभळा भाग: वाचवलेले बॅटरी आयुष्य · लाल भाग: सर्व्हिस आवश्यक (<80%)',
    hoverTrend: 'महिन्याची माहिती पाहण्यासाठी माउस न्या',
    healthyHorizon: 'निरोगी (>24 महिने)',
    planService: 'सर्व्हिस नियोजन (13–24 म.)',
    serviceSoon: 'लवकरच सर्व्हिस (≤12 म.)',
    urgentService: 'तातडीची सर्व्हिस (≤30 दिवस)',
    serviceIntervalGained: 'महिने अधिक बॅटरी आयुष्य',
    triggerFloor: '80% आरोग्यावर सर्व्हिस अलर्ट',
  },
  maintenanceBanner: {
    criticalTitle: 'तातडीची बॅटरी सर्व्हिस आवश्यक — उर्वरित दिवस:',
    warningTitle: 'बॅटरी देखभाल सूचना — सर्व्हिस आवश्यक:',
    dueBy: 'अंतिम तारीख',
    bodySuffix: 'वीज कपातीदरम्यान कोल्ड रूम बंद पडू नये म्हणून प्रमाणित तंत्रज्ञ भेट बुक करा.',
    scheduledTitle: 'तंत्रज्ञ भेट निश्चित झाली',
    minSoc: 'किमान बॅटरी',
    dailyDod: 'दैनिक वापर',
    thresholdBreaches: 'मर्यादा सूचना',
  },
  decisionGate: {
    title: 'स्मार्ट सुरक्षा तपासणी आणि ऑपरेटर मंजुरी',
    subtitleIdle: 'गावातील पंप किंवा गिरणी लोड बदलण्यापूर्वी तात्काळ सुरक्षा तपासणी.',
    emptyBody: 'प्री-कूलिंगची गरज, सर्वोत्तम धोरण, पीक धोका गुण आणि ऑपरेटर मंजुरी तपासण्यासाठी सुरक्षा तपासणी किंवा लोड एजंट चालवा.',
    immediatePreCool: 'प्री-कूल गरज',
    calibratedRoute: 'सुचवलेले धोरण',
    spoilageRisk: 'पीक व ग्रिड धोका',
    operatorSignOff: 'ऑपरेटर मंजुरी',
    triggered: 'आवश्यक',
    standby: 'सामान्य',
    approvalRequired: 'मंजुरी आवश्यक',
    safeAuto: 'स्वयं सुरक्षित',
    routeProbTitle: 'धोरण विश्वासार्हता तपशील',
    hitlControl: 'ऑपरेटर मंजुरी नियंत्रण',
    statusLabel: 'स्थिती',
  },
  dispatch: {
    planTitle: 'टप्प्याटप्प्याने ऑपरेटर डिस्पॅच योजना',
    planSubtitleIdle: 'तुमच्या भाषेत सोप्या आणि प्राधान्यक्रमाच्या सूचना मिळवण्यासाठी लोड एजंट चालवा.',
    runningMessage: 'कोल्ड रूम तापमान, सोलर निर्मिती आणि फीडर मर्यादा तपासत आहे...',
    emptyTitle: 'शिफ्ट योजना तयार करण्यासाठी सज्ज',
    emptyBodyPrefix: 'वरील स्लायडर बदला किंवा हे FPO केंद्र ठेवून टप्प्याटप्प्याने सूचना मिळवा — भाषा:',
    expectedImpact: 'अपेक्षित फायदा',
    audioTitle: 'स्थानिक भाषेतील ऑडिओ सूचना',
    audioSubtitle: 'कर्मचारी आणि पंप ऑपरेटरसाठी स्पीकरवर स्पष्ट आवाज संदेश चालवा',
    powerBudgetTitle: 'वीज कपात पॉवर बजेट',
    availableLabel: 'उपलब्ध',
    demandLabel: 'मागणी',
    marginLabel: 'सुरक्षा फरक',
    colFeederLoad: 'उपकरण / फीडर',
    colKw: 'kW',
    colAction: 'कृती',
    colWindow: 'वेळ',
  },
  savingsTable: {
    title: 'अपेक्षित बचत: डिझेल जनरेटर विरुद्ध स्मार्ट सोलर-ग्रिड',
    feederCut: 'वीज कपात',
    perDay: 'दररोज',
    monthly: '30-दिवस मासिक',
    annual: '12-महिने वार्षिक',
    totalSavings: 'एकूण अपेक्षित FPO बचत',
    totalReductionSuffix: 'कमी एकूण खर्च आणि पीक नुकसान',
    directEnergySavings: 'थेट इंधन व वीज बचत',
    directEnergySub: 'डिझेल, जनरेटर देखभाल आणि पीक बिल',
    dieselCarbonAvoided: 'डिझेल आणि कार्बन बचत',
    co2PreventedSuffix: 'किलो CO₂ उत्सर्जन टाळले',
    colMetric: 'खर्च आणि परिणाम',
    colDieselBaseline: 'डिझेल जनरेटर',
    colOptimizedSolar: 'स्मार्ट सोलर-ग्रिड',
    colProjectedSavings: 'FPO बचत',
    subtotalEnergy: 'उप-बेरीज: थेट ऊर्जा, डिझेल व वीज बिल',
    totalImpact: 'एकूण संचालन आणि पीक नुकसान परिणाम',
    netReduction: 'एकूण घट',
  },
  advisory: {
    title: 'थेट मंडी भाव, हवामान आणि फीडर अपडेट',
    subtitleIdle: 'वेब-सत्यापित हवामान सूचना, APMC मंडी दर आणि ग्रामीण फीडर बातम्या',
    emptyBodyPrefix: 'थेट वेब माहिती मिळवा — ठिकाण:',
    emptyBodySuffix: 'ज्यामध्ये उष्णतेचा इशारा, APMC मंडीचे ताजे दर आणि स्थानिक सोलर/फीडर माहिती समाविष्ट आहे.',
    verifiedSources: 'सत्यापित वेब स्रोत',
  },
  guide: {
    pageTitle: 'ग्रामीणशक्ती AI कसे काम करते — वापरकर्ता मार्गदर्शक',
    pageSubtitle: 'कोल्ड-रूम ऑपरेटर, FPO व्यवस्थापक आणि शेतकऱ्यांसाठी सोपे व्हिडिओ मार्गदर्शक, सचित्र संदर्भ आणि दैनंदिन यादी.',
    filterLabel: 'तुमची भूमिका निवडा',
    roles: {
      all: 'सर्व भूमिका',
      operator: 'कोल्ड-रूम ऑपरेटर',
      manager: 'FPO व्यवस्थापक',
      customer: 'शेतकरी / मंडी',
    },
    visualSectionTitle: 'टप्प्याटप्प्याने सचित्र कार्य मार्गदर्शक',
    visualSectionSubtitle: 'सोपे चित्र मार्गदर्शक पहा आणि एका क्लिकमध्ये थेट संबंधित स्क्रीनवर जा.',
    playbooksTitle: 'भूमिकेनुसार दैनंदिन सर्वोत्तम सवयी',
    playbooksSubtitle: 'व्यस्त FPO संघांसाठी सोपी व उपयुक्त तपासणी यादी.',
    tryThisNow: 'आत्ता वापरून पहा',
  },
  map: {
    pageTitle: 'जवळच्या APMC मंडी आणि कोल्ड-स्टोरेज नकाशा',
    pageSubtitle: 'तुमच्या जिल्ह्यातील सत्यापित APMC बाजार व कोल्ड स्टोरेज शोधा आणि रस्ते वाहतूक वेळ तपासा.',
    searchPlaceholder: 'APMC मंडी, कोल्ड स्टोरेज किंवा सोलर हब शोधा...',
    searchButton: 'परिसर शोधा',
    discoveredTitle: 'जवळची सत्यापित केंद्रे',
    transitTitle: 'कोल्ड-चेन प्रवास वेळ',
    transitButton: 'प्रवास वेळ',
  },
  twin3d: {
    title: '3D सोलर मायक्रो-ग्रिड डिजिटल ट्विन',
    cutawayOn: 'छत बंद करा',
    cutawayOff: 'कोल्ड रूम आतून पहा',
    hideDock: 'नियंत्रण लपवा',
    showControls: '3D नियंत्रणे',
    hourLabel: 'दिवसाची वेळ',
    presets: {
      overview: 'संपूर्ण आवार',
      coldroom: 'कोल्ड रूम',
      solar: 'सोलर पॅनेल',
      battery: 'बॅटरी कक्ष',
      loads: 'गावातील लोड',
    },
  },
  intake: {
    pageTitle: 'फील्ड फोटो आणि व्हॉईस इनटेक',
    pageSubtitle: 'सोलर इन्व्हर्टर, कोल्ड-रूम मीटर किंवा मंडी पावतीचा फोटो अपलोड करा — किंवा आवाजात नोंद बोला.',
    photoStepTitle: '01. मीटर किंवा मंडी पावतीचा फोटो',
    uploadPhoto: 'फोटो अपलोड करा',
    samplePhotosLabel: 'किंवा तयार ग्रामीण नमुना निवडा',
    voiceStepTitle: '02. ऑपरेटर व्हॉईस किंवा मजकूर नोंद',
    recordVoice: 'व्हॉईस नोट रेकॉर्ड करा',
    stopRecording: 'रेकॉर्डिंग थांबवा',
    insertSampleNote: 'नमुना नोंद भरा',
    extractButton: 'नोंदी काढा',
    extractingButton: 'फोटो व नोंद वाचत आहे...',
    applyAndRun: 'नोंदी लागू करून एजंट चालवा',
    outputTitle: 'काढलेल्या थेट नोंदी',
  },
  supportAgent: {
    fabLabel: 'FPO सहाय्य एजंट',
    fabSubLabel: 'व्हॉईस व चॅट',
    fabLiveActive: 'लाइव्ह व्हॉईस सुरू',
    drawerTitle: 'FPO सहाय्य एजंट',
    textChatTab: 'टेक्स्ट चॅट',
    liveVoiceTab: 'लाइव्ह व्हॉईस',
    modelLabel: 'मोड',
    googleSearch: 'थेट वेब शोध',
    chatIntroPrefix: 'कोणताही प्रश्न विचारा — केंद्र:',
    chatIntroSuffix: 'किंवा हँड्स-फ्री नियंत्रणासाठी लाइव्ह व्हॉईस निवडा.',
    suggestedQuestions: 'झटपट प्रश्न',
    chatPlaceholder: 'लोड शिफ्टिंग, कूलिंग किंवा मंडी भावाबद्दल विचारा...',
    voiceTitleIdle: 'हँड्स-फ्री लाइव्ह व्हॉईस कमांड',
    voiceTitleConnecting: 'लाइव्ह व्हॉईस जोडत आहे...',
    voiceTitleListening: 'व्हॉईस कमांड ऐकत आहे',
    voiceTitleSpeaking: 'उत्तर बोलत आहे...',
    voiceTitleReady: 'लाइव्ह व्हॉईस जोडले आहे',
    startVoiceBtn: 'लाइव्ह व्हॉईस सुरू करा',
    muteMic: 'माईक म्यूट करा',
    unmuteMic: 'माईक सुरू करा',
    endCall: 'बंद करा',
    voiceIntro:
      'मराठी, इंग्रजी, हिंदी किंवा कन्नडमध्ये सहज बोला. सहाय्यक बोलून उत्तर देईल आणि अ‍ॅपमधील कमांड चालवेल.',
    supportedCommandsTitle: 'या कमांड बोलून पहा',
    tapOrSpeak: 'टॅप करा किंवा बोला',
    speakAfterStart: 'प्रथम सत्र सुरू करा',
    voiceInputPlaceholderConnected: 'बोला किंवा व्हॉईस कमांड टाइप करा...',
    voiceInputPlaceholderIdle: 'कमांड देण्यासाठी लाइव्ह व्हॉईस सुरू करा...',
    commandExecutedTitle: 'व्हॉईस कमांड पूर्ण झाली',
    suggestedVoiceCommands: [
      'मंड्या केळी कोल्ड-स्टोअर निवडा',
      'बॅटरी चार्ज 28 टक्के सेट करा',
      'वापरकर्ता मार्गदर्शक टॅब उघडा',
      'आत्ता लोड एजंट चालवा',
      '3D मायक्रो-ग्रिड दृश्य उघडा',
      'FPO PDF अहवाल डाउनलोड करा',
    ],
  },
  regionalPerformance: {
    title: 'प्रादेशिक कामगिरी',
    subtitle:
      'सर्व जोडलेल्या FPO मायक्रो-ग्रिड केंद्रांची एकत्रित ऊर्जा कार्यक्षमता, सोलर वापर आणि दैनिक बचत तुलना.',
    connectedSitesSuffix: 'जोडलेली मायक्रो-ग्रिड केंद्रे',
    liveSyncedNote: 'लाइव्ह स्लायडर बदल त्वरित सिंक होतात',
    tabEfficiency: 'ऊर्जा कार्यक्षमता',
    tabHourly: '24 तास फ्लीट लोड',
    tabSavings: 'बचत व डिझेल',
    compareSitesLabel: 'तुलनेतील केंद्रे',
    compareAllBtn: 'सर्वांची तुलना करा',
    kpiFleetEfficiency: 'एकत्रित प्रादेशिक ऊर्जा कार्यक्षमता',
    kpiTargetPrefix: 'लक्ष्य',
    kpiTopSitePrefix: 'अव्वल',
    kpiCombinedSolar: 'एकूण सोलर उत्पादन',
    kpiCapacityFactorSuffix: 'सोलर क्षमता वापर',
    kpiDailySavings: 'एकूण दैनिक FPO बचत',
    kpiSpoilageProtectedPrefix: 'वाचवलेले पीक',
    kpiDieselCo2: 'डिझेल व CO₂ बचत',
    kpiCo2AvoidedSuffix: 'CO₂ उत्सर्जन टाळले',
    chartEfficiencyHeading: 'केंद्रनिहाय ऊर्जा कार्यक्षमता तुलना (%)',
    chartEfficiencySub:
      'सोलर वापर, डिझेल बचत, बॅटरी सुरक्षितता आणि पीक लोड शिफ्टिंग यांचा एकत्रित निर्देशांक.',
    chartHourlyHeading: '24 तास एकत्रित सोलर उत्पादन विरुद्ध स्मार्ट लोड',
    chartHourlySub:
      'निवडलेल्या केंद्रांचे एकूण सोलर उत्पादन (kW), स्मार्ट लोड (kW) आणि सरासरी बॅटरी SOC (%).',
    chartSavingsHeading: 'दैनिक FPO बचत (₹) आणि डिझेल बचत (लिटर)',
    chartSavingsSub:
      'वीज कपातीच्या दिवशी इंधन, दर आणि पीक संरक्षणातून झालेली प्रति केंद्र बचत.',
    seriesEfficiency: 'ऊर्जा कार्यक्षमता (%)',
    seriesSolarUtil: 'सोलर वापर (%)',
    seriesBatteryFloor: 'किमान बॅटरी (%)',
    seriesFleetSolarKw: 'एकूण सोलर (kW)',
    seriesFleetLoadKw: 'स्मार्ट लोड (kW)',
    seriesAvgSocPct: 'सरासरी बॅटरी SOC (%)',
    seriesDailySavingsInr: 'दैनिक बचत (₹)',
    seriesDieselLiters: 'डिझेल बचत (लि.)',
    targetBenchmarkLabel: '80% लक्ष्य',
    headToHeadTitle: 'थेट केंद्र तुलना',
    headToHeadSub: 'कोणत्याही दोन जोडलेल्या FPO केंद्रांची थेट तुलना करा.',
    siteALabel: 'मुख्य केंद्र',
    siteBLabel: 'तुलना केंद्र',
    deltaEfficiency: 'ऊर्जा कार्यक्षमता फरक',
    deltaSolarUtil: 'सोलर वापर फरक',
    deltaBatteryFloor: 'किमान बॅटरी फरक',
    deltaDailySavings: 'दैनिक बचत फरक',
    deltaHoldover: 'थंडावा कालावधी लाभ',
    switchToSiteBtn: 'कमांड सेंटरमध्ये उघडा',
    activeSiteTag: 'सक्रिय केंद्र',
    tableTitle: 'जोडलेल्या FPO मायक्रो-ग्रिड केंद्रांचा तपशील',
    colSite: 'FPO केंद्र व जिल्हा',
    colCrop: 'साठवलेले पीक',
    colEfficiency: 'कार्यक्षमता',
    colSolarOutput: 'सोलर उत्पादन',
    colBatteryFloor: 'किमान SOC',
    colDailySavings: 'दैनिक बचत',
    colAction: 'कृती',
    inspectSiteBtn: 'केंद्र पहा',
    currentlyActiveLabel: 'सक्रिय',
  },
  footer: {
    left: 'ग्रामीणशक्ती AI · ग्रामीण मायक्रो-ग्रिड आणि कोल्ड-चेन संचालन',
    right: 'स्मार्ट सोलर प्री-कूलिंग, लाइव्ह व्हॉईस नियंत्रण आणि स्थानिक भाषेतील सूचना',
  },
};

export const UI_TRANSLATIONS: Record<SupportedLanguage, UiCopy> = {
  en: EN_COPY,
  hi: HI_COPY,
  kn: KN_COPY,
  mr: MR_COPY,
};

/**
 * Returns the complete localized UI copy bundle for the active operator
 * language (`en`, `hi`, `kn`, or `mr`).
 *
 * @param language - Active SupportedLanguage code.
 * @returns Fully typed UiCopy dictionary.
 */
export function getUiCopy(language: SupportedLanguage): UiCopy {
  logFunctionCall('getUiCopy', { language });
  return UI_TRANSLATIONS[language] ?? EN_COPY;
}
