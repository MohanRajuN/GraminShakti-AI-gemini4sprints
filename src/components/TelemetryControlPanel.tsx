/**
 * ============================================================================
 * FEATURE: Live Rural Micro-Grid & Cold-Chain Telemetry Control Panel
 * ============================================================================
 * Simple, tactile, fully localized control surface allowing FPO operators to:
 * 1. Switch between curated rural Indian FPO cold-storage sites.
 * 2. Run a one-click fast risk check via `gemini-3.1-flash-lite`.
 * 3. Tune live Battery Charge %, Cold-Room Temp °C, Outdoor Heatwave °C,
 *    Stored Crop, Harvest Load MT, Power Cut Start & Duration, and Irrigation
 *    Pump Load with instant deterministic curve recalculation.
 *
 * Engineered with generous, airy slider tiles (`grid-cols-1 md:grid-cols-2
 * xl:grid-cols-4`) so touch targets and readouts remain effortless on mobile,
 * tablet, and desktop.
 *
 * Use Cases:
 * 1. Instant what-if stress testing in English, Hindi, Kannada, or Marathi.
 * 2. Clean visual feedback of active site specs and scheduled feeder cut window.
 * ============================================================================
 */

import { AlertTriangle, Loader2, ShieldCheck, Zap } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  CropId,
  SupportedLanguage,
  TelemetrySnapshot,
  TelemetryTriageResult,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { formatHourLabel } from '../utils/thermalSpoilageModel';
import { getUiCopy } from '../utils/uiTranslations';

interface TelemetryControlPanelProps {
  telemetry: TelemetrySnapshot;
  activePresetId: string;
  language: SupportedLanguage;
  onSelectPreset: (presetId: string) => void;
  onUpdateTelemetry: (patch: Partial<TelemetrySnapshot>) => void;
  onRunFastTriage: () => void;
  isTriaging: boolean;
  triageResult: TelemetryTriageResult | null;
}

const CROP_IDS: CropId[] = [
  'tomato',
  'banana',
  'grapes',
  'okra',
  'onion',
  'green_chilli',
];

/**
 * Renders the simplified, fully localized site presets bar, live telemetry
 * slider cards, and fast risk check banner.
 *
 * @param props - Active telemetry, preset/update handlers, language, and triage state.
 * @returns Telemetry control panel section JSX element.
 */
