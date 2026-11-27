import type { BeatClipState, StoryboardBeat, TtsSegment } from '../types';
import { wrapSubtitleTwoLines } from './scriptUtils';

export interface ScheduledSubtitleCue {
  beatIndex: number;
  beatId: StoryboardBeat['id'];
  speaker: 'main' | 'friend';
  speakerName: string;
  fullLineText: string;
  lines: string[]; // Guaranteed max 2 lines
  startSec: number;
  endSec: number;
  audioStartSec: number;
  audioEndSec: number;
  playbackRate: number;
  buffer: AudioBuffer | null;
}

export interface DecodedTimeline {
  totalDurationSec: number; // Always 30s
  cues: ScheduledSubtitleCue[];
  audioSegments: Array<{
    cueIndex: number;
    speaker: 'main' | 'friend';
    startSec: number;
    endSec: number;
    trimStartSec: number;
    trimDurationSec: number;
    playbackRate: number;
    buffer: AudioBuffer;
  }>;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const normalized = base64
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/\s/g, '');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Direct RIFF/WAV (or raw 16-bit PCM 24kHz) parser into Web Audio AudioBuffer
 * so browser codec quirks never cause silent playback.
 */
function parseWavOrPcmToAudioBuffer(
  audioCtx: BaseAudioContext,
  bytes: Uint8Array
): AudioBuffer {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataOffset = 0;
  let dataLength = bytes.byteLength;

  const isRiff =
    bytes.length >= 44 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;

  if (isRiff) {
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const chunkId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
      const chunkSize = view.getUint32(offset + 4, true);
      if (chunkId === 'fmt ') {
        numChannels = view.getUint16(offset + 10, true) || 1;
        sampleRate = view.getUint32(offset + 12, true) || 24000;
        bitsPerSample = view.getUint16(offset + 22, true) || 16;
      } else if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataLength = Math.min(chunkSize, bytes.length - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
  }

  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const totalSamples = Math.floor(dataLength / (numChannels * bytesPerSample));
  const buffer = audioCtx.createBuffer(numChannels, Math.max(1, totalSamples), sampleRate);

  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = buffer.getChannelData(ch);
    for (let i = 0; i < totalSamples; i++) {
      const byteIndex = dataOffset + (i * numChannels + ch) * bytesPerSample;
      if (byteIndex + 1 < bytes.length) {
        const sample = view.getInt16(byteIndex, true);
        channelData[i] = sample / 32768;
      }
    }
  }

  return buffer;
}

export async function decodeTtsSegmentAudio(
  audioCtx: BaseAudioContext,
  segment: TtsSegment
): Promise<{ buffer: AudioBuffer; durationSec: number }> {
  const bytes = base64ToUint8Array(segment.audioBase64);
  try {
    const copy = bytes.slice().buffer;
    const buffer = await audioCtx.decodeAudioData(copy);
    return { buffer, durationSec: buffer.duration };
  } catch {
    const buffer = parseWavOrPcmToAudioBuffer(audioCtx, bytes);
    return { buffer, durationSec: buffer.duration };
  }
}

interface SpeechAnalysis {
  trimStartSec: number;
  trimDurationSec: number;
  windowEnergies: Float32Array;
  windowSec: number;
  startWindowIdx: number;
  endWindowIdx: number;
}

/**
 * Finds the exact start and end of spoken audio inside a TTS AudioBuffer
 * by scanning 10ms RMS energy windows, eliminating leading/trailing silence drift.
 */
