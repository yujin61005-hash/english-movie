import {
  ArrowLeft,
  Check,
  Clapperboard,
  Loader2,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import type { DecodedTimeline } from '../lib/audioTimeline';
import type { BeatClipState, SceneConfig, StoryboardBeat } from '../types';
import { ClipPlayer } from './ClipPlayer';

interface VideoScreenProps {
  beats: StoryboardBeat[];
  scene: SceneConfig;
  clipStates: Record<string, BeatClipState>;
  timeline: DecodedTimeline | null;
  isGeneratingAll: boolean;
  onGenerateAll: () => void;
  onRegenerateBeatAudio: (beatIndex: number) => void;
  onBack: () => void;
  onNextToFinal: () => void;
  error: string | null;
}

const STYLE_NAMES: Record<SceneConfig['style'], string> = {
  '2d': '2D Animation',
  clay: 'Clay',
  watercolor: 'Watercolor',
  'live-action': 'Live-Action Style',
};

export function VideoScreen({
  beats,
  scene,
  clipStates,
  timeline,
  isGeneratingAll,
  onGenerateAll,
  onRegenerateBeatAudio,
  onBack,
  onNextToFinal,
  error,
}: VideoScreenProps) {
  const readyCount = beats.filter((b) => clipStates[b.id]?.status === 'ready').length;
  const allReady = readyCount === beats.length && timeline !== null;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2F5D50]">
            Step 4 of 5 · Video & Voice Synthesis
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2522] text-balance">
            Animate all 4 beats with English voice
          </h1>
          <p className="text-base text-[#525E59] max-w-2xl">
            Style: <strong>{STYLE_NAMES[scene.style]}</strong> · Palette:{' '}
            <strong>{scene.characterLook.paletteName}</strong> · Burned-in white bold subtitles synced word for word.
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerateAll}
          disabled={isGeneratingAll}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2F5D50] hover:bg-[#254B40] disabled:bg-[#9EB0A9] text-white font-semibold text-base inline-flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
        >
          {isGeneratingAll ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Generating ({readyCount}/4)...
            </>
          ) : (
            <>
              <RefreshCw className="w-5 h-5" />
              {allReady ? 'Regenerate All Voice & Clips' : 'Generate All Clips & Voice'}
            </>
          )}
        </button>
      </div>

      {/* Main 30-Second Preview Player */}
      <ClipPlayer beats={beats} scene={scene} timeline={timeline} />

      {/* Per-Beat Clip & Voice Status Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {beats.map((beat) => {
          const st = clipStates[beat.id] || {
            beatId: beat.id,
            status: 'idle',
            segments: [],
            totalAudioDurationSec: 0,
          };

          return (
            <div
              key={beat.id}
              className="rounded-2xl bg-white border border-[#E2E4DD] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-[#525E59]">
                  <span>{beat.timeLabel}</span>
                  <span>
                    {st.status === 'ready' && (
                      <span className="inline-flex items-center gap-1 text-[#2F5D50] font-sans font-semibold">
                        <Check className="w-3.5 h-3.5" /> Ready
                      </span>
                    )}
                    {st.status === 'generating' && (
                      <span className="inline-flex items-center gap-1 text-[#2F5D50] font-sans font-semibold">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Voice...
                      </span>
                    )}
                    {st.status === 'idle' && <span>Pending</span>}
                    {st.status === 'error' && (
                      <span className="text-[#B44332] font-sans font-semibold">Error</span>
                    )}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#1D2522]">
                  0{beat.index + 1}. {beat.label}
                </h3>

                <p className="text-sm text-[#525E59] line-clamp-2">
                  {beat.dialogue.map((d) => d.text).join(' ')}
                </p>

                {st.error && (
                  <p className="text-xs text-[#B44332]">{st.error}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onRegenerateBeatAudio(beat.index)}
                disabled={isGeneratingAll || st.status === 'generating'}
                className="min-h-[44px] w-full px-3 py-2 rounded-xl bg-[#F2F4EF] hover:bg-[#E5E9E0] disabled:opacity-50 text-sm font-medium text-[#1D2522] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#2F5D50]" />
                {st.status === 'ready' ? 'Redo Beat Voice' : 'Generate Beat'}
              </button>
            </div>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FBF0EE] border border-[#E5B8B0] p-4 text-base text-[#8C2F23]"
        >
          {error}
        </div>
      )}

      {/* Navigation */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#EAECE6] hover:bg-[#DFE2DA] text-[#1D2522] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Storyboard
        </button>

        <button
          type="button"
          onClick={onNextToFinal}
          disabled={!allReady}
          className="min-h-[54px] px-8 py-3.5 rounded-2xl bg-[#2F5D50] hover:bg-[#254B40] disabled:bg-[#9EB0A9] disabled:cursor-not-allowed text-white font-semibold text-base inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer"
        >
          <Clapperboard className="w-5 h-5" />
          Next: Final Screen & Download
        </button>
      </div>
    </section>
  );
}
