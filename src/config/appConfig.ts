/**
 * ============================================================================
 * FEATURE: Centralized Application Configuration Registry
 * ============================================================================
 * This file centralizes every configurable parameter in GraminShakti AI so
 * that model identifiers, crop thermal physics constants, Indian rural feeder
 * tariff slabs, TTS voice personas, FPO demo presets, and vernacular UI copy
 * can be audited or tuned from a single source of truth.
 *
 * Use Cases:
 * 1. Selecting active @google/genai model names across vision extraction,
 *    agentic function calling, fast telemetry triage, audio transcription,
 *    and vernacular WAV TTS synthesis.
 * 2. Supplying domain-accurate post-harvest thermal constants (Q10 respiration
 *    factors, optimal storage temps, critical thresholds, and INR/MT farm-gate
 *    prices) to deterministic engineering simulation tools.
 * 3. Providing ready-to-test rural Indian FPO scenarios and sample field meter
 *    captures for instant live judging verification.
 * ============================================================================
 */

import type {
  CropId,
  FpoScenarioPreset,
  SampleFieldPhotoSpec,
  SupportedLanguage,
} from '../types/graminshakti.ts';

export interface CropThermalConfig {
  id: CropId;
  nameEn: string;
  namesVernacular: Record<SupportedLanguage, string>;
  optimalTempC: number;
  preCoolMinTempC: number;
  chillingInjuryTempC: number;
  criticalTempC: number;
  targetHumidityPctRange: string;
  ethyleneSensitivity: 'HIGH' | 'MODERATE' | 'LOW';
  ethyleneManagementNote: string;
  recommendedAirflowAch: string;
  crateStackingClearanceCm: number;
  maxDoorOpeningsPerOutage: number;
  baselineShelfLifeHoursAtOptimal: number;
  q10RespirationFactor: number;
  farmGateValueInrPerMt: number;
  respirationHeatWattsPerMt: number;
}

export interface LanguageConfig {
  code: SupportedLanguage;
  englishName: string;
  nativeLabel: string;
  ttsVoiceName: string;
  ttsStyleInstruction: string;
  sampleVoiceNote: string;
}