function analyzeSpeechBuffer(buffer: AudioBuffer): SpeechAnalysis {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate || 24000;
  const windowSec = 0.01; // 10ms windows
  const winSamples = Math.max(1, Math.floor(sr * windowSec));
  const numWindows = Math.max(1, Math.floor(data.length / winSamples));
  const windowEnergies = new Float32Array(numWindows);

  let maxRms = 0;
  for (let w = 0; w < numWindows; w++) {
    const start = w * winSamples;
    const end = Math.min(data.length, start + winSamples);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const v = data[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    windowEnergies[w] = rms;
    if (rms > maxRms) maxRms = rms;
  }

  const threshold = Math.max(0.008, maxRms * 0.08);
  let firstActive = 0;
  let lastActive = numWindows - 1;

  for (let w = 0; w < numWindows; w++) {
    if (windowEnergies[w] >= threshold) {
      firstActive = w;
      break;
    }
  }
  for (let w = numWindows - 1; w >= 0; w--) {
    if (windowEnergies[w] >= threshold) {
      lastActive = w;
      break;
    }
  }

  // Keep a small 30ms attack pad and 50ms release pad so consonants never clip
  const startWindowIdx = Math.max(0, firstActive - 3);
  const endWindowIdx = Math.min(numWindows - 1, lastActive + 5);
  const trimStartSec = startWindowIdx * windowSec;
  const trimEndSec = Math.min(buffer.duration, (endWindowIdx + 1) * windowSec);
  const trimDurationSec = Math.max(0.15, trimEndSec - trimStartSec);

  return {
    trimStartSec,
    trimDurationSec,
    windowEnergies,
    windowSec,
    startWindowIdx,
    endWindowIdx,
  };
}

function findBestPauseRatio(analysis: SpeechAnalysis | null, targetRatio: number): number {
  if (!analysis) return targetRatio;
  const span = analysis.endWindowIdx - analysis.startWindowIdx;
  if (span < 30) return targetRatio;

  const minIdx = analysis.startWindowIdx + Math.max(5, Math.floor(span * (targetRatio - 0.14)));
  const maxIdx = analysis.startWindowIdx + Math.min(span - 5, Math.floor(span * (targetRatio + 0.14)));

  let bestIdx = analysis.startWindowIdx + Math.floor(span * targetRatio);
  let lowestScore = Infinity;

  for (let w = minIdx; w <= maxIdx; w++) {
    // 30ms smoothed energy so we pick a genuine pause between words/clauses
    const avg =
      (analysis.windowEnergies[Math.max(0, w - 1)] +
        analysis.windowEnergies[w] +
        analysis.windowEnergies[Math.min(analysis.windowEnergies.length - 1, w + 1)]) /
      3;
    if (avg < lowestScore) {
      lowestScore = avg;
      bestIdx = w;
    }
  }

  return (bestIdx - analysis.startWindowIdx) / span;
}

/**
 * Splits a spoken sentence into sequential subtitle chunks, each strictly <= 2 lines,
 * aligning split boundaries to real acoustic pauses inside the speech buffer.
 */
function splitIntoMaxTwoLineChunks(
  text: string,
  startSec: number,
  endSec: number,
  analysis: SpeechAnalysis | null,
  maxCharsPerLine = 38
): Array<{ lines: string[]; startSec: number; endSec: number }> {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const fullLength = words.join(' ').length;
  if (fullLength <= maxCharsPerLine * 2) {
    return [
      {
        lines: wrapSubtitleTwoLines(text, maxCharsPerLine),
        startSec,
        endSec,
      },
    ];
  }

  const chunks: string[] = [];
  let current: string[] = [];
  for (const word of words) {
    const candidate = [...current, word].join(' ');
    if (candidate.length > maxCharsPerLine * 1.85 && current.length > 0) {
      chunks.push(current.join(' '));
      current = [word];
    } else {
      current.push(word);
    }
  }
  if (current.length > 0) {
    chunks.push(current.join(' '));
  }

  if (chunks.length === 1) {
    return [
      {
        lines: wrapSubtitleTwoLines(chunks[0], maxCharsPerLine),
        startSec,
        endSec,
      },
    ];
  }

  // Weight by spoken character length (punctuation-stripped) and snap to acoustic pauses
  const chunkWeights = chunks.map((c) =>
    Math.max(1, c.replace(/[^a-zA-Z0-9]/g, '').length)
  );
  const totalWeight = chunkWeights.reduce((a, b) => a + b, 0);
  const totalDur = Math.max(0.2, endSec - startSec);

  const boundaries: number[] = [0];
  let cumWeight = 0;
  for (let i = 0; i < chunks.length - 1; i++) {
    cumWeight += chunkWeights[i];
    const nominalRatio = cumWeight / totalWeight;
    const snappedRatio = findBestPauseRatio(analysis, nominalRatio);
    const prev = boundaries[boundaries.length - 1];
    boundaries.push(Math.max(prev + 0.08, Math.min(0.92, snappedRatio)));
  }
  boundaries.push(1);

  return chunks.map((chunkText, idx) => ({
    lines: wrapSubtitleTwoLines(chunkText, maxCharsPerLine),
    startSec: startSec + boundaries[idx] * totalDur,
    endSec: startSec + boundaries[idx + 1] * totalDur,
  }));
}

export function buildFallbackSubtitleCues(beats: StoryboardBeat[]): ScheduledSubtitleCue[] {
  const cues: ScheduledSubtitleCue[] = [];
  for (const beat of beats) {
    const beatDur = beat.endSec - beat.startSec;
    const lines = beat.dialogue.filter((d) => d.text.trim().length > 0);
    if (lines.length === 0) continue;

    const totalWords = lines.reduce(
      (sum, l) => sum + l.text.trim().split(/\s+/).filter(Boolean).length,
      0
    );
    let cursor = beat.startSec + 0.15;
    const usable = Math.max(1, beatDur - 0.3);

    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const wc = l.text.trim().split(/\s+/).filter(Boolean).length;
      const segDur =
        i === lines.length - 1
          ? beat.endSec - 0.1 - cursor
          : (wc / Math.max(1, totalWords)) * usable;
      const segStart = cursor;
      const segEnd = Math.min(beat.endSec - 0.05, segStart + Math.max(0.8, segDur));
      const subChunks = splitIntoMaxTwoLineChunks(l.text, segStart, segEnd, null);
      for (const chunk of subChunks) {
        cues.push({
          beatIndex: beat.index,
          beatId: beat.id,
          speaker: l.speaker,
          speakerName: l.speakerName,
          fullLineText: l.text,
          lines: chunk.lines,
          startSec: chunk.startSec,
          endSec: chunk.endSec,
          audioStartSec: segStart,
          audioEndSec: segEnd,
          playbackRate: 1,
          buffer: null,
        });
      }
      cursor = segEnd + 0.08;
    }
  }
  return cues;
}

