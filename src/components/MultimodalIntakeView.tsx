/**
 * ============================================================================
 * FEATURE: Multimodal Vernacular Intake View (Meter Photo + Voice + JSON)
 * ============================================================================
 * Implements Step 1 & Step 2 of the GraminShakti AI operator workflow:
 * 1. Mobile-first photo upload for solar inverter LCD displays, cold-room
 *    temperature panels, or APMC mandi crate arrival slips.
 * 2. One-click locally rendered realistic field sample photos (sent as genuine
 *    PNG images to `gemini-4-hydrogen` Vision) for instant live judging.
 * 3. Browser microphone voice recording transcribed via `gemini-3.5-transcribe`
 *    plus editable vernacular operator notes (`English`, `हिन्दी`, `ಕನ್ನಡ`, `मराठी`).
 * 4. Structured JSON extraction preview with confidence readout and one-click
 *    `Apply Telemetry & Run Agent` flow into the Command Center.
 *
 * Use Cases:
 * 1. Uploading any real inverter photo or receipt during live hackathon judging
 *    and inspecting the exact JSON telemetry extracted by `gemini-4-hydrogen`.
 * 2. Recording a regional-language voice update from a cold-room technician
 *    and merging it into the micro-grid orchestrator.
 * ============================================================================
 */

import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Upload,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import type {
  ExtractedTelemetryResult,
  SampleFieldPhotoSpec,
  SupportedLanguage,
  TelemetrySnapshot,
} from '../types/graminshakti';
import { logFunctionCall } from '../utils/logger';
import { generateSampleFieldPhotoDataUrl } from '../utils/sampleMeterGenerator';
import { getUiCopy } from '../utils/uiTranslations';

interface MultimodalIntakeViewProps {
  language: SupportedLanguage;
  onExtractTelemetry: (params: {
    imageDataUrl?: string;
    operatorNote?: string;
    preferredLanguage: SupportedLanguage;
  }) => Promise<ExtractedTelemetryResult | null>;
  onTranscribeVoice: (
    audioDataUrl: string,
    preferredLanguage: SupportedLanguage
  ) => Promise<string | null>;
  onApplyExtractedAndRun: (extracted: Partial<TelemetrySnapshot>) => void;
  isExtracting: boolean;
  isTranscribing: boolean;
  lastExtraction: ExtractedTelemetryResult | null;
}

/**
 * Renders the two-column multimodal intake workspace for capturing meter/receipt
 * photos and vernacular voice notes, extracting strict JSON telemetry via
 * `gemini-4-hydrogen`, and applying readings directly to the live orchestrator.
 *
 * @param props - Extraction/transcription handlers, language, and loading states.
 * @returns Multimodal intake workspace section.
 */
