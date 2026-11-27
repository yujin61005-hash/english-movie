import {
  AlertCircle,
  ArrowLeft,
  Check,
  Edit3,
  Film,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  countBeatWords,
  countStoryboardWords,
  findMissingExpressions,
  splitTextWithExpressionHighlights,
} from '../lib/scriptUtils';
import type {
  BeatLocation,
  BeatMainAction,
  DialogueLine,
  ExpressionItem,
  SceneConfig,
  StoryboardBeat,
} from '../types';

interface StoryboardScreenProps {
  beats: StoryboardBeat[];
  expressions: ExpressionItem[];
  scene: SceneConfig;
  onUpdateBeats: (next: StoryboardBeat[]) => void;
  onRegenerateBeat: (beatIndex: number) => Promise<void>;
  regeneratingIndex: number | null;
  onBack: () => void;
  onNextToVideo: () => void;
  error: string | null;
}

function HighlightedEnglishText({
  text,
  expressions,
}: {
  text: string;
  expressions: ExpressionItem[];
}) {
  const segments = splitTextWithExpressionHighlights(text, expressions);
  return (
    <span>
      {segments.map((seg, i) =>
        seg.matchedExpression ? (
          <mark
            key={i}
            title={`${seg.matchedExpression.koreanMeaning} (${seg.matchedExpression.movie})`}
            className="px-1.5 py-0.5 rounded-md bg-[#FBE6C9] text-[#6E3C0C] font-semibold border border-[#EBC58E]"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </span>
  );
}

export function StoryboardScreen({
  beats,
  expressions,
  scene,
  onUpdateBeats,
  onRegenerateBeat,
  regeneratingIndex,
  onBack,
  onNextToVideo,
  error,
}: StoryboardScreenProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftBeat, setDraftBeat] = useState<StoryboardBeat | null>(null);

  const totalWords = countStoryboardWords(beats);
  const inWordRange = totalWords >= 60 && totalWords <= 70;
  const missingExpressions = findMissingExpressions(beats, expressions);
  const allExpressionsIncluded = missingExpressions.length === 0;

  const startEditing = (beat: StoryboardBeat) => {
    setEditingIndex(beat.index);
    setDraftBeat(JSON.parse(JSON.stringify(beat)) as StoryboardBeat);
  };

  const cancelEditing = () => {
    setEditingIndex(null);
    setDraftBeat(null);
  };

  const saveDraft = () => {
    if (!draftBeat) return;
    const joinedText = draftBeat.dialogue.map((d) => d.text).join(' ');
    const matchedUsed = expressions
      .filter((e) => joinedText.includes(e.expression.trim()))
      .map((e) => ({
        expression: e.expression.trim(),
        koreanMeaning: e.koreanMeaning,
        movie: e.movie,
      }));

    const updated = {
      ...draftBeat,
      usedExpressions: matchedUsed,
    };
    onUpdateBeats(beats.map((b) => (b.index === updated.index ? updated : b)));
    setEditingIndex(null);
    setDraftBeat(null);
  };

  const updateDraftLine = (lineIdx: number, field: keyof DialogueLine, value: string) => {
    if (!draftBeat) return;
    const nextDialogue = draftBeat.dialogue.map((line, i) => {
      if (i !== lineIdx) return line;
      if (field === 'speaker') {
        const spk: 'main' | 'friend' = value === 'friend' ? 'friend' : 'main';
        return {
          ...line,
          speaker: spk,
          speakerName:
            spk === 'friend'
              ? scene.characterLook.friendName
              : scene.characterLook.mainName,
        };
      }
      return { ...line, [field]: value };
    });
    setDraftBeat({ ...draftBeat, dialogue: nextDialogue });
  };

  const addDraftLine = () => {
    if (!draftBeat) return;
    setDraftBeat({
      ...draftBeat,
      dialogue: [
        ...draftBeat.dialogue,
        {
          speaker: 'main',
          speakerName: scene.characterLook.mainName,
          text: '',
        },
      ],
    });
  };

  const removeDraftLine = (lineIdx: number) => {
    if (!draftBeat || draftBeat.dialogue.length <= 1) return;
    setDraftBeat({
      ...draftBeat,
      dialogue: draftBeat.dialogue.filter((_, i) => i !== lineIdx),
    });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2F5D50]">
            Step 3 of 5 · 4-Beat Storyboard
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2522] text-balance">
            Review or refine your 30-second script
          </h1>
          <p className="text-base text-[#525E59] max-w-2xl">
            Every typed expression is highlighted inline. Edit any beat directly or regenerate a single beat.
          </p>
        </div>
      </div>

      {/* Word Count & Expression Check Summary Bar */}
      <div className="rounded-2xl bg-white border border-[#E2E4DD] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base font-medium">
            <span className="font-mono-tabular font-bold text-[#1D2522]">
              Total: {totalWords} words
            </span>
            <span className="text-sm text-[#525E59] font-mono-tabular">
              Target: 60–70 words
            </span>
            <span
              className={`text-sm font-semibold inline-flex items-center gap-1.5 ${
                inWordRange ? 'text-[#2F5D50]' : 'text-[#B86A24]'
              }`}
            >
              {inWordRange ? (
                <>
                  <Check className="w-4 h-4" />
                  Word count on target
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4" />
                  {totalWords < 60
                    ? `Add ~${60 - totalWords} more words`
                    : `Trim ~${totalWords - 70} words`}
                </>
              )}
            </span>
          </div>

          <span
            className={`text-sm font-semibold inline-flex items-center gap-1.5 ${
              allExpressionsIncluded ? 'text-[#2F5D50]' : 'text-[#B86A24]'
            }`}
          >
            {allExpressionsIncluded ? (
              <>
                <Check className="w-4 h-4" />
                All {expressions.length} expressions exact
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4" />
                {missingExpressions.length} expression(s) missing
              </>
            )}
          </span>
        </div>

        {/* Clean unboxed expression checklist */}
        <div className="pt-2 border-t border-[#ECEEE9] flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {expressions.map((exp) => {
            const isMissing = missingExpressions.some((m) => m.id === exp.id);
            return (
              <span
                key={exp.id}
                className={`inline-flex items-center gap-1.5 ${
                  isMissing ? 'text-[#B86A24] font-semibold' : 'text-[#3A4641]'
                }`}
              >
                {isMissing ? (
                  <AlertCircle className="w-3.5 h-3.5 text-[#B86A24]" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-[#2F5D50]" />
                )}
                <span>"{exp.expression}"</span>
                <span className="text-[#78857F]">({exp.movie})</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* 4 Beat Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {beats.map((beat) => {
          const isEditing = editingIndex === beat.index && draftBeat !== null;
          const isRegenerating = regeneratingIndex === beat.index;
          const beatWords = countBeatWords(beat);

          return (
            <article
              key={beat.id}
              className="rounded-2xl bg-white border border-[#E2E4DD] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(29,37,34,0.03)]"
            >
              <div className="space-y-4">
                {/* Beat Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECEEE9]">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-[#525E59] font-mono-tabular">
                      <span>{beat.timeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{beat.timeLabelKo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{beatWords} words</span>
                    </div>
                    <h2 className="text-xl font-bold text-[#1D2522] mt-0.5">
                      0{beat.index + 1}. {beat.label} ({beat.labelKo})
                    </h2>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditing(beat)}
                        disabled={isRegenerating}
                        className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#1D2522] bg-[#F2F4EF] hover:bg-[#E5E9E0] rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRegenerateBeat(beat.index)}
                        disabled={regeneratingIndex !== null}
                        className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#2F5D50] bg-[#E8EFEA] hover:bg-[#DCE7E0] disabled:opacity-50 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isRegenerating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        Regenerate
                      </button>
                    </div>
                  )}
                </div>

                {isEditing && draftBeat ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-[#44504B] mb-1">
                        Scene Description (장면 묘사)
                      </label>
                      <textarea
                        rows={3}
                        value={draftBeat.sceneDescription}
                        onChange={(e) =>
                          setDraftBeat({ ...draftBeat, sceneDescription: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-[#44504B] mb-1">
                          Setting Visual
                        </label>
                        <select
                          value={draftBeat.visualCues.location}
                          onChange={(e) =>
                            setDraftBeat({
                              ...draftBeat,
                              visualCues: {
                                ...draftBeat.visualCues,
                                location: e.target.value as BeatLocation,
                              },
                            })
                          }
                          className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl"
                        >
                          <option value="bedroom">Dorm Bedroom</option>
                          <option value="desk_pack">Desk & Backpack</option>
                          <option value="hallway">Campus Hallway</option>
                          <option value="classroom">Lecture Hall</option>
                          <option value="courtyard">Campus Courtyard</option>
                          <option value="cafe">Campus Cafe</option>
                          <option value="library">Library</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#44504B] mb-1">
                          Main Action
                        </label>
                        <select
                          value={draftBeat.visualCues.mainAction}
                          onChange={(e) =>
                            setDraftBeat({
                              ...draftBeat,
                              visualCues: {
                                ...draftBeat.visualCues,
                                mainAction: e.target.value as BeatMainAction,
                              },
                            })
                          }
                          className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl"
                        >
                          <option value="wake_up_panic">Wake Up Panic</option>
                          <option value="search_backpack">Search Backpack</option>
                          <option value="running_rush">Running / Rushing</option>
                          <option value="freeze_shock">Freeze & Turn to Camera</option>
                          <option value="talking_animated">Talking Animatedly</option>
                          <option value="relieved_laugh">Relieved Laugh</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-[#44504B]">
                          English Lines & Subtitles
                        </label>
                        <button
                          type="button"
                          onClick={addDraftLine}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-[#2F5D50] bg-[#E8EFEA] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Line
                        </button>
                      </div>

                      {draftBeat.dialogue.map((line, lineIdx) => (
                        <div key={lineIdx} className="flex flex-col sm:flex-row gap-2">
                          <select
                            value={line.speaker}
                            onChange={(e) => updateDraftLine(lineIdx, 'speaker', e.target.value)}
                            className="min-h-[44px] px-3 py-2 text-sm font-medium bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl sm:w-32 shrink-0"
                          >
                            <option value="main">{scene.characterLook.mainName}</option>
                            <option value="friend">{scene.characterLook.friendName}</option>
                          </select>
                          <input
                            type="text"
                            value={line.text}
                            onChange={(e) => updateDraftLine(lineIdx, 'text', e.target.value)}
                            className="flex-1 min-h-[44px] px-3.5 py-2 text-base bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl"
                          />
                          {draftBeat.dialogue.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeDraftLine(lineIdx)}
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#B44332] hover:bg-[#FBF0EE] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#525E59] bg-[#ECEEE9] rounded-xl cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveDraft}
                        className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#2F5D50] hover:bg-[#254B40] rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        Save Beat
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Scene Description */}
                    <div>
                      <p className="text-xs font-semibold text-[#6A7570] mb-1">
                        Scene Description (장면 묘사)
                      </p>
                      <p className="text-base text-[#2E3834] leading-relaxed">
                        {beat.sceneDescription}
                      </p>
                    </div>

                    {/* English Lines & Subtitles with Highlighted Expressions */}
                    <div className="rounded-xl bg-[#F7F8F5] border border-[#E6E8E2] p-4 space-y-2.5">
                      <p className="text-xs font-semibold text-[#6A7570]">
                        English Lines & Subtitles (영어 대사 · 자막)
                      </p>
                      <div className="space-y-2 text-base leading-relaxed text-[#1D2522]">
                        {beat.dialogue.map((line, i) => (
                          <p key={i}>
                            <span className="font-semibold text-[#2F5D50] mr-1.5">
                              {line.speakerName}:
                            </span>
                            <HighlightedEnglishText
                              text={line.text}
                              expressions={expressions}
                            />
                          </p>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Used Expressions & Movies Footer */}
              {!isEditing && (
                <div className="pt-3 border-t border-[#ECEEE9] text-sm text-[#525E59] space-y-1">
                  {beat.usedExpressions.length > 0 ? (
                    beat.usedExpressions.map((u, idx) => (
                      <div key={idx} className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold text-[#6E3C0C]">
                          {u.expression}
                        </span>
                        <span aria-hidden="true">—</span>
                        <span>{u.koreanMeaning}</span>
                        <span className="text-[#78857F]">({u.movie})</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-[#78857F]">
                      Bridge beat · No expression assigned here
                    </span>
                  )}
                </div>
              )}
            </article>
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
          Back to Scene
        </button>

        <button
          type="button"
          onClick={onNextToVideo}
          className="min-h-[54px] px-8 py-3.5 rounded-2xl bg-[#2F5D50] hover:bg-[#254B40] text-white font-semibold text-base inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer"
        >
          <Film className="w-5 h-5" />
          Next: Create Video & Voice
        </button>
      </div>
    </section>
  );
}
