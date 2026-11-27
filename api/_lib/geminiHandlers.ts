import { Buffer } from 'node:buffer';
import { GoogleGenAI, Type } from '@google/genai';

export interface ApiRequest {
  method?: string;
  body?: unknown;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
  end?(chunk?: string): void;
}

export interface ExpressionInput {
  id: string;
  expression: string;
  koreanMeaning: string;
  movie: string;
}

export interface SceneInput {
  place: string;
  characters: string;
  situation: string;
  style: string;
  characterLook: {
    mainName: string;
    mainTopColor: string;
    mainBagColor: string;
    friendName: string;
    friendTopColor: string;
  };
}

export interface DialogueLineInput {
  speaker: 'main' | 'friend';
  speakerName: string;
  text: string;
}

export interface BeatPayload {
  id: 'hook' | 'problem' | 'turn' | 'close';
  index: number;
  label: string;
  labelKo: string;
  startSec: number;
  endSec: number;
  timeLabel: string;
  timeLabelKo: string;
  sceneDescription: string;
  dialogue: DialogueLineInput[];
  usedExpressions: {
    expression: string;
    koreanMeaning: string;
    movie: string;
  }[];
  visualCues: {
    location: string;
    mainAction: string;
    mainEmotion: string;
    friendPresent: boolean;
    friendAction: string;
    props: string[];
    cameraMotion: string;
  };
}

const BEAT_META = [
  { id: 'hook', index: 0, label: 'Hook', labelKo: '도입', startSec: 0, endSec: 7, timeLabel: '0–7s', timeLabelKo: '0–7초' },
  { id: 'problem', index: 1, label: 'Problem', labelKo: '위기', startSec: 7, endSec: 15, timeLabel: '7–15s', timeLabelKo: '7–15초' },
  { id: 'turn', index: 2, label: 'Turn', labelKo: '반전', startSec: 15, endSec: 23, timeLabel: '15–23s', timeLabelKo: '15–23초' },
  { id: 'close', index: 3, label: 'Close', labelKo: '결말', startSec: 23, endSec: 30, timeLabel: '23–30s', timeLabelKo: '23–30초' },
] as const;

const visualCuesSchema = {
  type: Type.OBJECT,
  properties: {
    location: {
      type: Type.STRING,
      description: 'One of: bedroom, desk_pack, hallway, classroom, courtyard, cafe, library',
    },
    mainAction: {
      type: Type.STRING,
      description: 'One of: wake_up_panic, search_backpack, running_rush, freeze_shock, talking_animated, relieved_laugh, studying_desk, walking_campus',
    },
    mainEmotion: {
      type: Type.STRING,
      description: 'One of: panicked, frantic, confused, shocked, embarrassed, relieved, happy',
    },
    friendPresent: { type: Type.BOOLEAN },
    friendAction: {
      type: Type.STRING,
      description: 'One of: walking_relaxed, laughing, waving, pointing_watch, listening',
    },
    props: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Short prop keys like alarm_clock, backpack, notebooks, coffee_cup, phone, exam_paper',
    },
    cameraMotion: {
      type: Type.STRING,
      description: 'One of: zoom_in, pan_right, pan_left, shake_light, pull_back',
    },
  },
  required: ['location', 'mainAction', 'mainEmotion', 'friendPresent', 'friendAction', 'props', 'cameraMotion'],
};

