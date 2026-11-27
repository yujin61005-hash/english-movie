import { ArrowLeft, Check, Clapperboard, Loader2, Palette, Volume2 } from 'lucide-react';
import { useState } from 'react';
import type {
  AnimationStyle,
  FriendVoiceName,
  MainVoiceName,
  SceneConfig,
} from '../types';
import { CHARACTER_LOOK_PRESETS } from '../types';

interface SceneScreenProps {
  scene: SceneConfig;
  onChange: (next: SceneConfig) => void;
  onBack: () => void;
  onGenerateStoryboard: () => void;
  isGenerating: boolean;
  error: string | null;
}

const STYLE_OPTIONS: Array<{
  id: AnimationStyle;
  label: string;
  subtitle: string;
  imagePath: string;
  fallbackBg: string;
}> = [
  {
    id: '2d',
    label: '2D Animation',
    subtitle: 'Crisp warm outlines & cel shading',
    imagePath: '/src/assets/images/style_2d_animation_1795767429554.jpg',
    fallbackBg: 'from-[#DCE7DF] to-[#EEF2EA]',
  },
  {
    id: 'clay',
    label: 'Clay',
    subtitle: 'Stop-motion sculpted miniature look',
    imagePath: '/src/assets/images/style_claymation_1795767429975.jpg',
    fallbackBg: 'from-[#EFE1CE] to-[#F7F1E6]',
  },
  {
    id: 'watercolor',
    label: 'Watercolor',
    subtitle: 'Soft paper texture & gentle washes',
    imagePath: '/src/assets/images/style_watercolor_1795767430890.jpg',
    fallbackBg: 'from-[#E2ECF0] to-[#F6F2E9]',
  },
  {
    id: 'live-action',
    label: 'Live-Action Style',
    subtitle: 'Natural depth of field & warm film tone',
    imagePath: '/src/assets/images/style_live_action_1795767430679.jpg',
    fallbackBg: 'from-[#DFDFD6] to-[#ECEAE2]',
  },
];

const SCENARIO_PRESETS = [
  {
    label: 'Exam Morning Panic',
    place: 'University dorm room and campus lecture hall',
    characters: 'Jiho (an anxious Korean college student) and Minji (his calm classmate)',
    situation:
      'Jiho wakes up late thinking he missed his big midterm exam, frantically searches his bag and sprints to the lecture hall, only to discover the exam is actually tomorrow.',
  },
  {
    label: 'Presentation Mix-Up',
    place: 'Campus cafe and seminar room',
    characters: 'Jiho (a sleepy student) and Minji (his organized teammate)',
    situation:
      'Jiho spills coffee and panics looking for his presentation notes before class, rushes into the seminar room, and learns the professor moved the presentation to next week.',
  },
  {
    label: 'Library Deadline Rush',
    place: 'Dorm desk and university library',
    characters: 'Jiho (a hurried freshman) and Minji (his cheerful study partner)',
    situation:
      'Jiho thinks the group project is due in five minutes and scrambles across campus with messy papers, only to find out Minji already submitted it yesterday.',
  },
];

