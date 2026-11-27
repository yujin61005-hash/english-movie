import { useCallback, useRef, useState } from 'react';
import { FinalScreen } from './components/FinalScreen';
import { InputScreen } from './components/InputScreen';
import { SceneScreen } from './components/SceneScreen';
import { StoryboardScreen } from './components/StoryboardScreen';
import { VideoScreen } from './components/VideoScreen';
import type { DecodedTimeline } from './lib/audioTimeline';
import { buildDecodedTimeline } from './lib/audioTimeline';
import type {
  AppStep,
  BeatClipState,
  ExpressionItem,
  SceneConfig,
  StoryboardBeat,
  TtsSegment,
} from './types';
import { DEFAULT_EXPRESSIONS, DEFAULT_SCENE_CONFIG } from './types';

const STEPS: Array<{ id: AppStep; num: string; label: string }> = [
  { id: 'input', num: '1', label: 'Expressions' },
  { id: 'scene', num: '2', label: 'Scene' },
  { id: 'storyboard', num: '3', label: 'Storyboard' },
  { id: 'video', num: '4', label: 'Video' },
  { id: 'final', num: '5', label: 'Final' },
];

export default function App() {
  const [step, setStep] = useState<AppStep>('input');
  const [expressions, setExpressions] = useState<ExpressionItem[]>(() =>
    DEFAULT_EXPRESSIONS.map((e) => ({ ...e }))
  );
  const [scene, setScene] = useState<SceneConfig>(() => ({
    ...DEFAULT_SCENE_CONFIG,
    characterLook: { ...DEFAULT_SCENE_CONFIG.characterLook },
  }));
  const [beats, setBeats] = useState<StoryboardBeat[]>([]);
  const [clipStates, setClipStates] = useState<Record<string, BeatClipState>>({});
  const [timeline, setTimeline] = useState<DecodedTimeline | null>(null);
  const [writerName, setWriterName] = useState('Choi Yun Hwa');

  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [regeneratingBeatIdx, setRegeneratingBeatIdx] = useState<number | null>(null);
  const [isGeneratingAllVideo, setIsGeneratingAllVideo] = useState(false);

  const [sceneError, setSceneError] = useState<string | null>(null);
  const [storyboardError, setStoryboardError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  const decodeCtxRef = useRef<BaseAudioContext | null>(null);

  const getDecodeContext = (): BaseAudioContext => {
    if (!decodeCtxRef.current) {
      decodeCtxRef.current =
        typeof OfflineAudioContext !== 'undefined'
          ? new OfflineAudioContext(1, 24000, 24000)
          : new AudioContext();
    }
    return decodeCtxRef.current;
  };

  const handleGenerateStoryboard = async () => {
    setIsGeneratingStoryboard(true);
    setSceneError(null);
    try {
      const validExpressions = expressions.filter(
        (e) => e.expression.trim().length > 0 && e.movie.trim().length > 0
      );
      const res = await fetch('/api/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expressions: validExpressions, scene }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate storyboard.');
      }
      setBeats(data.beats);
      // Reset previously generated audio when storyboard changes
      setClipStates({});
      setTimeline(null);
      setStep('storyboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSceneError(
        err instanceof Error ? err.message : 'Storyboard generation failed.'
      );
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const handleRegenerateBeat = async (beatIndex: number) => {
    setRegeneratingBeatIdx(beatIndex);
    setStoryboardError(null);
    try {
      const validExpressions = expressions.filter(
        (e) => e.expression.trim().length > 0 && e.movie.trim().length > 0
      );
      const res = await fetch('/api/storyboard/regenerate-beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beatIndex,
          currentBeats: beats,
          expressions: validExpressions,
          scene,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to regenerate beat.');
      }
      const nextBeats = beats.map((b, i) => (i === beatIndex ? data.beat : b));
      setBeats(nextBeats);
      // Mark this beat's clip state as stale
      const targetId = beats[beatIndex]?.id;
      if (targetId) {
        setClipStates((prev) => {
          const copy = { ...prev };
          delete copy[targetId];
          return copy;
        });
        setTimeline(null);
      }
    } catch (err) {
      setStoryboardError(
        err instanceof Error ? err.message : 'Failed to regenerate beat.'
      );
    } finally {
      setRegeneratingBeatIdx(null);
    }
  };

  const generateSingleBeatTts = useCallback(
    async (beat: StoryboardBeat): Promise<BeatClipState> => {
      setClipStates((prev) => ({
        ...prev,
        [beat.id]: {
          beatId: beat.id,
          status: 'generating',
          segments: prev[beat.id]?.segments || [],
          totalAudioDurationSec: prev[beat.id]?.totalAudioDurationSec || 0,
        },
      }));

      try {
        const res = await fetch('/api/tts/beat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dialogue: beat.dialogue,
            mainVoice: scene.mainVoice,
            friendVoice: scene.friendVoice,
            emotionHint: beat.visualCues.mainEmotion,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to generate English voice.');
        }

        const segments: TtsSegment[] = data.segments || [];
        const readyState: BeatClipState = {
          beatId: beat.id,
          status: 'ready',
          segments,
          totalAudioDurationSec: 0,
        };
        setClipStates((prev) => ({ ...prev, [beat.id]: readyState }));
        return readyState;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Voice generation failed.';
        const errorState: BeatClipState = {
          beatId: beat.id,
          status: 'error',
          segments: [],
          totalAudioDurationSec: 0,
          error: message,
        };
        setClipStates((prev) => ({ ...prev, [beat.id]: errorState }));
        throw err;
      }
    },
    [scene.friendVoice, scene.mainVoice]
  );

  const handleGenerateAllVideo = useCallback(
    async (targetBeats: StoryboardBeat[] = beats, forceAll = false) => {
      if (targetBeats.length === 0) return;
      setIsGeneratingAllVideo(true);
      setVideoError(null);
      try {
        const nextStates: Record<string, BeatClipState> = { ...clipStates };
        for (const beat of targetBeats) {
          if (!forceAll && nextStates[beat.id]?.status === 'ready') {
            continue;
          }
          const st = await generateSingleBeatTts(beat);
          nextStates[beat.id] = st;
        }
        const builtTimeline = await buildDecodedTimeline(
          getDecodeContext(),
          targetBeats,
          nextStates
        );
        setTimeline(builtTimeline);
      } catch (err) {
        setVideoError(
          err instanceof Error ? err.message : 'Failed to generate voice clips.'
        );
      } finally {
        setIsGeneratingAllVideo(false);
      }
    },
    [beats, clipStates, generateSingleBeatTts]
  );

  const handleRegenerateBeatAudio = async (beatIndex: number) => {
    const beat = beats[beatIndex];
    if (!beat) return;
    setVideoError(null);
    try {
      const st = await generateSingleBeatTts(beat);
      const nextStates = { ...clipStates, [beat.id]: st };
      const allDone = beats.every((b) => nextStates[b.id]?.status === 'ready');
      if (allDone) {
        const builtTimeline = await buildDecodedTimeline(
          getDecodeContext(),
          beats,
          nextStates
        );
        setTimeline(builtTimeline);
      }
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Could not regenerate beat voice.'
      );
    }
  };

  const handleProceedToVideo = () => {
    setStep('video');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const allReady = beats.every((b) => clipStates[b.id]?.status === 'ready');
    if (!allReady) {
      handleGenerateAllVideo(beats);
    }
  };

  const canVisitStep = (targetId: AppStep): boolean => {
    if (targetId === 'input' || targetId === 'scene') return true;
    if (targetId === 'storyboard' || targetId === 'video') return beats.length === 4;
    if (targetId === 'final') {
      return beats.length === 4 && timeline !== null;
    }
    return false;
  };

  const handleStartOver = () => {
    setStep('input');
    setBeats([]);
    setClipStates({});
    setTimeline(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F4] text-[#1D2522]">
      {/* Compact 3-zone Top Bar (56px height, <15% mobile sticky cap) */}
      <header className="sticky top-0 z-30 h-14 bg-[#F6F7F4]/92 backdrop-blur-md border-b border-[#E2E4DD]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setStep('input');
            }}
            className="text-lg font-bold tracking-tight text-[#1D2522] whitespace-nowrap shrink-0 font-display"
          >
            Running Late
          </a>

          <nav
            aria-label="Workflow steps"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {STEPS.map((s) => {
              const active = step === s.id;
              const unlocked = canVisitStep(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && setStep(s.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    active
                      ? 'border-[#2F5D50] text-[#1D2522] font-semibold'
                      : unlocked
                      ? 'border-transparent text-[#525E59] hover:text-[#1D2522]'
                      : 'border-transparent text-[#A4AEA9]'
                  }`}
                >
                  {s.num}. {s.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleStartOver}
            className="min-h-[38px] px-3.5 py-1.5 text-sm font-medium text-[#2F5D50] bg-[#E8EFEA] hover:bg-[#DCE7E0] rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Reset
          </button>
        </div>
      </header>

      {/* Mobile inline step strip (non-sticky so sticky cap stays <=15%) */}
      <div className="md:hidden border-b border-[#E2E4DD] bg-white px-3 py-2">
        <div className="grid grid-cols-5 gap-1">
          {STEPS.map((s) => {
            const active = step === s.id;
            const unlocked = canVisitStep(s.id);
            return (
              <button
                key={s.id}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && setStep(s.id)}
                className={`min-h-[44px] px-1 py-1.5 rounded-lg text-xs font-medium text-center truncate transition-colors ${
                  active
                    ? 'bg-[#2F5D50] text-white font-semibold'
                    : unlocked
                    ? 'text-[#3A4641] bg-[#F6F7F4]'
                    : 'text-[#A4AEA9]'
                }`}
              >
                {s.num}. {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {step === 'input' && (
          <InputScreen
            expressions={expressions}
            onChange={setExpressions}
            onNext={() => {
              setStep('scene');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {step === 'scene' && (
          <SceneScreen
            scene={scene}
            onChange={setScene}
            onBack={() => {
              setStep('input');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onGenerateStoryboard={handleGenerateStoryboard}
            isGenerating={isGeneratingStoryboard}
            error={sceneError}
          />
        )}

        {step === 'storyboard' && (
          <StoryboardScreen
            beats={beats}
            expressions={expressions}
            scene={scene}
            onUpdateBeats={(next) => {
              setBeats(next);
              setClipStates({});
              setTimeline(null);
            }}
            onRegenerateBeat={handleRegenerateBeat}
            regeneratingIndex={regeneratingBeatIdx}
            onBack={() => {
              setStep('scene');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNextToVideo={handleProceedToVideo}
            error={storyboardError}
          />
        )}

        {step === 'video' && (
          <VideoScreen
            beats={beats}
            scene={scene}
            clipStates={clipStates}
            timeline={timeline}
            isGeneratingAll={isGeneratingAllVideo}
            onGenerateAll={() => handleGenerateAllVideo(beats)}
            onRegenerateBeatAudio={handleRegenerateBeatAudio}
            onBack={() => {
              setStep('storyboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNextToFinal={() => {
              setStep('final');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            error={videoError}
          />
        )}

        {step === 'final' && (
          <FinalScreen
            beats={beats}
            expressions={expressions}
            scene={scene}
            timeline={timeline}
            writerName={writerName}
            onChangeWriterName={setWriterName}
            onBack={() => {
              setStep('video');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartOver={handleStartOver}
          />
        )}
      </main>
    </div>
  );
}