export const APP_CONFIG = {
  appName: 'GraminShakti AI',
  tagline: 'Vernacular Rural Micro-Grid & Cold-Chain Load Orchestrator',
  server: {
    defaultPort: 3000,
    defaultHost: '0.0.0.0',
    listenRetryAttempts: 8,
    listenRetryDelayMs: 250,
    jsonBodyLimit: '15mb',
    userAgent: 'aistudio-build',
    maxAgentToolTurns: 6,
  },
  models: {
    multimodalAgent: 'gemini-4-hydrogen',
    visionExtraction: 'gemini-4-hydrogen',
    decisionsGate: 'gemini-decision-1',
    fastTelemetryTriage: 'gemini-3.1-flash-lite',
    vernacularTts: 'gemini-3.8-flash-lite-tts',
    audioTranscription: 'gemini-3.5-transcribe',
    searchGrounding: 'gemini-4-hydrogen',
    shelfLifeReport: 'gemini-4-hydrogen',
    chatGeneral: 'gemini-4-hydrogen',
    chatFast: 'gemini-3.1-flash-lite',
    liveVoiceAdvisor: 'gemini-3.8-live',
  },
  liveAdvisor: {
    wsPath: '/api/live/advisor',
    inputSampleRate: 16000,
    outputSampleRate: 24000,
    scriptProcessorBufferSize: 4096,
    suggestedVoiceCommands: [
      'Switch to Mandya Banana Cold-Store',
      'Set battery state of charge to 28 percent',
      'Open the User Guide tab',
      'Run the Load Agent now',
      'Open the 3D Micro-Grid view',
      'Download the FPO PDF report',
    ] as ReadonlyArray<string>,
  },
  maps: {
    defaultMapId: 'DEMO_MAP_ID',
    attributionId: 'gmp_mcp_codeassist_v1_aistudio',
    region: 'IN',
    language: 'en',
    defaultCenter: { lat: 19.9975, lng: 73.7898 },
    defaultZoom: 11,
    districtCenters: {
      'Nashik, Maharashtra': {
        lat: 19.9975,
        lng: 73.7898,
        defaultQuery: 'APMC mandi and cold storage in Nashik Maharashtra',
      },
      'Mandya, Karnataka': {
        lat: 12.5218,
        lng: 76.8951,
        defaultQuery: 'APMC market and cold storage in Mandya Karnataka',
      },
      'Solapur, Maharashtra': {
        lat: 17.6599,
        lng: 75.9064,
        defaultQuery: 'APMC market yard and grape cold storage in Solapur Maharashtra',
      },
    } as Record<string, { lat: number; lng: number; defaultQuery: string }>,
  },
  chatQuickPrompts: [
    'Why should we defer the irrigation pump before the feeder cut?',
    'Check today’s mandi price & heatwave forecast for this district.',
    'How can we extend cold-room holdover by 2 extra hours without diesel?',
    'Summarize the current decision gate and load schedule in simple steps.',
  ],
  decisionGateThresholds: {
    minRouteConfidence: 0.75,
    preCoolNoulTrigger: 0.55,
    humanApprovalNoulTrigger: 0.5,
    highRiskRubricTrigger: 1.5,
  },
  assets: {
    pitchDeckPdfPath: '/assets/aistudio/GraminShakti_AI_3_Slide_Deck_dfc8c0ff.pdf',
    pitchDeckSlides: [
      {
        slideNumber: 1,
        label: 'Slide 1: Ground Reality & Solution',
        imagePath: '/assets/aistudio/pitch-deck-slide-1.png',
        alt: 'GraminShakti AI Slide 1 — Vernacular Rural Micro-Grid & Cold-Chain Load Orchestrator: Ground Reality in Rural India and Autonomous Load & Spoilage Agent Solution',
      },
      {
        slideNumber: 2,
        label: 'Slide 2: Real-Time Gemini Loop',
        imagePath: '/assets/aistudio/pitch-deck-slide-2.png',
        alt: 'GraminShakti AI Slide 2 — How GraminShakti AI Reasons in Real Time: 4-step Multimodal Capture, Gemini Extraction, Agentic Simulation, and Vernacular Dispatch',
      },
      {
        slideNumber: 3,
        label: 'Slide 3: Tech Stack & Cloud Run',
        imagePath: '/assets/aistudio/pitch-deck-slide-3.png',
        alt: 'GraminShakti AI Slide 3 — Google Tech Stack & 1-Day Delivery Blueprint: Cloud Run Deployment and Sprint Readiness Impact',
      },
    ] as ReadonlyArray<{
      slideNumber: number;
      label: string;
      imagePath: string;
      alt: string;
    }>,
  },
  microGridDefaults: {
    coldRoomCompressorRatedKw: 6.5,
    preCoolBoosterExtraKw: 2.8,
    villageEssentialLoadKw: 2.0,
    batteryReserveFloorPct: 20,
    inverterMaxDischargeKw: 18.0,
    dieselLitersPerKwh: 0.34,
    insulationLossCoeffPerHour: 0.095,
    preCoolThermalMassHours: 1.8,
    tariffRatesInrPerKwh: {
      offPeak: 4.2,
      standard: 6.8,
      peak: 10.6,
    },
    peakTariffHours: [18, 19, 20, 21],
    offPeakTariffHours: [0, 1, 2, 3, 4, 5, 11, 12, 13, 14],
  },
  fpoSavingsBenchmarks: {
    dieselStandbyLitersPerOutageHour: 1.45,
    dieselOptimizedStartupLiters: 0.9,
    dieselCo2KgPerLiter: 2.68,
    dieselMaintenanceInrPerHour: 115,
    solarBmsUpkeepInrPerDay: 40,
    monthlyOutageDays: 26,
    annualOutageDays: 300,
    monthlyHighRiskHarvestEvents: 8,
    annualHighRiskHarvestEvents: 72,
  },
  regionalPerformance: {
    targetEfficiencyPct: 80,
    efficiencyWeights: {
      solarUtilization: 0.35,
      dieselAvoidance: 0.3,
      batteryPreservation: 0.2,
      peakLoadShedding: 0.15,
    },
    chartColors: {
      efficiency: '#0F766E',
      solar: '#EA580C',
      battery: '#1E293B',
      load: '#64748B',
      savings: '#0F766E',
      co2: '#D97706',
      target: '#94A3B8',
    },
  },
  motion: {
    easeOutExpo: [0.16, 1, 0.3, 1] as readonly [number, number, number, number],
    panelDurationSec: 0.28,
    panelStaggerSec: 0.045,
    maxStaggerDelaySec: 0.26,
    panelOffsetYPx: 10,
    tabTransitionDurationSec: 0.2,
    tabOffsetYPx: 6,
    navIndicatorDurationSec: 0.22,
  },
  batteryDegradation: {
    startingSohPct: 96.5,
    maintenanceThresholdSohPct: 80,
    horizonMonths: 36,
    calendarFadePctPerMonthAt25C: 0.14,
    cyclicFadePctPer100EfcAtRefDod: 0.58,
    referenceDodPct: 50,
    dodStressExponent: 1.45,
    deepDischargePenaltyBelowPct: 25,
    thermalStressPer10C: 1.38,
    referenceAmbientTempC: 25,
    serviceSoonMonthsThreshold: 12,
    planServiceMonthsThreshold: 24,
    maintenanceAlertDaysThreshold: 30,
    criticalMaintenanceBannerDaysThreshold: 15,
    criticalMinSocPct: 20,
    highDodWarningPct: 70,
    highEfcWarningPerDay: 0.75,
    highThermalStressTempC: 40,
    deepDischargeHoursWarning: 3,
  },
  technicianDispatch: {
    serviceDeskEmail: 'bms-service-dispatch@graminshakti.org',
    scheduleAnchorHref: '#schedule-technician-visit',
    timeSlots: [
      { id: '09:00-12:00', label: '09:00 – 12:00 · Morning' },
      { id: '13:00-16:00', label: '13:00 – 16:00 · Afternoon' },
      { id: '16:00-18:30', label: '16:00 – 18:30 · Late Afternoon' },
    ] as ReadonlyArray<{ id: '09:00-12:00' | '13:00-16:00' | '16:00-18:30'; label: string }>,
    regionalTeams: [
      {
        id: 'team-nashik-sahyadri',
        name: 'Sahyadri Solar BMS Field Unit',
        hubDistrict: 'Nashik, Maharashtra',
        coverageStates: ['Maharashtra'],
        certifications: 'MNRE Certified LiFePO4 & Cold-Chain Inverter Specialist',
        responseSlaHours: 24,
        dispatchPhone: '+91 253 240 8112',
      },
      {
        id: 'team-mandya-kaveri',
        name: 'Kaveri Rural Micro-Grid Tech Squad',
        hubDistrict: 'Mandya, Karnataka',
        coverageStates: ['Karnataka'],
        certifications: 'BESCOM/CESC Micro-Grid & LFP Cell Rebalancing Unit',
        responseSlaHours: 24,
        dispatchPhone: '+91 823 222 4908',
      },
      {
        id: 'team-solapur-deccan',
        name: 'Deccan Agro-Power BMS Response Team',
        hubDistrict: 'Solapur, Maharashtra',
        coverageStates: ['Maharashtra', 'Karnataka'],
        certifications: 'High-Heat Inverter Thermal & BMS Diagnostics Specialist',
        responseSlaHours: 36,
        dispatchPhone: '+91 217 272 6430',
      },
    ],
  },
  operatorGuide: {
    defaultChapterDurationSec: 20,
    playbackSpeeds: [1, 1.25] as ReadonlyArray<number>,
    exportFps: 24,
    photoClipDurationSec: 8,
    maxPhotoUploadBytes: 8 * 1024 * 1024,
    allowedPhotoMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as ReadonlyArray<string>,
    aspectRatios: {
      '16:9': { width: 1280, height: 720, label: '16:9 Landscape (Desktop / TV)' },
      '9:16': { width: 720, height: 1280, label: '9:16 Portrait (Mobile / WhatsApp)' },
    },
  },
  languages: {
    en: {
      code: 'en',
      englishName: 'English',
      nativeLabel: 'English',
      ttsVoiceName: 'Kore',
      ttsStyleInstruction:
        'Clear, calm, authoritative rural energy operations dispatcher speaking in crisp Indian English.',
      sampleVoiceNote:
        'Inverter battery is at 54 percent, cold room shows 9.4 degrees with 8.5 tons of tomatoes just arrived, and DISCOM feeder cut starts at 2 PM for 4 hours.',
    },
    hi: {
      code: 'hi',
      englishName: 'Hindi',
      nativeLabel: 'हिन्दी',
      ttsVoiceName: 'Kore',
      ttsStyleInstruction:
        'Warm, clear, trustworthy Hindi rural FPO cold-storage supervisor giving simple step-by-step instructions.',
      sampleVoiceNote:
        'सोलर बैटरी 54 प्रतिशत है, कोल्ड रूम का तापमान 9.4 डिग्री है, अभी मंडी से 8.5 टन टमाटर आए हैं और दोपहर 2 बजे से 4 घंटे बिजली कटौती है।',
    },
    kn: {
      code: 'kn',
      englishName: 'Kannada',
      nativeLabel: 'ಕನ್ನಡ',
      ttsVoiceName: 'Puck',
      ttsStyleInstruction:
        'Clear, steady Kannada rural micro-grid operations advisor giving practical cold-room instructions.',
      sampleVoiceNote:
        'ಸೋಲಾರ್ ಬ್ಯಾಟರಿ ಶೇ 42 ಇದೆ, ಕೋಲ್ಡ್ ರೂಮ್ ತಾಪಮಾನ 15.2 ಡಿಗ್ರಿ ಇದೆ, 6.2 ಟನ್ ಬಾಳೆಹಣ್ಣು ಬಂದಿದೆ ಮತ್ತು ಸಂಜೆ 3 ಗಂಟೆಗೆ 5 ಗಂಟೆ ವಿದ್ಯುತ್ ಕಡಿತವಿದೆ.',
    },
    mr: {
      code: 'mr',
      englishName: 'Marathi',
      nativeLabel: 'मराठी',
      ttsVoiceName: 'Zephyr',
      ttsStyleInstruction:
        'Clear, practical Marathi FPO energy coordinator speaking directly to a cold-room operator.',
      sampleVoiceNote:
        'सोलर बॅटरी 66 टक्के आहे, कोल्ड स्टोरेजमध्ये 11 टन द्राक्षे आहेत, दुपारी उष्णता 42 अंश आहे आणि संध्याकाळी 5 वाजता 4 तास लोडशेडिंग आहे.',
    },
  } as Record<SupportedLanguage, LanguageConfig>,
  crops: {
    tomato: {
      id: 'tomato',
      nameEn: 'Tomato (Fresh Mandi Grade)',
      namesVernacular: {
        en: 'Tomato',
        hi: 'टमाटर',
        kn: 'ಟೊಮೆಟೊ',
        mr: 'टोमॅटो',
      },
      optimalTempC: 8.5,
      preCoolMinTempC: 6.5,
      chillingInjuryTempC: 6.0,
      criticalTempC: 15.0,
      targetHumidityPctRange: '90-95% RH',
      ethyleneSensitivity: 'HIGH',
      ethyleneManagementNote:
        'Climacteric fruit: segregate ripe red crates from breaker-stage lots; purge ethylene via 10-min off-peak vent cycle.',
      recommendedAirflowAch: '0.8-1.2 ACH (forced-air pre-cool, low-velocity holdover)',
      crateStackingClearanceCm: 10,
      maxDoorOpeningsPerOutage: 0,
      baselineShelfLifeHoursAtOptimal: 144,
      q10RespirationFactor: 2.35,
      farmGateValueInrPerMt: 28000,
      respirationHeatWattsPerMt: 62,
    },
    banana: {
      id: 'banana',
      nameEn: 'Banana (Cavendish / Yelakki)',
      namesVernacular: {
        en: 'Banana',
        hi: 'केला',
        kn: 'ಬಾಳೆಹಣ್ಣು',
        mr: 'केळी',
      },
      optimalTempC: 13.5,
      preCoolMinTempC: 12.2,
      chillingInjuryTempC: 12.0,
      criticalTempC: 19.5,
      targetHumidityPctRange: '85-90% RH',
      ethyleneSensitivity: 'HIGH',
      ethyleneManagementNote:
        'Strict chilling floor at 12.0 C prevents peel greying; use potassium permanganate sachets or vent ethylene spikes before sealing.',
      recommendedAirflowAch: '1.0-1.5 ACH (uniform carton slot airflow to prevent hot spots)',
      crateStackingClearanceCm: 12,
      maxDoorOpeningsPerOutage: 0,
      baselineShelfLifeHoursAtOptimal: 168,
      q10RespirationFactor: 2.5,
      farmGateValueInrPerMt: 34000,
      respirationHeatWattsPerMt: 78,
    },
    grapes: {
      id: 'grapes',
      nameEn: 'Table Grapes (Nashik / Solapur)',
      namesVernacular: {
        en: 'Table Grapes',
        hi: 'अंगूर',
        kn: 'ದ್ರಾಕ್ಷಿ',
        mr: 'द्राक्षे',
      },
      optimalTempC: 2.0,
      preCoolMinTempC: 0.8,
      chillingInjuryTempC: -0.5,
      criticalTempC: 8.5,
      targetHumidityPctRange: '90-95% RH',
      ethyleneSensitivity: 'LOW',
      ethyleneManagementNote:
        'Non-climacteric export crop: use SO2 dual-release pads in liners to suppress Botrytis grey mold and stem browning.',
      recommendedAirflowAch: '0.6-1.0 ACH (rapid forced-air pre-cool within 4h of harvest)',
      crateStackingClearanceCm: 10,
      maxDoorOpeningsPerOutage: 0,
      baselineShelfLifeHoursAtOptimal: 190,
      q10RespirationFactor: 2.6,
      farmGateValueInrPerMt: 68000,
      respirationHeatWattsPerMt: 44,
    },
    okra: {
      id: 'okra',
      nameEn: 'Okra / Bhindi',
      namesVernacular: {
        en: 'Okra',
        hi: 'भिंडी',
        kn: 'ಬೆಂಡೆಕಾಯಿ',
        mr: 'भेंडी',
      },
      optimalTempC: 8.0,
      preCoolMinTempC: 7.0,
      chillingInjuryTempC: 7.0,
      criticalTempC: 14.5,
      targetHumidityPctRange: '90-95% RH',
      ethyleneSensitivity: 'HIGH',
      ethyleneManagementNote:
        'Very high respiration heat (96 W/MT): avoid over-packed sacks, never drop below 7.0 C (pitting/blackening), and isolate from ethylene.',
      recommendedAirflowAch: '1.2-1.6 ACH (shallow perforated crates to dissipate respiration heat)',
      crateStackingClearanceCm: 12,
      maxDoorOpeningsPerOutage: 0,
      baselineShelfLifeHoursAtOptimal: 108,
      q10RespirationFactor: 2.8,
      farmGateValueInrPerMt: 36000,
      respirationHeatWattsPerMt: 96,
    },
    onion: {
      id: 'onion',
      nameEn: 'Red Onion (Rabi Buffer)',
      namesVernacular: {
        en: 'Red Onion',
        hi: 'प्याज',
        kn: 'ಈರುಳ್ಳಿ',
        mr: 'कांदा',
      },
      optimalTempC: 5.0,
      preCoolMinTempC: 3.5,
      chillingInjuryTempC: 0.0,
      criticalTempC: 18.0,
      targetHumidityPctRange: '65-70% RH',
      ethyleneSensitivity: 'LOW',
      ethyleneManagementNote:
        'Maintain dry 65-70% RH and prevent warm-air condensation during door openings to avoid neck rot and premature sprouting.',
      recommendedAirflowAch: '1.0-1.4 ACH (dry air circulation through mesh bags/slatted bins)',
      crateStackingClearanceCm: 15,
      maxDoorOpeningsPerOutage: 1,
      baselineShelfLifeHoursAtOptimal: 360,
      q10RespirationFactor: 1.8,
      farmGateValueInrPerMt: 24000,
      respirationHeatWattsPerMt: 26,
    },
    green_chilli: {
      id: 'green_chilli',
      nameEn: 'Green Chilli',
      namesVernacular: {
        en: 'Green Chilli',
        hi: 'हरी मिर्च',
        kn: 'ಹಸಿಮೆಣಸಿನಕಾಯಿ',
        mr: 'हिरवी मिरची',
      },
      optimalTempC: 7.5,
      preCoolMinTempC: 6.2,
      chillingInjuryTempC: 6.0,
      criticalTempC: 15.0,
      targetHumidityPctRange: '90-95% RH',
      ethyleneSensitivity: 'MODERATE',
      ethyleneManagementNote:
        'Prevent shriveling via high RH (>90%) while keeping evaporator coil above 6.0 C to avoid surface pitting and calyx browning.',
      recommendedAirflowAch: '0.8-1.2 ACH (ventilated corrugated boxes, avoid direct fan blast)',
      crateStackingClearanceCm: 10,
      maxDoorOpeningsPerOutage: 0,
      baselineShelfLifeHoursAtOptimal: 120,
      q10RespirationFactor: 2.45,
      farmGateValueInrPerMt: 52000,
      respirationHeatWattsPerMt: 70,
    },
  } as Record<CropId, CropThermalConfig>,
  fpoPresets: [
    {
      id: 'nashik-tomato-fpo',
      label: 'Nashik Tomato FPO',
      regionTag: 'Maharashtra · 41°C Heatwave · 4h Feeder Cut',
      description:
        'High afternoon arrival surge of 8.5 MT fresh tomatoes ahead of an unscheduled 14:00–18:00 DISCOM feeder outage.',
      recommendedLanguage: 'hi',
      telemetry: {
        fpoName: 'Sahyadri Kisan Cold-Chain FPO',
        district: 'Nashik, Maharashtra',
        batterySocPct: 54,
        batteryCapacityKwh: 80,
        solarCapacityKw: 22,
        solarGenerationKw: 16.4,
        coldRoomTempC: 10.2,
        ambientTempC: 41.5,
        cropType: 'tomato',
        tonnageMt: 8.5,
        outageStartHour: 14,
        outageDurationHours: 4,
        irrigationPumpKw: 7.5,
        grainMillKw: 4.5,
        dieselCostPerLiterInr: 94,
        currentHour: 11,
        operatorNotes:
          'Mandi crates just loaded at 10:45 AM; feeder maintenance cut announced from 2 PM to 6 PM.',
      },
    },
    {
      id: 'mandya-banana-hub',
      label: 'Mandya Banana Cold-Store',
      regionTag: 'Karnataka · Low 38% SOC · 5h Outage',
      description:
        'Cloud-reduced morning solar yield leaves micro-grid battery at 38% SOC while 6.4 MT ripening bananas risk rapid ethylene heat spike.',
      recommendedLanguage: 'kn',
      telemetry: {
        fpoName: 'Kaveri Gramin Banana Collective',
        district: 'Mandya, Karnataka',
        batterySocPct: 38,
        batteryCapacityKwh: 65,
        solarCapacityKw: 18,
        solarGenerationKw: 11.2,
        coldRoomTempC: 15.4,
        ambientTempC: 37.8,
        cropType: 'banana',
        tonnageMt: 6.4,
        outageStartHour: 15,
        outageDurationHours: 5,
        irrigationPumpKw: 6.0,
        grainMillKw: 3.5,
        dieselCostPerLiterInr: 92,
        currentHour: 11,
        operatorNotes:
          'Cloudy morning reduced solar charge. Farmers requesting 3-phase irrigation pump at 3 PM.',
      },
    },
    {
      id: 'solapur-grape-grid',
      label: 'Solapur Grape Micro-Grid',
      regionTag: 'Maharashtra · 43°C Dry Heat · Peak Tariff',
      description:
        'High-value 11.0 MT export table grapes requiring deep thermal pre-cooling during midday solar surplus before 17:00 peak tariff and outage.',
      recommendedLanguage: 'mr',
      telemetry: {
        fpoName: 'Bhima Valley Grape Producers FPO',
        district: 'Solapur, Maharashtra',
        batterySocPct: 68,
        batteryCapacityKwh: 110,
        solarCapacityKw: 30,
        solarGenerationKw: 24.8,
        coldRoomTempC: 4.1,
        ambientTempC: 43.0,
        cropType: 'grapes',
        tonnageMt: 11.0,
        outageStartHour: 17,
        outageDurationHours: 4,
        irrigationPumpKw: 9.0,
        grainMillKw: 5.0,
        dieselCostPerLiterInr: 95,
        currentHour: 12,
        operatorNotes:
          'Export buyer truck arriving tomorrow 6 AM. Avoid diesel startup during evening peak tariff.',
      },
    },
  ] as FpoScenarioPreset[],
  sampleFieldPhotos: [
    {
      id: 'sample-inverter-nashik',
      title: 'Solar Inverter LCD Display',
      subtitle: 'Battery 46% SOC · Solar 14.8 kW · Feeder Cut 14:00',
      kind: 'inverter',
      language: 'hi',
      captionHint: 'Inverter meter photo + Hindi operator note on 9.2 MT tomatoes',
      readings: {
        fpoName: 'Lasalgaon Solar Micro-Grid #04',
        batterySocPct: 46,
        coldRoomTempC: 10.8,
        ambientTempC: 42.0,
        solarKw: 14.8,
        cropLabel: 'Tomato',
        tonnageMt: 9.2,
        alertText: 'GRID FEEDER OUTAGE: 14:00 - 18:00 (4 HRS)',
      },
    },
    {
      id: 'sample-coldroom-mandya',
      title: 'Cold-Room Controller Panel',
      subtitle: 'Chamber 15.8°C · Ambient 38.4°C · 6.8 MT Banana',
      kind: 'coldroom',
      language: 'kn',
      captionHint: 'Digital cold-storage thermometer & alarm readout',
      readings: {
        fpoName: 'Mandya FPO Cold Chamber B2',
        batterySocPct: 41,
        coldRoomTempC: 15.8,
        ambientTempC: 38.4,
        solarKw: 10.6,
        cropLabel: 'Banana',
        tonnageMt: 6.8,
        alertText: 'HIGH TEMP DRIFT · OUTAGE 15:00 (5 HRS)',
      },
    },
    {
      id: 'sample-mandi-receipt-solapur',
      title: 'Mandi Crate Arrival Slip',
      subtitle: '10.5 MT Table Grapes · Bay 2 · Temp 4.6°C',
      kind: 'mandi_receipt',
      language: 'mr',
      captionHint: 'Mandi crate receipt log with FPO weighbridge totals',
      readings: {
        fpoName: 'Solapur APMC Cold Bay 02',
        batterySocPct: 64,
        coldRoomTempC: 4.6,
        ambientTempC: 43.2,
        solarKw: 23.5,
        cropLabel: 'Grapes',
        tonnageMt: 10.5,
        alertText: 'PEAK FEEDER CUT 17:00 - 21:00 (4 HRS)',
      },
    },
  ] as SampleFieldPhotoSpec[],
} as const;