export function SceneScreen({
  scene,
  onChange,
  onBack,
  onGenerateStoryboard,
  isGenerating,
  error,
}: SceneScreenProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const updateField = <K extends keyof SceneConfig>(key: K, value: SceneConfig[K]) => {
    onChange({ ...scene, [key]: value });
  };

  const applyPreset = (preset: (typeof SCENARIO_PRESETS)[number]) => {
    onChange({
      ...scene,
      place: preset.place,
      characters: preset.characters,
      situation: preset.situation,
    });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2F5D50]">
            Step 2 of 5 · Scene & Visual Style
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2522] text-balance">
            Set the stage and visual style
          </h1>
          <p className="text-base text-[#525E59] max-w-2xl">
            Keep characters, outfits, and colors consistent across all 4 beats of your 30-second film.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#2F5D50] bg-[#E8EFEA] hover:bg-[#DCE7E0] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main layout: 2 columns on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Story Setup + Character Look */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white border border-[#E2E4DD] p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#1D2522]">
              01. Place, Characters & Situation
            </h2>

            <div>
              <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                Place (장소)
              </label>
              <input
                type="text"
                value={scene.place}
                onChange={(e) => updateField('place', e.target.value)}
                placeholder="e.g. Dorm room and campus lecture hall"
                className="w-full min-h-[48px] px-4 py-2.5 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2F5D50]/30 focus:border-[#2F5D50]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                Characters (등장인물 — original fictional students only)
              </label>
              <input
                type="text"
                value={scene.characters}
                onChange={(e) => updateField('characters', e.target.value)}
                placeholder="e.g. Jiho (college student) and Minji (classmate)"
                className="w-full min-h-[48px] px-4 py-2.5 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2F5D50]/30 focus:border-[#2F5D50]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                Situation (상황)
              </label>
              <textarea
                rows={3}
                value={scene.situation}
                onChange={(e) => updateField('situation', e.target.value)}
                placeholder="Describe what happens in 1-2 sentences..."
                className="w-full px-4 py-3 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2F5D50]/30 focus:border-[#2F5D50] resize-y"
              />
            </div>
          </div>

          {/* Character & Outfit Consistency Lock */}
          <div className="rounded-2xl bg-white border border-[#E2E4DD] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#1D2522] inline-flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#2F5D50]" />
                02. Consistent Outfits & Voices
              </h2>
              <span className="text-xs font-medium text-[#525E59]">
                Locked across all 4 beats
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                  Main Character Name
                </label>
                <input
                  type="text"
                  value={scene.characterLook.mainName}
                  onChange={(e) =>
                    updateField('characterLook', {
                      ...scene.characterLook,
                      mainName: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                  Friend Name
                </label>
                <input
                  type="text"
                  value={scene.characterLook.friendName}
                  onChange={(e) =>
                    updateField('characterLook', {
                      ...scene.characterLook,
                      friendName: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#44504B] mb-2">
                Outfit & Color Palette
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {CHARACTER_LOOK_PRESETS.map((preset) => {
                  const active = scene.characterLook.paletteName === preset.paletteName;
                  return (
                    <button
                      key={preset.paletteName}
                      type="button"
                      onClick={() =>
                        updateField('characterLook', {
                          ...preset,
                          mainName: scene.characterLook.mainName || preset.mainName,
                          friendName: scene.characterLook.friendName || preset.friendName,
                        })
                      }
                      className={`min-h-[56px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EEF4F0] border-[#2F5D50] ring-1 ring-[#2F5D50]'
                          : 'bg-[#F8F9F6] border-[#DCE0D8] hover:border-[#B8C2BA]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: preset.mainTopColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: preset.mainBagColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: preset.friendTopColor }}
                        />
                      </div>
                      <p className="text-sm font-semibold text-[#1D2522] truncate">
                        {preset.paletteName}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-sm font-medium text-[#44504B] mb-1.5 inline-flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#2F5D50]" />
                  {scene.characterLook.mainName || 'Main'} English Voice
                </label>
                <select
                  value={scene.mainVoice}
                  onChange={(e) => updateField('mainVoice', e.target.value as MainVoiceName)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl cursor-pointer"
                >
                  <option value="Puck">Puck (Bright & Expressive)</option>
                  <option value="Charon">Charon (Calm & Clear)</option>
                  <option value="Fenrir">Fenrir (Energetic & Warm)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#44504B] mb-1.5 inline-flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#2F5D50]" />
                  {scene.characterLook.friendName || 'Friend'} English Voice
                </label>
                <select
                  value={scene.friendVoice}
                  onChange={(e) => updateField('friendVoice', e.target.value as FriendVoiceName)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl cursor-pointer"
                >
                  <option value="Kore">Kore (Natural & Friendly)</option>
                  <option value="Zephyr">Zephyr (Gentle & Cheerful)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Style Menu */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E4DD] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1D2522]">
            03. Visual Style Menu
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3.5">
            {STYLE_OPTIONS.map((styleOption) => {
              const selected = scene.style === styleOption.id;
              const imgFailed = failedImages[styleOption.id];
              return (
                <button
                  key={styleOption.id}
                  type="button"
                  onClick={() => updateField('style', styleOption.id)}
                  className={`group rounded-2xl border overflow-hidden text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[#2F5D50] ring-2 ring-[#2F5D50]/25 bg-[#F2F6F3]'
                      : 'border-[#DCE0D8] bg-[#FAFAF8] hover:border-[#A9B7AE]'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEEE9]">
                    {!imgFailed ? (
                      <img
                        src={styleOption.imagePath}
                        alt={styleOption.label}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [styleOption.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${styleOption.fallbackBg} flex items-center justify-center p-4`}
                      >
                        <Clapperboard className="w-8 h-8 text-[#2F5D50]/60" />
                      </div>
                    )}
                    {selected && (
                      <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#2F5D50] text-white flex items-center justify-center shadow">
                        <Check className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="p-3.5">
                    <p className="text-base font-bold text-[#1D2522]">
                      {styleOption.label}
                    </p>
                    <p className="text-sm text-[#525E59] mt-0.5">
                      {styleOption.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FBF0EE] border border-[#E5B8B0] p-4 text-base text-[#8C2F23]"
        >
          {error}
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#EAECE6] hover:bg-[#DFE2DA] text-[#1D2522] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Expressions
        </button>

        <button
          type="button"
          onClick={onGenerateStoryboard}
          disabled={
            isGenerating ||
            !scene.place.trim() ||
            !scene.characters.trim() ||
            !scene.situation.trim()
          }
          className="min-h-[54px] px-8 py-3.5 rounded-2xl bg-[#2F5D50] hover:bg-[#254B40] disabled:bg-[#9EB0A9] text-white font-semibold text-base inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Writing 4-Beat Storyboard...
            </>
          ) : (
            <>
              <Clapperboard className="w-5 h-5" />
              Generate 4-Beat Storyboard
            </>
          )}
        </button>
      </div>
    </section>
  );
}