const beatSchema = {
  type: Type.OBJECT,
  properties: {
    sceneDescription: {
      type: Type.STRING,
      description: '1-2 vivid sentences describing the visual action, character outfits, and setting.',
    },
    dialogue: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          speaker: { type: Type.STRING, description: 'Strictly "main" or "friend"' },
          speakerName: { type: Type.STRING },
          text: {
            type: Type.STRING,
            description: 'Natural spoken English line without speaker name prefixes.',
          },
        },
        required: ['speaker', 'speakerName', 'text'],
      },
    },
    usedExpressions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          expression: { type: Type.STRING },
          koreanMeaning: { type: Type.STRING },
          movie: { type: Type.STRING },
        },
        required: ['expression', 'koreanMeaning', 'movie'],
      },
    },
    visualCues: visualCuesSchema,
  },
  required: ['sceneDescription', 'dialogue', 'usedExpressions', 'visualCues'],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function ensurePost(req: ApiRequest, res: ApiResponse): boolean {
  if (req.method === 'OPTIONS') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    res.status(204);
    if (res.end) {
      res.end();
    } else {
      res.json({});
    }
    return false;
  }
  if (req.method && req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
    return false;
  }
  return true;
}

function parseJsonBody<T>(req: ApiRequest): T {
  if (typeof req.body === 'string') {
    return (req.body.trim() ? JSON.parse(req.body) : {}) as T;
  }
  return (req.body ?? {}) as T;
}

function countWords(beats: Array<{ dialogue: DialogueLineInput[] }>): number {
  return beats
    .flatMap((b) => b.dialogue)
    .map((d) => d.text.trim())
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
}

function findMissing(beats: Array<{ dialogue: DialogueLineInput[] }>, expressions: ExpressionInput[]): ExpressionInput[] {
  const joined = beats
    .flatMap((b) => b.dialogue.map((d) => d.text))
    .join(' ');
  return expressions.filter((e) => !joined.includes(e.expression.trim()));
}

function normalizeVisualCues(cues: Partial<BeatPayload['visualCues']> | undefined, beatIdx: number): BeatPayload['visualCues'] {
  const validLocations = new Set(['bedroom', 'desk_pack', 'hallway', 'classroom', 'courtyard', 'cafe', 'library']);
  const validMainActions = new Set([
    'wake_up_panic',
    'search_backpack',
    'running_rush',
    'freeze_shock',
    'talking_animated',
    'relieved_laugh',
    'studying_desk',
    'walking_campus',
  ]);
  const validEmotions = new Set(['panicked', 'frantic', 'confused', 'shocked', 'embarrassed', 'relieved', 'happy']);
  const validFriendActions = new Set(['walking_relaxed', 'laughing', 'waving', 'pointing_watch', 'listening']);
  const validCameras = new Set(['zoom_in', 'pan_right', 'pan_left', 'shake_light', 'pull_back']);

  const defaults = [
    { location: 'bedroom', mainAction: 'wake_up_panic', mainEmotion: 'panicked', friendPresent: false, friendAction: 'walking_relaxed', props: ['alarm_clock', 'bed'], cameraMotion: 'zoom_in' },
    { location: 'desk_pack', mainAction: 'search_backpack', mainEmotion: 'frantic', friendPresent: false, friendAction: 'walking_relaxed', props: ['backpack', 'notebooks'], cameraMotion: 'shake_light' },
    { location: 'hallway', mainAction: 'running_rush', mainEmotion: 'confused', friendPresent: true, friendAction: 'walking_relaxed', props: ['backpack', 'coffee_cup'], cameraMotion: 'pan_right' },
    { location: 'classroom', mainAction: 'freeze_shock', mainEmotion: 'embarrassed', friendPresent: true, friendAction: 'laughing', props: ['exam_paper', 'phone'], cameraMotion: 'pull_back' },
  ][beatIdx] || { location: 'classroom', mainAction: 'talking_animated', mainEmotion: 'happy', friendPresent: true, friendAction: 'laughing', props: [], cameraMotion: 'zoom_in' };

  return {
    location: cues?.location && validLocations.has(cues.location) ? cues.location : defaults.location,
    mainAction: cues?.mainAction && validMainActions.has(cues.mainAction) ? cues.mainAction : defaults.mainAction,
    mainEmotion: cues?.mainEmotion && validEmotions.has(cues.mainEmotion) ? cues.mainEmotion : defaults.mainEmotion,
    friendPresent: typeof cues?.friendPresent === 'boolean' ? cues.friendPresent : defaults.friendPresent,
    friendAction: cues?.friendAction && validFriendActions.has(cues.friendAction) ? cues.friendAction : defaults.friendAction,
    props: Array.isArray(cues?.props) ? cues.props.slice(0, 4) : defaults.props,
    cameraMotion: cues?.cameraMotion && validCameras.has(cues.cameraMotion) ? cues.cameraMotion : defaults.cameraMotion,
  };
}

