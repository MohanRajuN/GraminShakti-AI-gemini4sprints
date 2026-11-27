/**
 * ============================================================================
 * FEATURE: Client-Side Operator Guide Visual Asset Registry
 * ============================================================================
 * Maps semantic `GuideImageKey` identifiers to the generated high-resolution
 * self-explanatory reference illustrations bundled by Vite. Kept strictly
 * client-side (never imported by `server.ts` or pure Node unit tests) so Vite
 * optimizes and includes every asset in both dev and production builds.
 *
 * Use Cases:
 * 1. Supplying verified 16:9 illustrations to `OperatorWalkthroughPlayer`,
 *    `OperatorGuideView`, and `PhotoWalkthroughClipBuilder`.
 * 2. Providing descriptive alt text and fallback captions for accessibility
 *    and resilient rendering.
 * ============================================================================
 */

import commandCenterImg from '../assets/images/guide_command_center_workflow_1795769268241.jpg';
import mandiDispatchImg from '../assets/images/guide_mandi_dispatch_report_1795769271879.jpg';
import multimodalIntakeImg from '../assets/images/guide_multimodal_field_intake_1795769269925.jpg';
import thermalMicroGridImg from '../assets/images/guide_thermal_precool_battery_1795769270805.jpg';
import type { GuideImageKey } from '../types/graminshakti';

export interface GuideVisualAsset {
  key: GuideImageKey;
  src: string;
  alt: string;
  shortLabel: string;
}

export const GUIDE_VISUAL_ASSETS: Record<GuideImageKey, GuideVisualAsset> = {
  command_center: {
    key: 'command_center',
    src: commandCenterImg,
    alt: 'Rural Indian FPO supervisor reviewing live solar power and cold-room temperature telemetry on a tablet outside a solar cold storage facility with tomato crates',
    shortLabel: 'Command Center & Cold Storage',
  },
  multimodal_intake: {
    key: 'multimodal_intake',
    src: multimodalIntakeImg,
    alt: 'Micro-grid floor operator taking a smartphone photo of an industrial solar inverter LCD readout beside battery storage racks',
    shortLabel: 'Inverter Meter Photo Intake',
  },
  thermal_microgrid: {
    key: 'thermal_microgrid',
    src: thermalMicroGridImg,
    alt: 'Technical isometric cutaway illustration of rooftop solar PV panels, LiFePO4 battery bank, insulated produce cold room, and deferred farm irrigation pump',
    shortLabel: 'Solar Micro-Grid & Pre-Cool Architecture',
  },
  mandi_dispatch: {
    key: 'mandi_dispatch',
    src: mandiDispatchImg,
    alt: 'FPO managers verifying a printed cold-chain field report next to fresh table grapes and bananas being loaded into an insulated mandi transport van',
    shortLabel: 'APMC Mandi Dispatch & Offline Report',
  },
};