export function MultimodalIntakeView({
  language,
  onExtractTelemetry,
  onTranscribeVoice,
  onApplyExtractedAndRun,
  isExtracting,
  isTranscribing,
  lastExtraction,
}: MultimodalIntakeViewProps) {
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageLabel, setImageLabel] = useState<string>('');
  const [operatorNote, setOperatorNote] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');
  const [isRecording, setIsRecording] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  /**
   * Reads a user-selected image file from disk into a base64 PNG/JPEG data URL.
   *
   * @param event - File input change event.
   */
  const handleFileSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    logFunctionCall('MultimodalIntakeView.handleFileSelected', {
      fileName: file?.name,
      fileSize: file?.size,
      fileType: file?.type,
    });
    if (!file) return;

    setValidationError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageLabel(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  /**
   * Generates a realistic sample rural field capture PNG and loads it into
   * the photo intake slot for live Gemini Vision extraction testing.
   *
   * @param spec - Sample field capture specification from APP_CONFIG.
   */
  const handleLoadSamplePhoto = (spec: SampleFieldPhotoSpec) => {
    logFunctionCall('MultimodalIntakeView.handleLoadSamplePhoto', {
      sampleId: spec.id,
      kind: spec.kind,
    });
    setValidationError('');
    const dataUrl = generateSampleFieldPhotoDataUrl(spec);
    setImageDataUrl(dataUrl);
    setImageLabel(spec.title);
    setOperatorNote(APP_CONFIG.languages[spec.language].sampleVoiceNote);
  };

  /**
   * Inserts a realistic vernacular operator voice-note sample in the currently
   * selected language into the text intake field.
   */
  const handleInsertSampleNote = () => {
    logFunctionCall('MultimodalIntakeView.handleInsertSampleNote', { language });
    setValidationError('');
    setOperatorNote(APP_CONFIG.languages[language].sampleVoiceNote);
  };

  /**
   * Starts or stops browser microphone recording and submits the recorded audio
   * blob to `/api/intake/transcribe` (`gemini-3.5-transcribe`).
   */
  const handleToggleVoiceRecord = async () => {
    logFunctionCall('MultimodalIntakeView.handleToggleVoiceRecord', {
      isRecording,
      language,
    });
    setValidationError('');

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setValidationError(
        'Microphone capture is not available in this browser. You can type or insert a vernacular operator note below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) {
          audioChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          if (typeof reader.result === 'string') {
            const transcript = await onTranscribeVoice(reader.result, language);
            if (transcript) {
              setOperatorNote((prev) => (prev ? `${prev} ${transcript}` : transcript));
            }
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setValidationError(
        'Microphone permission was denied or unavailable. Type a note or load a vernacular sample instead.'
      );
    }
  };

  /**
   * Validates intake fields and calls the server-side `gemini-4-hydrogen`
   * Vision + JSON extraction route.
   */
  const handleRunExtraction = async () => {
    logFunctionCall('MultimodalIntakeView.handleRunExtraction', {
      hasImage: Boolean(imageDataUrl),
      noteLength: operatorNote.trim().length,
      language,
    });
    if (!imageDataUrl && !operatorNote.trim()) {
      setValidationError(
        'Upload a meter/receipt photo, load a field sample, or enter an operator note before extracting.'
      );
      return;
    }
    setValidationError('');
    await onExtractTelemetry({
      imageDataUrl: imageDataUrl || undefined,
      operatorNote: operatorNote.trim() || undefined,
      preferredLanguage: language,
    });
  };

  const langConfig = APP_CONFIG.languages[language];
  const copy = getUiCopy(language);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
          {copy.intake.pageTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          {copy.intake.pageSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left column: Photo + Voice capture */}
        <section
          aria-label={copy.intake.pageTitle}
          className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col justify-between gap-6"
        >
          <div className="space-y-5">
            {/* Photo Dropzone / Preview */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="meter-photo-upload"
                  className="text-sm font-bold text-slate-900"
                >
                  {copy.intake.photoStepTitle}
                </label>
                {imageDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      logFunctionCall('MultimodalIntakeView.clearPhoto', {});
                      setImageDataUrl('');
                      setImageLabel('');
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="meter-photo-upload"
                type="file"
                accept="image/*"
                onChange={handleFileSelected}
                className="sr-only"
              />

              {imageDataUrl ? (
                <div className="space-y-2">
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-950">
                    <img
                      src={imageDataUrl}
                      alt={imageLabel || 'Uploaded field telemetry display'}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-72 object-contain mx-auto"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">{imageLabel}</span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="font-semibold text-orange-700 hover:text-orange-800 cursor-pointer shrink-0 ml-2"
                    >
                      {copy.intake.uploadPhoto}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/75 space-y-3">
                  <Camera className="w-6 h-6 mx-auto text-slate-400" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-800">
                    {copy.intake.photoStepTitle}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.intake.uploadPhoto}</span>
                  </button>
                </div>
              )}

              {/* One-click realistic sample field captures */}
              <div className="space-y-2 pt-1">
                <p className="text-xs font-medium text-slate-500">
                  {copy.intake.samplePhotosLabel}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {APP_CONFIG.sampleFieldPhotos.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => handleLoadSamplePhoto(spec)}
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50/40 transition-colors cursor-pointer space-y-0.5"
                    >
                      <p className="text-xs font-semibold text-slate-900">{spec.title}</p>
                      <p className="text-[11px] text-slate-500 font-mono leading-snug">
                        {spec.subtitle}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Vernacular Voice / Text Note */}
            <div className="space-y-2.5 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="operator-vernacular-note"
                  className="text-sm font-bold text-slate-900"
                >
                  {copy.intake.voiceStepTitle} ({langConfig.nativeLabel})
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInsertSampleNote}
                    className="text-xs font-medium text-slate-600 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
                  >
                    {copy.intake.insertSampleNote}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleVoiceRecord}
                    disabled={isTranscribing}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      isRecording
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isTranscribing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : isRecording ? (
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isTranscribing
                        ? copy.actions.checkingRisk
                        : isRecording
                          ? copy.intake.stopRecording
                          : copy.intake.recordVoice}
                    </span>
                  </button>
                </div>
              </div>

              <textarea
                id="operator-vernacular-note"
                rows={3}
                value={operatorNote}
                onChange={(e) => setOperatorNote(e.target.value)}
                placeholder={langConfig.sampleVoiceNote}
                className="w-full p-3 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-600"
              />
            </div>

            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {validationError}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-4">
            <button
              type="button"
              onClick={handleRunExtraction}
              disabled={isExtracting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 rounded-xl transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              {isExtracting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {isExtracting ? copy.intake.extractingButton : copy.intake.extractButton}
              </span>
            </button>
          </div>
        </section>

        {/* Right column: Structured JSON Extraction Output */}
        <section
          aria-label={copy.intake.outputTitle}
          className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-950 tracking-tight">
                {copy.intake.outputTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lastExtraction
                  ? `${lastExtraction.confidencePct}% · ${lastExtraction.durationMs} ms · ${lastExtraction.detectedLanguage}`
                  : copy.intake.pageSubtitle}
              </p>
            </div>

            {isExtracting ? (
              <div className="space-y-3 py-8">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-600" aria-hidden="true" />
                  <span>{copy.intake.extractingButton}</span>
                </div>
                <div className="h-36 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : lastExtraction ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <p className="text-xs leading-relaxed">{lastExtraction.sourceSummary}</p>
                </div>

                {/* Key-Value Parsed Fields */}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs border-y border-slate-200 py-3.5">
                  <div>
                    <dt className="text-slate-500">{copy.controls.batterySoc}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-950 text-sm">
                      {lastExtraction.extracted.batterySocPct !== undefined
                        ? `${lastExtraction.extracted.batterySocPct}%`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{copy.controls.coldRoomTemp}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-950 text-sm">
                      {lastExtraction.extracted.coldRoomTempC !== undefined
                        ? `${lastExtraction.extracted.coldRoomTempC}°C`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{copy.controls.storedCrop}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-950 text-sm">
                      {lastExtraction.extracted.cropType ?? '—'}{' '}
                      {lastExtraction.extracted.tonnageMt !== undefined
                        ? `(${lastExtraction.extracted.tonnageMt} ${copy.controls.mtUnit})`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{copy.controls.feederCutStart}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-950 text-sm">
                      {lastExtraction.extracted.outageStartHour !== undefined
                        ? `${lastExtraction.extracted.outageStartHour.toString().padStart(2, '0')}:00 (${lastExtraction.extracted.outageDurationHours ?? 4}h)`
                        : '—'}
                    </dd>
                  </div>
                </dl>

                {/* Inspectable Raw JSON */}
                <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-52 leading-relaxed">
                  {JSON.stringify(lastExtraction.extracted, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  {copy.intake.outputTitle}
                </p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  {copy.intake.samplePhotosLabel}
                </p>
              </div>
            )}
          </div>

          {lastExtraction && (
            <button
              type="button"
              onClick={() => {
                logFunctionCall('MultimodalIntakeView.applyExtractedAndRun', {
                  extractedFields: Object.keys(lastExtraction.extracted),
                });
                onApplyExtractedAndRun(lastExtraction.extracted);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[42px]"
            >
              <span>{copy.intake.applyAndRun}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