export function TelemetryControlPanel({
  telemetry,
  activePresetId,
  language,
  onSelectPreset,
  onUpdateTelemetry,
  onRunFastTriage,
  isTriaging,
  triageResult,
}: TelemetryControlPanelProps) {
  const copy = getUiCopy(language);

  const handleSliderChange = (field: keyof TelemetrySnapshot, value: number) => {
    logFunctionCall('TelemetryControlPanel.handleSliderChange', { field, value });
    onUpdateTelemetry({ [field]: value });
  };

  const handleCropChange = (cropType: CropId) => {
    logFunctionCall('TelemetryControlPanel.handleCropChange', { cropType });
    onUpdateTelemetry({ cropType });
  };

  const outageEndHour = (telemetry.outageStartHour + telemetry.outageDurationHours) % 24;
  const activeCrop = APP_CONFIG.crops[telemetry.cropType];

  return (
    <section
      aria-label={copy.controls.sectionTitle}
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-6 space-y-5"
    >
      {/* Clean Top Bar: FPO Site Presets + Quick Risk Check */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-semibold text-slate-500">
            {copy.controls.presetsLabel}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl w-full sm:w-fit">
            {APP_CONFIG.fpoPresets.map((preset) => {
              const isSelected = activePresetId === preset.id;
              const label = copy.controls.presetNames[preset.id] ?? preset.label;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    logFunctionCall('TelemetryControlPanel.selectPreset', {
                      presetId: preset.id,
                    });
                    onSelectPreset(preset.id);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            logFunctionCall('TelemetryControlPanel.onRunFastTriage', { language });
            onRunFastTriage();
          }}
          disabled={isTriaging}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200/80 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] self-start md:self-end"
        >
          {isTriaging ? (
            <Loader2 className="w-4 h-4 animate-spin text-orange-600" aria-hidden="true" />
          ) : (
            <Zap className="w-4 h-4 text-orange-600" aria-hidden="true" />
          )}
          <span>{isTriaging ? copy.actions.checkingRisk : copy.actions.quickRiskCheck}</span>
        </button>
      </div>

      {/* Site Summary Line */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-slate-950 tracking-tight">
            {telemetry.fpoName}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{telemetry.district}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {telemetry.batteryCapacityKwh} {copy.controls.kwhBank}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {telemetry.solarCapacityKw} {copy.controls.kwpSolar}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {copy.controls.dieselLabel} ₹{telemetry.dieselCostPerLiterInr}/L
            </span>
          </p>
        </div>
        <p className="text-xs font-semibold text-slate-700 font-mono tabular-nums shrink-0">
          {copy.controls.scheduledCutLabel}:{' '}
          {formatHourLabel(telemetry.outageStartHour)}–{formatHourLabel(outageEndHour)} (
          {telemetry.outageDurationHours} {copy.controls.hrsUnit})
        </p>
      </div>

      {/* Tactile, Airy Control Tiles (1-col Mobile / 2-col Tablet / 4-col Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Battery SOC */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-battery-soc" className="text-xs font-semibold text-slate-700">
              {copy.controls.batterySoc}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {telemetry.batterySocPct}%
            </span>
          </div>
          <input
            id="slider-battery-soc"
            type="range"
            min={15}
            max={98}
            step={1}
            value={telemetry.batterySocPct}
            onChange={(e) => handleSliderChange('batterySocPct', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>{copy.controls.batteryMin}</span>
            <span>{copy.controls.batteryMax}</span>
          </div>
        </div>

        {/* Cold-Room Temp */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-coldroom-temp" className="text-xs font-semibold text-slate-700">
              {copy.controls.coldRoomTemp}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {telemetry.coldRoomTempC.toFixed(1)}°C
            </span>
          </div>
          <input
            id="slider-coldroom-temp"
            type="range"
            min={1}
            max={22}
            step={0.5}
            value={telemetry.coldRoomTempC}
            onChange={(e) => handleSliderChange('coldRoomTempC', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>
              {copy.controls.optimalLabel} {activeCrop.optimalTempC}°C
            </span>
            <span>
              {copy.controls.criticalLabel} {activeCrop.criticalTempC}°C
            </span>
          </div>
        </div>

        {/* Ambient Heatwave Temp */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-ambient-temp" className="text-xs font-semibold text-slate-700">
              {copy.controls.ambientHeat}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {telemetry.ambientTempC.toFixed(1)}°C
            </span>
          </div>
          <input
            id="slider-ambient-temp"
            type="range"
            min={24}
            max={48}
            step={0.5}
            value={telemetry.ambientTempC}
            onChange={(e) => handleSliderChange('ambientTempC', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>{copy.controls.mildLabel}</span>
            <span>{copy.controls.severeLabel}</span>
          </div>
        </div>

        {/* Crop Type Selector */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2">
          <label htmlFor="select-crop-type" className="block text-xs font-semibold text-slate-700">
            {copy.controls.storedCrop}
          </label>
          <select
            id="select-crop-type"
            value={telemetry.cropType}
            onChange={(e) => handleCropChange(e.target.value as CropId)}
            className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-950 font-medium focus:outline-none focus:border-orange-600 cursor-pointer"
          >
            {CROP_IDS.map((cropId) => {
              const cfg = APP_CONFIG.crops[cropId];
              const localized =
                language === 'en'
                  ? cfg.nameEn
                  : `${cfg.namesVernacular[language]} (${cfg.nameEn})`;
              return (
                <option key={cropId} value={cropId}>
                  {localized}
                </option>
              );
            })}
          </select>
          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
            {copy.controls.farmGateLabel} ₹
            {activeCrop.farmGateValueInrPerMt.toLocaleString('en-IN')}/MT
          </p>
        </div>

        {/* Crop Tonnage */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-crop-tonnage" className="text-xs font-semibold text-slate-700">
              {copy.controls.mandiLoad}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {telemetry.tonnageMt.toFixed(1)} {copy.controls.mtUnit}
            </span>
          </div>
          <input
            id="slider-crop-tonnage"
            type="range"
            min={1}
            max={20}
            step={0.5}
            value={telemetry.tonnageMt}
            onChange={(e) => handleSliderChange('tonnageMt', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>1.0 {copy.controls.mtUnit}</span>
            <span>20.0 {copy.controls.mtUnit}</span>
          </div>
        </div>

        {/* Outage Start Hour */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-outage-start" className="text-xs font-semibold text-slate-700">
              {copy.controls.feederCutStart}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {formatHourLabel(telemetry.outageStartHour)}
            </span>
          </div>
          <input
            id="slider-outage-start"
            type="range"
            min={10}
            max={21}
            step={1}
            value={telemetry.outageStartHour}
            onChange={(e) => handleSliderChange('outageStartHour', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>10:00</span>
            <span>21:00</span>
          </div>
        </div>

        {/* Outage Duration */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-outage-duration" className="text-xs font-semibold text-slate-700">
              {copy.controls.outageDuration}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {telemetry.outageDurationHours} {copy.controls.hrsUnit}
            </span>
          </div>
          <input
            id="slider-outage-duration"
            type="range"
            min={1}
            max={8}
            step={1}
            value={telemetry.outageDurationHours}
            onChange={(e) => handleSliderChange('outageDurationHours', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>1 {copy.controls.hrUnit}</span>
            <span>8 {copy.controls.hrsUnit}</span>
          </div>
        </div>

        {/* Irrigation Pump Load */}
        <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/70 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="slider-irrigation-kw" className="text-xs font-semibold text-slate-700">
              {copy.controls.irrigationPump}
            </label>
            <span className="text-base font-bold font-mono tabular-nums text-slate-950">
              {telemetry.irrigationPumpKw.toFixed(1)} kW
            </span>
          </div>
          <input
            id="slider-irrigation-kw"
            type="range"
            min={0}
            max={15}
            step={0.5}
            value={telemetry.irrigationPumpKw}
            onChange={(e) => handleSliderChange('irrigationPumpKw', Number(e.target.value))}
            className="w-full cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>{copy.controls.idleLabel}</span>
            <span>{copy.controls.threePhaseLabel}</span>
          </div>
        </div>
      </div>

      {/* Live Fast Risk Check Banner */}
      {triageResult && (
        <div
          role="status"
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border ${
            triageResult.severity === 'CRITICAL'
              ? 'bg-red-50 border-red-200 text-red-950'
              : triageResult.severity === 'WATCH'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-3">
            {triageResult.severity === 'NOMINAL' ? (
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertTriangle
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  triageResult.severity === 'CRITICAL' ? 'text-red-700' : 'text-amber-700'
                }`}
                aria-hidden="true"
              />
            )}
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">
                {triageResult.severity} · {triageResult.vernacularAlert}
              </p>
              <p className="text-xs opacity-80">{triageResult.recommendedAction}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
