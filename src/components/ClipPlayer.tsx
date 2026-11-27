import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DecodedTimeline } from '../lib/audioTimeline';
import { buildFallbackSubtitleCues } from '../lib/audioTimeline';
import { CANVAS_HEIGHT, CANVAS_WIDTH, renderClipFrame } from '../lib/clipRenderer';
import type { SceneConfig, StoryboardBeat } from '../types';

interface ClipPlayerProps {
  beats: StoryboardBeat[];
  scene: SceneConfig;
  timeline: DecodedTimeline | null;
  writerName?: string;
}

export function ClipPlayer({
  beats,
  scene,
  timeline,
  writerName = 'Choi Yun Hwa',
}: ClipPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const activeNodesRef = useRef<AudioBufferSourceNode[]>([]);
  const rafRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const currentSecRef = useRef(0);
  const audioAnchorTimeRef = useRef(0);
  const playOffsetRef = useRef(0);
  const playbackSessionRef = useRef(0);

  const fallbackCues = useMemo(() => buildFallbackSubtitleCues(beats), [beats]);
  const activeCueList = timeline?.cues.length ? timeline.cues : fallbackCues;
  const hasVoiceAudio = Boolean(timeline && timeline.audioSegments.length > 0);

  const stopAudioNodes = useCallback(() => {
    for (const node of activeNodesRef.current) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // already stopped
      }
    }
    activeNodesRef.current = [];
  }, []);

  const ensureUnlockedAudioContext = useCallback(() => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioContext();
      gainNodeRef.current = audioCtxRef.current.createGain();
      gainNodeRef.current.gain.value = isMuted ? 0 : 1;
      gainNodeRef.current.connect(audioCtxRef.current.destination);
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    try {
      const silent = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
    return ctx;
  }, [isMuted]);

  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setValueAtTime(
        isMuted ? 0 : 1,
        audioCtxRef.current.currentTime
      );
    }
  }, [isMuted]);

  const drawAt = useCallback(
    (sec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const activeCue =
        activeCueList.find((c) => sec >= c.startSec && sec < c.endSec) || null;

      renderClipFrame({
        ctx,
        timeSec: sec,
        beats,
        scene,
        activeCue,
        writerName,
        showCreditSlate: false,
      });
    },
    [activeCueList, beats, scene, writerName]
  );

  useEffect(() => {
    drawAt(currentSecRef.current);
  }, [drawAt]);

  useEffect(() => {
    return () => {
      playbackSessionRef.current += 1;
      cancelAnimationFrame(rafRef.current);
      stopAudioNodes();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopAudioNodes]);

  const scheduleAudioFrom = useCallback(
    (audioCtx: AudioContext, anchorCtxTime: number, offsetSec: number) => {
      stopAudioNodes();
      if (!timeline || timeline.audioSegments.length === 0) return;

      const targetGain = gainNodeRef.current || audioCtx.destination;
      const nodes: AudioBufferSourceNode[] = [];

      for (const seg of timeline.audioSegments) {
        if (seg.endSec <= offsetSec) continue;

        const source = audioCtx.createBufferSource();
        source.buffer = seg.buffer;
        source.playbackRate.value = seg.playbackRate;
        source.connect(targetGain);

        if (seg.startSec >= offsetSec) {
          source.start(
            anchorCtxTime + (seg.startSec - offsetSec),
            seg.trimStartSec,
            seg.trimDurationSec
          );
        } else {
          const skipBufferSec = (offsetSec - seg.startSec) * seg.playbackRate;
          const remainingBufferSec = seg.trimDurationSec - skipBufferSec;
          if (remainingBufferSec > 0.02) {
            source.start(
              anchorCtxTime,
              seg.trimStartSec + skipBufferSec,
              remainingBufferSec
            );
          }
        }
        nodes.push(source);
      }

      activeNodesRef.current = nodes;
    },
    [stopAudioNodes, timeline]
  );

  const pausePlayback = useCallback(() => {
    playbackSessionRef.current += 1;
    cancelAnimationFrame(rafRef.current);
    stopAudioNodes();
    setIsPlaying(false);
  }, [stopAudioNodes]);

  const startPlaybackFrom = useCallback(
    async (startOffset: number) => {
      const sessionId = ++playbackSessionRef.current;
      const audioCtx = ensureUnlockedAudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      if (sessionId !== playbackSessionRef.current) return;

      const clampedStart = startOffset >= 29.9 ? 0 : Math.max(0, startOffset);
      currentSecRef.current = clampedStart;
      setCurrentSec(clampedStart);
      playOffsetRef.current = clampedStart;

      // Use audioCtx.currentTime as the single master clock for both voice and subtitles
      const anchorTime = audioCtx.currentTime + 0.04;
      audioAnchorTimeRef.current = anchorTime;

      scheduleAudioFrom(audioCtx, anchorTime, clampedStart);
      setIsPlaying(true);

      const loop = () => {
        if (sessionId !== playbackSessionRef.current) return;
        const elapsed = Math.max(0, audioCtx.currentTime - audioAnchorTimeRef.current);
        const nextSec = Math.min(30, playOffsetRef.current + elapsed);
        currentSecRef.current = nextSec;
        setCurrentSec(nextSec);
        drawAt(nextSec);

        if (nextSec >= 30) {
          stopAudioNodes();
          setIsPlaying(false);
          return;
        }
        rafRef.current = requestAnimationFrame(loop);
      };

      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(loop);
    },
    [drawAt, ensureUnlockedAudioContext, scheduleAudioFrom, stopAudioNodes]
  );

  const togglePlay = () => {
    if (isPlaying) {
      pausePlayback();
    } else {
      void startPlaybackFrom(currentSecRef.current);
    }
  };

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, Math.min(30, sec));
    currentSecRef.current = clamped;
    setCurrentSec(clamped);
    drawAt(clamped);
    if (isPlaying) {
      void startPlaybackFrom(clamped);
    }
  };

  const currentBeat =
    beats.find((b) => currentSec >= b.startSec && currentSec < b.endSec) ||
    beats[beats.length - 1];

  return (
    <div className="rounded-2xl bg-white border border-[#E2E4DD] overflow-hidden shadow-[0_2px_8px_rgba(29,37,34,0.05)]">
      {/* 16:9 Canvas Stage */}
      <div className="relative aspect-video w-full bg-[#1D2522]">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onClick={togglePlay}
          className="w-full h-full block cursor-pointer"
        />
      </div>

      {/* Controls & Beat Scrubber */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#2F5D50] hover:bg-[#254B40] text-white font-semibold text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-5 h-5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  {currentSec >= 29.8 ? 'Replay 30s' : 'Play'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void startPlaybackFrom(0)}
              aria-label="Restart from beginning"
              className="min-h-[48px] min-w-[48px] px-3.5 py-2.5 rounded-xl bg-[#ECEEE9] hover:bg-[#E1E4DD] text-[#1D2522] font-medium text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Restart</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="min-h-[48px] min-w-[48px] px-3 py-2.5 rounded-xl bg-[#ECEEE9] hover:bg-[#E1E4DD] text-[#1D2522] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-5 h-5 text-[#B44332]" />
              ) : (
                <Volume2 className="w-5 h-5 text-[#2F5D50]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-[#525E59] font-mono-tabular">
            <span className="font-semibold text-[#1D2522]">
              00:{String(Math.floor(currentSec)).padStart(2, '0')} / 00:30
            </span>
            {currentBeat && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-medium text-[#2F5D50]">
                  {currentBeat.label} ({currentBeat.timeLabel})
                </span>
              </>
            )}
          </div>
        </div>

        {!hasVoiceAudio && (
          <p className="text-sm text-[#B86A24] font-medium">
            English voice is not ready yet — click "Generate All Clips &amp; Voice" to hear spoken audio.
          </p>
        )}

        {/* Interactive Scrubber */}
        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={30}
            step={0.1}
            value={currentSec}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Video timeline"
            className="w-full accent-[#2F5D50] h-2 cursor-pointer"
          />

          {/* 4 Beat Jump Buttons */}
          <div className="grid grid-cols-4 gap-2">
            {beats.map((b) => {
              const active = currentBeat?.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => seekTo(b.startSec + 0.05)}
                  className={`min-h-[44px] px-2 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-colors text-center cursor-pointer ${
                    active
                      ? 'bg-[#E8EFEA] text-[#2F5D50] border border-[#2F5D50]/40 font-semibold'
                      : 'bg-[#F6F7F4] text-[#525E59] hover:bg-[#ECEEE9]'
                  }`}
                >
                  <span className="block truncate">{b.label}</span>
                  <span className="block text-[11px] font-mono-tabular opacity-80">
                    {b.timeLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
