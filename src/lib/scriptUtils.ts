import type { DialogueLine, ExpressionItem, StoryboardBeat } from '../types';

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function countBeatWords(beat: StoryboardBeat): number {
  return beat.dialogue.reduce((sum, line) => sum + countWords(line.text), 0);
}

export function countStoryboardWords(beats: StoryboardBeat[]): number {
  return beats.reduce((sum, beat) => sum + countBeatWords(beat), 0);
}

export function joinBeatSubtitles(dialogue: DialogueLine[]): string {
  return dialogue
    .map((line) => line.text.trim())
    .filter(Boolean)
    .join(' ');
}

export function findMissingExpressions(
  beats: StoryboardBeat[],
  expressions: ExpressionItem[]
): ExpressionItem[] {
  const combinedScript = beats
    .flatMap((b) => b.dialogue.map((d) => d.text))
    .join(' ');

  return expressions.filter((item) => {
    const target = item.expression.trim();
    if (!target) return false;
    return !combinedScript.includes(target);
  });
}

export interface TextHighlightSegment {
  text: string;
  matchedExpression?: ExpressionItem;
}

export function splitTextWithExpressionHighlights(
  text: string,
  expressions: ExpressionItem[]
): TextHighlightSegment[] {
  const validExpressions = expressions
    .filter((e) => e.expression.trim().length > 0)
    .sort((a, b) => b.expression.trim().length - a.expression.trim().length);

  if (validExpressions.length === 0 || !text) {
    return [{ text }];
  }

  const escaped = validExpressions.map((e) =>
    e.expression.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  const regex = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(regex);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => {
      const matched = validExpressions.find((e) => e.expression.trim() === part);
      return matched ? { text: part, matchedExpression: matched } : { text: part };
    });
}

/**
 * Formats a spoken line into at most 2 balanced subtitle lines for burned-in display.
 */
export function wrapSubtitleTwoLines(text: string, maxCharsPerLine = 38): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const full = words.join(' ');
  if (full.length <= maxCharsPerLine) {
    return [full];
  }

  // Split into two balanced lines around the midpoint
  let bestSplit = Math.ceil(words.length / 2);
  let bestDiff = Infinity;

  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const diff = Math.abs(l1.length - l2.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = i;
    }
  }

  const line1 = words.slice(0, bestSplit).join(' ');
  const line2 = words.slice(bestSplit).join(' ');
  return [line1, line2];
}
