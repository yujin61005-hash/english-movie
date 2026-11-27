export interface ExpressionItem {
  id: string;
  expression: string;
  koreanMeaning: string;
  movie: string;
}

export type AnimationStyle = '2d' | 'clay' | 'watercolor' | 'live-action';

export interface CharacterLook {
  paletteName: string;
  mainName: string;
  mainHairColor: string;
  mainTopColor: string;
  mainBottomColor: string;
  mainBagColor: string;
  friendName: string;
  friendHairColor: string;
  friendTopColor: string;
  friendBottomColor: string;
}

export type MainVoiceName = 'Puck' | 'Charon' | 'Fenrir';
export type FriendVoiceName = 'Kore' | 'Zephyr';

export interface SceneConfig {
  place: string;
  characters: string;
  situation: string;
  style: AnimationStyle;
  characterLook: CharacterLook;
  mainVoice: MainVoiceName;
  friendVoice: FriendVoiceName;
}

export interface DialogueLine {
  speaker: 'main' | 'friend';
  speakerName: string;
  text: string;
}

export type BeatLocation =
  | 'bedroom'
  | 'desk_pack'
  | 'hallway'
  | 'classroom'
  | 'courtyard'
  | 'cafe'
  | 'library';

export type BeatMainAction =
  | 'wake_up_panic'
  | 'search_backpack'
  | 'running_rush'
  | 'freeze_shock'
  | 'talking_animated'
  | 'relieved_laugh'
  | 'studying_desk'
  | 'walking_campus';

export type BeatMainEmotion =
  | 'panicked'
  | 'frantic'
  | 'confused'
  | 'shocked'
  | 'embarrassed'
  | 'relieved'
  | 'happy';

export type BeatFriendAction =
  | 'walking_relaxed'
  | 'laughing'
  | 'waving'
  | 'pointing_watch'
  | 'listening';

export type BeatCameraMotion =
  | 'zoom_in'
  | 'pan_right'
  | 'pan_left'
  | 'shake_light'
  | 'pull_back';

export interface VisualCues {
  location: BeatLocation;
  mainAction: BeatMainAction;
  mainEmotion: BeatMainEmotion;
  friendPresent: boolean;
  friendAction: BeatFriendAction;
  props: string[];
  cameraMotion: BeatCameraMotion;
}

export interface UsedExpressionRef {
  expression: string;
  koreanMeaning: string;
  movie: string;
}

export interface StoryboardBeat {
  id: 'hook' | 'problem' | 'turn' | 'close';
  index: number;
  label: string;
  labelKo: string;
  startSec: number;
  endSec: number;
  timeLabel: string;
  timeLabelKo: string;
  sceneDescription: string;
  dialogue: DialogueLine[];
  usedExpressions: UsedExpressionRef[];
  visualCues: VisualCues;
}

export interface TtsSegment {
  speaker: 'main' | 'friend';
  speakerName: string;
  text: string;
  audioBase64: string;
  mimeType: string;
  durationSec?: number;
}

export interface BeatClipState {
  beatId: 'hook' | 'problem' | 'turn' | 'close';
  status: 'idle' | 'generating' | 'ready' | 'error';
  segments: TtsSegment[];
  totalAudioDurationSec: number;
  error?: string;
}

export type AppStep = 'input' | 'scene' | 'storyboard' | 'video' | 'final';

export const DEFAULT_EXPRESSIONS: ExpressionItem[] = [
  {
    id: 'exp-1',
    expression: 'Get it together',
    koreanMeaning: '정신을 차리다',
    movie: 'Inside Out 2',
  },
  {
    id: 'exp-2',
    expression: 'root around',
    koreanMeaning: '이리저리 뒤지다',
    movie: 'Notting Hill',
  },
  {
    id: 'exp-3',
    expression: 'millions down the drain',
    koreanMeaning: '수포로 돌아가다',
    movie: 'Notting Hill',
  },
  {
    id: 'exp-4',
    expression: 'What came over me?',
    koreanMeaning: '내가 왜 그랬지?',
    movie: 'Notting Hill',
  },
  {
    id: 'exp-5',
    expression: 'make a big deal out of it',
    koreanMeaning: '호들갑을 떨다',
    movie: 'Inside Out 2',
  },
];

export const CHARACTER_LOOK_PRESETS: CharacterLook[] = [
  {
    paletteName: 'Sage & Warm Cream',
    mainName: 'Jiho',
    mainHairColor: '#2B2623',
    mainTopColor: '#5B8273',
    mainBottomColor: '#2F3E4E',
    mainBagColor: '#E8E0CB',
    friendName: 'Minji',
    friendHairColor: '#4A3428',
    friendTopColor: '#D69F59',
    friendBottomColor: '#4B5563',
  },
  {
    paletteName: 'Slate Blue & Oat',
    mainName: 'Jiho',
    mainHairColor: '#24201E',
    mainTopColor: '#4E6E8E',
    mainBottomColor: '#3A3A38',
    mainBagColor: '#DFD7C8',
    friendName: 'Minji',
    friendHairColor: '#3B2820',
    friendTopColor: '#C47E6E',
    friendBottomColor: '#334155',
  },
  {
    paletteName: 'Olive & Terracotta',
    mainName: 'Jiho',
    mainHairColor: '#2E2520',
    mainTopColor: '#6D7F5D',
    mainBottomColor: '#3E4348',
    mainBagColor: '#EFE8D8',
    friendName: 'Minji',
    friendHairColor: '#423026',
    friendTopColor: '#C98A63',
    friendBottomColor: '#394652',
  },
];

export const DEFAULT_SCENE_CONFIG: SceneConfig = {
  place: 'University dorm room and campus lecture hall',
  characters: 'Jiho (an anxious Korean college student) and Minji (his calm classmate)',
  situation:
    'Jiho wakes up late thinking he missed his big midterm exam, frantically searches his bag and sprints to the lecture hall, only to discover the exam is actually tomorrow.',
  style: '2d',
  characterLook: CHARACTER_LOOK_PRESETS[0],
  mainVoice: 'Puck',
  friendVoice: 'Kore',
};

export const BEAT_TEMPLATES = [
  {
    id: 'hook' as const,
    index: 0,
    label: 'Hook',
    labelKo: '도입',
    startSec: 0,
    endSec: 7,
    timeLabel: '0–7s',
    timeLabelKo: '0–7초',
  },
  {
    id: 'problem' as const,
    index: 1,
    label: 'Problem',
    labelKo: '위기',
    startSec: 7,
    endSec: 15,
    timeLabel: '7–15s',
    timeLabelKo: '7–15초',
  },
  {
    id: 'turn' as const,
    index: 2,
    label: 'Turn',
    labelKo: '반전',
    startSec: 15,
    endSec: 23,
    timeLabel: '15–23s',
    timeLabelKo: '15–23초',
  },
  {
    id: 'close' as const,
    index: 3,
    label: 'Close',
    labelKo: '결말',
    startSec: 23,
    endSec: 30,
    timeLabel: '23–30s',
    timeLabelKo: '23–30초',
  },
];
