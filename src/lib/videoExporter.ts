import type { SceneConfig, StoryboardBeat } from '../types';
import type { DecodedTimeline } from './audioTimeline';
import { CANVAS_HEIGHT, CANVAS_WIDTH, renderClipFrame } from './clipRenderer';

export interface ExportProgress {
  progressPct: number;
  statusText: string;
}

export async function exportFullVideoBlob(
  beats: StoryboardBeat[],
  scene: SceneConfig,
  timeline: DecodedTimeline,
  writerName: string,
  onProgress?: (p: ExportProgress) => void
): Promise<{ blob: Blob; extension: 'mp4' | 'webm' }> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas for video export.');
  }

  const audioCtx = new AudioContext();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const dest = audioCtx.createMediaStreamDestination();
  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const preferredTypes = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType =
    preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || 'video/webm';
  const extension: 'mp4' | 'webm' = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 4_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const totalExportSec = 32.5; // 30s story + 2.5s quiet end credit card

  // Schedule all English TTS voice buffers onto the recording destination
  const startAudioTime = audioCtx.currentTime + 0.08;
  const scheduledNodes: AudioBufferSourceNode[] = [];
  for (const seg of timeline.audioSegments) {
    const source = audioCtx.createBufferSource();
    source.buffer = seg.buffer;
    source.playbackRate.value = seg.playbackRate;
    source.connect(dest);
    source.start(
      startAudioTime + seg.startSec,
      seg.trimStartSec,
      seg.trimDurationSec
    );
    scheduledNodes.push(source);
  }

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let stopped = false;

    recorder.onstop = () => {
      scheduledNodes.forEach((n) => {
        try {
          n.stop();
        } catch {
          // ignore
        }
      });
      audioCtx.close().catch(() => {});
      const blob = new Blob(chunks, { type: mimeType });
      resolve({ blob, extension });
    };

    recorder.onerror = (event) => {
      cancelAnimationFrame(rafId);
      audioCtx.close().catch(() => {});
      reject(new Error(`Recording failed: ${String(event)}`));
    };

    recorder.start(250);

    const tick = () => {
      if (stopped) return;
      const elapsed = Math.max(0, audioCtx.currentTime - startAudioTime);
      const pct = Math.min(99, Math.round((elapsed / totalExportSec) * 100));
      onProgress?.({
        progressPct: pct,
        statusText:
          elapsed <= 30
            ? `Recording clip (${Math.min(30, elapsed).toFixed(0)}s / 30s)...`
            : 'Adding final credit card...',
      });

      const activeCue =
        timeline.cues.find((c) => elapsed >= c.startSec && elapsed < c.endSec) || null;

      renderClipFrame({
        ctx,
        timeSec: elapsed,
        beats,
        scene,
        activeCue,
        writerName,
        showCreditSlate: elapsed > 30,
      });

      if (elapsed >= totalExportSec) {
        stopped = true;
        onProgress?.({ progressPct: 100, statusText: 'Finalizing download...' });
        recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

export function buildSrtContent(timeline: DecodedTimeline): string {
  const fmt = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 1000);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };

  return timeline.cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${fmt(cue.startSec)} --> ${fmt(cue.endSec)}\n${cue.lines.join('\n')}\n`
    )
    .join('\n');
}