export async function handleStoryboard(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!ensurePost(req, res)) return;

  try {
    const { expressions, scene } = parseJsonBody<{
      expressions?: ExpressionInput[];
      scene?: SceneInput;
    }>(req);

    if (!Array.isArray(expressions) || expressions.length < 5) {
      res.status(400).json({ error: 'Please provide at least 5 English expressions.' });
      return;
    }
    if (!scene || typeof scene !== 'object') {
      res.status(400).json({ error: 'Scene configuration is required.' });
      return;
    }

    const ai = getAiClient();
    const mainName = scene.characterLook?.mainName || 'Jiho';
    const friendName = scene.characterLook?.friendName || 'Minji';

    const expressionListText = expressions
      .map((e, i) => `${i + 1}. "${e.expression.trim()}" (Korean: ${e.koreanMeaning}, Source movie: ${e.movie})`)
      .join('\n');

    const systemInstruction = `You are a friendly short-film writer creating a 30-second animated English learning clip for Korean university students.
Strict rules:
1. Split the 30-second film into exactly 4 beats:
   - Beat 1 (0-7s Hook)
   - Beat 2 (7-15s Problem)
   - Beat 3 (15-23s Turn)
   - Beat 4 (23-30s Close)
2. Include EVERY listed expression verbatim — character-for-character EXACTLY as typed (same spelling, capitalization, and punctuation) — inside the spoken dialogue lines across the 4 beats.
3. The TOTAL spoken English word count across all 4 beats' dialogue.text fields MUST be strictly between 60 and 70 words (aim for ~65 words total, around 15-18 words per beat).
4. Do NOT put speaker names (like "${mainName}:" or "Student:") inside dialogue.text. Put only the clean spoken English words in dialogue.text.
5. Family-friendly only. Never mention real people, celebrities, copyrighted movie characters, or brand logos. Keep characters original (${mainName} and ${friendName}).`;

    const prompt = `Create a 4-beat storyboard for this scene:
Place: ${scene.place}
Characters: ${scene.characters} (Main speaker: "${mainName}", Friend speaker: "${friendName}")
Situation: ${scene.situation}
Visual Style: ${scene.style}

Expressions to use EXACTLY as typed:
${expressionListText}

Return exactly 4 beats in JSON matching the schema. Double-check that total words across all dialogue.text fields is between 60 and 70 words, and every expression above appears verbatim.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            beats: {
              type: Type.ARRAY,
              items: beatSchema,
            },
          },
          required: ['beats'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{"beats":[]}') as { beats: Array<Partial<BeatPayload>> };
    let rawBeats = (parsed.beats || []).slice(0, 4);

    // Verify word count (60-70) and exact expression inclusion; do 1 refinement pass if needed
    const wordTotal = countWords(rawBeats.map((b) => ({ dialogue: b.dialogue || [] })));
    const missing = findMissing(rawBeats.map((b) => ({ dialogue: b.dialogue || [] })), expressions);

    if (rawBeats.length !== 4 || wordTotal < 58 || wordTotal > 72 || missing.length > 0) {
      const repairPrompt = `Revise this 4-beat storyboard JSON so that:
- Total spoken English words across all 4 beats' dialogue.text fields is STRICTLY between 62 and 68 words (currently ${wordTotal} words).
- Missing expressions that MUST appear verbatim in dialogue.text: ${missing.length > 0 ? missing.map((m) => `"${m.expression.trim()}"`).join(', ') : 'none'}.
- Keep the exact same story arc, place (${scene.place}), and characters (${mainName}, ${friendName}).
Current draft:
${JSON.stringify({ beats: rawBeats })}`;

      const repairResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: repairPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              beats: {
                type: Type.ARRAY,
                items: beatSchema,
              },
            },
            required: ['beats'],
          },
        },
      });
      const repaired = JSON.parse(repairResp.text || '{"beats":[]}') as { beats: Array<Partial<BeatPayload>> };
      if (Array.isArray(repaired.beats) && repaired.beats.length === 4) {
        rawBeats = repaired.beats;
      }
    }

    const beats: BeatPayload[] = BEAT_META.map((meta, idx) => {
      const b = rawBeats[idx] || {};
      const dialogue: DialogueLineInput[] = (b.dialogue || []).map((d) => ({
        speaker: d.speaker === 'friend' ? 'friend' : 'main',
        speakerName: d.speaker === 'friend' ? friendName : mainName,
        text: (d.text || '').replace(/^(Student|Friend|Jiho|Minji):\s*/i, '').trim(),
      }));

      // Match used expressions accurately from the dialogue text
      const beatText = dialogue.map((d) => d.text).join(' ');
      const matchedFromText = expressions
        .filter((e) => beatText.includes(e.expression.trim()))
        .map((e) => ({
          expression: e.expression.trim(),
          koreanMeaning: e.koreanMeaning,
          movie: e.movie,
        }));

      return {
        ...meta,
        sceneDescription: b.sceneDescription || 'The scene unfolds smoothly.',
        dialogue,
        usedExpressions: matchedFromText.length > 0 ? matchedFromText : (b.usedExpressions || []),
        visualCues: normalizeVisualCues(b.visualCues, idx),
      };
    });

    res.status(200).json({ beats });
  } catch (err) {
    console.error('Storyboard generation error:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate storyboard';
    res.status(500).json({ error: message });
  }
}

export async function handleRegenerateBeat(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!ensurePost(req, res)) return;

  try {
    const { beatIndex, currentBeats, expressions, scene } = parseJsonBody<{
      beatIndex?: number;
      currentBeats?: BeatPayload[];
      expressions?: ExpressionInput[];
      scene?: SceneInput;
    }>(req);

    if (typeof beatIndex !== 'number' || beatIndex < 0 || beatIndex > 3) {
      res.status(400).json({ error: 'Invalid beatIndex (must be 0-3).' });
      return;
    }
    if (!Array.isArray(currentBeats) || !Array.isArray(expressions) || !scene) {
      res.status(400).json({ error: 'currentBeats, expressions, and scene are required.' });
      return;
    }

    const ai = getAiClient();
    const mainName = scene.characterLook?.mainName || 'Jiho';
    const friendName = scene.characterLook?.friendName || 'Minji';
    const meta = BEAT_META[beatIndex];

    const otherBeats = currentBeats.filter((_, i) => i !== beatIndex);
    const otherWords = countWords(otherBeats);
    const targetWordsForBeat = Math.max(10, Math.min(24, 65 - otherWords));
    const minWordsForBeat = Math.max(8, 60 - otherWords);
    const maxWordsForBeat = Math.max(minWordsForBeat + 4, 70 - otherWords);

    const otherText = otherBeats.flatMap((b) => b.dialogue.map((d) => d.text)).join(' ');
    const requiredInThisBeat = expressions.filter((e) => !otherText.includes(e.expression.trim()));

    const contextSummary = currentBeats
      .map((b, i) => `Beat ${i + 1} (${b.timeLabel} ${b.label})${i === beatIndex ? ' [REGENERATE THIS ONE]' : ''}: ${b.sceneDescription} | Lines: ${b.dialogue.map((d) => `${d.speakerName}: ${d.text}`).join(' / ')}`)
      .join('\n');

    const prompt = `Regenerate ONLY Beat ${beatIndex + 1} (${meta.timeLabel} ${meta.label}) for this 30-second short film.
Place: ${scene.place}
Characters: ${mainName} (main) and ${friendName} (friend)
Situation: ${scene.situation}

Full Story Context:
${contextSummary}

Requirements for this regenerated beat:
1. Keep continuity with the other 3 beats.
2. Include these exact expressions verbatim inside dialogue.text: ${
      requiredInThisBeat.length > 0
        ? requiredInThisBeat.map((e) => `"${e.expression.trim()}" (${e.koreanMeaning}, ${e.movie})`).join(', ')
        : 'any fitting expression from the list if natural'
    }.
3. Keep this beat's spoken English dialogue around ${targetWordsForBeat} words (strictly between ${minWordsForBeat} and ${maxWordsForBeat} words so the 4-beat total stays 60-70 words).
4. Do NOT include speaker labels inside dialogue.text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a friendly short-film writer for Korean university English learners. Family-friendly, original characters only, no celebrities or brand logos.',
        responseMimeType: 'application/json',
        responseSchema: beatSchema,
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Partial<BeatPayload>;
    const dialogue: DialogueLineInput[] = (parsed.dialogue || []).map((d) => ({
      speaker: d.speaker === 'friend' ? 'friend' : 'main',
      speakerName: d.speaker === 'friend' ? friendName : mainName,
      text: (d.text || '').replace(/^(Student|Friend|Jiho|Minji):\s*/i, '').trim(),
    }));

    const beatText = dialogue.map((d) => d.text).join(' ');
    const matchedFromText = expressions
      .filter((e) => beatText.includes(e.expression.trim()))
      .map((e) => ({
        expression: e.expression.trim(),
        koreanMeaning: e.koreanMeaning,
        movie: e.movie,
      }));

    const updatedBeat: BeatPayload = {
      ...meta,
      sceneDescription: parsed.sceneDescription || currentBeats[beatIndex]?.sceneDescription || '',
      dialogue,
      usedExpressions: matchedFromText.length > 0 ? matchedFromText : (parsed.usedExpressions || []),
      visualCues: normalizeVisualCues(parsed.visualCues, beatIndex),
    };

    res.status(200).json({ beat: updatedBeat });
  } catch (err) {
    console.error('Regenerate beat error:', err);
    const message = err instanceof Error ? err.message : 'Failed to regenerate beat';
    res.status(500).json({ error: message });
  }
}

