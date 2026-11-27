import { AlertTriangle, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { ExpressionItem } from '../types';
import { DEFAULT_EXPRESSIONS } from '../types';

interface InputScreenProps {
  expressions: ExpressionItem[];
  onChange: (next: ExpressionItem[]) => void;
  onNext: () => void;
}

export function InputScreen({ expressions, onChange, onNext }: InputScreenProps) {
  const validExpressions = expressions.filter(
    (e) => e.expression.trim().length > 0 && e.movie.trim().length > 0
  );
  const uniqueMovies = Array.from(
    new Set(
      expressions
        .map((e) => e.movie.trim().toLowerCase())
        .filter((m) => m.length > 0)
    )
  );

  const tooFewExpressions = validExpressions.length < 5;
  const onlyOneMovie = uniqueMovies.length <= 1;
  const hasWarning = tooFewExpressions || onlyOneMovie;

  const updateItem = (id: string, field: keyof ExpressionItem, value: string) => {
    onChange(
      expressions.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const addItem = () => {
    onChange([
      ...expressions,
      {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        expression: '',
        koreanMeaning: '',
        movie: '',
      },
    ]);
  };

  const removeItem = (id: string) => {
    if (expressions.length <= 1) return;
    onChange(expressions.filter((item) => item.id !== id));
  };

  const loadSample = () => {
    onChange(DEFAULT_EXPRESSIONS.map((e) => ({ ...e })));
  };

  const clearAll = () => {
    onChange([
      { id: 'exp-blank-1', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-2', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-3', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-4', expression: '', koreanMeaning: '', movie: '' },
      { id: 'exp-blank-5', expression: '', koreanMeaning: '', movie: '' },
    ]);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2F5D50]">
            Step 1 of 5 · Movie Vocabulary
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2522] text-balance">
            Collect your movie expressions
          </h1>
          <p className="text-base text-[#525E59] max-w-2xl">
            Enter at least 5 English expressions from 2 or more movies. We will weave every phrase exactly as typed into your 30-second clip.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadSample}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#2F5D50] bg-[#E8EFEA] hover:bg-[#DCE7E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load Sample
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#525E59] bg-[#ECEEE9] hover:bg-[#E1E4DD] rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Clear
          </button>
        </div>
      </div>

      {/* Warning banner when < 5 expressions or <= 1 movie */}
      {hasWarning && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FDF4E7] border border-[#EBCBA0] p-4 sm:p-5 flex items-start gap-3.5"
        >
          <AlertTriangle className="w-6 h-6 text-[#B86A24] shrink-0 mt-0.5" />
          <div className="space-y-1 text-base text-[#784212]">
            <p className="font-semibold">
              Almost ready — please check these requirements:
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-sm sm:text-base">
              {tooFewExpressions && (
                <li>
                  Add at least <strong>5 complete expressions</strong> (expression and movie filled in). Currently{' '}
                  <span className="font-mono-tabular font-semibold">{validExpressions.length}/5</span>.
                </li>
              )}
              {onlyOneMovie && (
                <li>
                  Include expressions from <strong>at least 2 different movies</strong> (currently{' '}
                  <span className="font-mono-tabular font-semibold">{uniqueMovies.length}</span>{' '}
                  {uniqueMovies.length === 1 ? 'movie' : 'movies'}).
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Quiet status summary */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#525E59] font-mono-tabular">
        <span>{validExpressions.length} valid expressions</span>
        <span aria-hidden="true">·</span>
        <span>{uniqueMovies.length} source {uniqueMovies.length === 1 ? 'movie' : 'movies'}</span>
        <span aria-hidden="true">·</span>
        <span>Target: 5+ expressions, 2+ movies</span>
      </div>

      {/* Expressions list */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {expressions.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-2xl bg-white border border-[#E2E4DD] p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(29,37,34,0.03)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#2F5D50] font-mono-tabular">
                Expression {String(idx + 1).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                disabled={expressions.length <= 1}
                aria-label={`Remove expression ${idx + 1}`}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#6A7570] hover:text-[#B44332] hover:bg-[#FBF0EE] disabled:opacity-35 transition-colors cursor-pointer"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                  English Expression
                </label>
                <input
                  type="text"
                  value={item.expression}
                  onChange={(e) => updateItem(item.id, 'expression', e.target.value)}
                  placeholder="e.g. Get it together"
                  className="w-full min-h-[48px] px-4 py-2.5 text-base font-medium text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2F5D50]/30 focus:border-[#2F5D50]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                    Korean Meaning
                  </label>
                  <input
                    type="text"
                    value={item.koreanMeaning}
                    onChange={(e) => updateItem(item.id, 'koreanMeaning', e.target.value)}
                    placeholder="e.g. 정신을 차리다"
                    className="w-full min-h-[48px] px-4 py-2.5 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2F5D50]/30 focus:border-[#2F5D50]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#44504B] mb-1.5">
                    Source Movie
                  </label>
                  <input
                    type="text"
                    value={item.movie}
                    onChange={(e) => updateItem(item.id, 'movie', e.target.value)}
                    placeholder="e.g. Inside Out 2"
                    className="w-full min-h-[48px] px-4 py-2.5 text-base text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2F5D50]/30 focus:border-[#2F5D50]"
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={addItem}
          className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#EAECE6] hover:bg-[#DFE2DA] text-[#1D2522] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Add Expression
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={hasWarning}
          className="min-h-[54px] px-8 py-3.5 rounded-2xl bg-[#2F5D50] hover:bg-[#254B40] disabled:bg-[#9EB0A9] disabled:cursor-not-allowed text-white font-semibold text-base inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
        >
          <Sparkles className="w-5 h-5" />
          Next: Scene & Style
        </button>
      </div>
    </section>
  );
}