export async function buildDecodedTimeline(
  audioCtx: BaseAudioContext,
  beats: StoryboardBeat[],
  clipStates: Record<string, BeatClipState>
): Promise<DecodedTimeline> {
  const cues: ScheduledSubtitleCue[] = [];
  const audioSegments: DecodedTimeline['audioSegments'] = [];

  for (const beat of beats) {
    const beatState = clipStates[beat.id];
    const beatStart = beat.startSec;
    const beatEnd = beat.endSec;
    const beatDuration = beatEnd - beatStart;
    const usableDuration = Math.max(1.5, beatDuration - 0.24);

    const rawSegments: TtsSegment[] =
      beatState?.segments && beatState.segments.length > 0
        ? beatState.segments
        : beat.dialogue.map((d) => ({
            speaker: d.speaker,
            speakerName: d.speakerName,
            text: d.text,
            audioBase64: '',
            mimeType: 'audio/wav',
          }));

    const decodedList: Array<{
      seg: TtsSegment;
      buffer: AudioBuffer | null;
      trimStartSec: number;
      dur: number;
      analysis: SpeechAnalysis | null;
    }> = [];

    for (const seg of rawSegments) {
      if (seg.audioBase64) {
        const { buffer } = await decodeTtsSegmentAudio(audioCtx, seg);
        const analysis = analyzeSpeechBuffer(buffer);
        decodedList.push({
          seg,
          buffer,
          trimStartSec: analysis.trimStartSec,
          dur: analysis.trimDurationSec,
          analysis,
        });
      } else {
        const estDur = Math.max(1.2, seg.text.split(/\s+/).length * 0.42);
        decodedList.push({
          seg,
          buffer: null,
          trimStartSec: 0,
          dur: estDur,
          analysis: null,
        });
      }
    }

    const gap = decodedList.length > 1 ? 0.16 : 0;
    const totalGap = gap * Math.max(0, decodedList.length - 1);
    const rawSpeechTotal = decodedList.reduce((sum, item) => sum + item.dur, 0);

    const maxSpeechSpace = Math.max(1, usableDuration - totalGap);
    const playbackRate =
      rawSpeechTotal > maxSpeechSpace
        ? Math.min(1.45, rawSpeechTotal / maxSpeechSpace)
        : 1.0;

    const scaledSpeechTotal = rawSpeechTotal / playbackRate + totalGap;
    const leadIn = Math.max(0.1, Math.min(0.35, (beatDuration - scaledSpeechTotal) / 2));

    let cursor = beatStart + leadIn;
    for (let idx = 0; idx < decodedList.length; idx++) {
      const item = decodedList[idx];
      const segPlayDur = item.dur / playbackRate;
      const segStart = cursor;
      // Keep subtitle end strictly identical to played audio end
      const segEnd = segStart + segPlayDur;

      const subChunks = splitIntoMaxTwoLineChunks(
        item.seg.text,
        segStart,
        segEnd,
        item.analysis
      );
      for (const chunk of subChunks) {
        const cueIndex = cues.length;
        cues.push({
          beatIndex: beat.index,
          beatId: beat.id,
          speaker: item.seg.speaker,
          speakerName: item.seg.speakerName,
          fullLineText: item.seg.text,
          lines: chunk.lines,
          startSec: chunk.startSec,
          endSec: chunk.endSec,
          audioStartSec: segStart,
          audioEndSec: segEnd,
          playbackRate,
          buffer: item.buffer,
        });

        if (item.buffer && chunk === subChunks[0]) {
          audioSegments.push({
            cueIndex,
            speaker: item.seg.speaker,
            startSec: segStart,
            endSec: segEnd,
            trimStartSec: item.trimStartSec,
            trimDurationSec: item.dur,
            playbackRate,
            buffer: item.buffer,
          });
        }
      }

      cursor = segEnd + gap;
    }
  }

  return {
    totalDurationSec: 30,
    cues,
    audioSegments,
  };
}