function ensureWavBuffer(rawBuffer: Buffer, mimeType: string): { buffer: Buffer; mimeType: string } {
  if (rawBuffer.length >= 4 && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF') {
    return { buffer: rawBuffer, mimeType: 'audio/wav' };
  }

  // Raw L16 PCM fallback -> wrap in 44-byte WAV header (24kHz, mono, 16-bit LE)
  const sampleRateMatch = mimeType.match(/rate=(\d+)/);
  const sampleRate = sampleRateMatch ? Number(sampleRateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawBuffer.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return {
    buffer: Buffer.concat([header, rawBuffer]),
    mimeType: 'audio/wav',
  };
}

const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();

function mergeConsecutiveSpeakerLines(lines: DialogueLineInput[]): DialogueLineInput[] {
  const merged: DialogueLineInput[] = [];
  for (const line of lines) {
    const cleanText = line.text.trim();
    if (!cleanText) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.speaker === line.speaker) {
      prev.text = `${prev.text} ${cleanText}`;
    } else {
      merged.push({
        speaker: line.speaker,
        speakerName: line.speakerName,
        text: cleanText,
      });
    }
  }
  return merged;
}

function isRetryableModelError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('404') ||
    msg.includes('not found') ||
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('too_many_requests') ||
    msg.includes('resource_exhausted')
  );
}

export async function handleBeatTts(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!ensurePost(req, res)) return;

  try {
    const { dialogue, mainVoice, friendVoice, emotionHint } = parseJsonBody<{
      dialogue?: DialogueLineInput[];
      mainVoice?: string;
      friendVoice?: string;
      emotionHint?: string;
    }>(req);

    if (!Array.isArray(dialogue) || dialogue.length === 0) {
      res.status(400).json({ error: 'Dialogue lines are required for TTS.' });
      return;
    }

    const ai = getTtsAiClient();
    const resolvedMainVoice = mainVoice || 'Puck';
    const resolvedFriendVoice = friendVoice || 'Kore';
    const mergedDialogue = mergeConsecutiveSpeakerLines(dialogue);

    const segments = await Promise.all(
      mergedDialogue.map(async (line) => {
        const cleanText = line.text.trim();
        const voiceName = line.speaker === 'friend' ? resolvedFriendVoice : resolvedMainVoice;
        const styleDirection =
          line.speaker === 'friend'
            ? 'Warm, relaxed, natural university classmate speaking clear everyday English'
            : `Expressive, clear college student speaking natural everyday English${emotionHint ? `, tone: ${emotionHint}` : ''}`;

        const cacheKey = `${voiceName}::${styleDirection}::${cleanText}`;
        const cached = ttsCache.get(cacheKey);
        if (cached) {
          return {
            speaker: line.speaker,
            speakerName: line.speakerName,
            text: cleanText,
            audioBase64: cached.audioBase64,
            mimeType: cached.mimeType,
          };
        }

        const runTtsInteraction = (ttsModel: string) =>
          ai.interactions.create({
            model: ttsModel,
            input: [
              {
                type: 'text',
                text: cleanText,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: styleDirection,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language: 'en-US',
                  voice: voiceName,
                },
              ],
            },
          });

        let interaction;
        try {
          interaction = await runTtsInteraction('gemini-3.8-flash-lite-tts');
        } catch (primaryErr) {
          if (isRetryableModelError(primaryErr)) {
            interaction = await runTtsInteraction('gemini-3.8-flash-tts');
          } else {
            throw primaryErr;
          }
        }

        let audioData = interaction.output_audio?.data;
        let rawMime = interaction.output_audio?.mime_type || 'audio/wav';

        // Also check interaction.steps in case audio is inside model_output step content
        if (!audioData && Array.isArray(interaction.steps)) {
          for (const step of interaction.steps) {
            if (step.type === 'model_output' && Array.isArray(step.content)) {
              const audioContent = step.content.find(
                (c): c is { type: 'audio'; data?: string; mime_type?: string } =>
                  c.type === 'audio' && Boolean((c as { data?: string }).data)
              );
              if (audioContent?.data) {
                audioData = audioContent.data;
                rawMime = audioContent.mime_type || rawMime;
              }
            }
          }
        }

        if (!audioData) {
          throw new Error(`TTS returned no audio for line: "${cleanText}"`);
        }

        const rawBuf = Buffer.from(audioData, 'base64');
        const wav = ensureWavBuffer(rawBuf, rawMime);
        const wavBase64 = wav.buffer.toString('base64');

        if (ttsCache.size >= 200) {
          const oldestKey = ttsCache.keys().next().value;
          if (oldestKey) ttsCache.delete(oldestKey);
        }
        ttsCache.set(cacheKey, { audioBase64: wavBase64, mimeType: wav.mimeType });

        return {
          speaker: line.speaker,
          speakerName: line.speakerName,
          text: cleanText,
          audioBase64: wavBase64,
          mimeType: wav.mimeType,
        };
      })
    );

    res.status(200).json({ segments: segments.filter((s) => s.audioBase64) });
  } catch (err) {
    console.error('TTS generation error:', err);
    const rawMsg = err instanceof Error ? err.message : 'Failed to generate English voice';
    const isRateLimit =
      rawMsg.includes('429') ||
      rawMsg.toLowerCase().includes('rate limit') ||
      rawMsg.toLowerCase().includes('too_many_requests');
    if (isRateLimit) {
      res.status(429).json({
        error:
          'Daily Free Tier voice generation limit reached. Please try again later or select a billing-enabled API key in Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({ error: rawMsg });
  }
}
