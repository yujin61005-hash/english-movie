import { ArrowLeft, Download, FileText, Loader2, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { DecodedTimeline } from '../lib/audioTimeline';
import { buildSrtContent, exportFullVideoBlob } from '../lib/videoExporter';
import type { ExpressionItem, SceneConfig, StoryboardBeat } from '../types';
import { ClipPlayer } from './ClipPlayer';

interface FinalScreenProps {
  beats: StoryboardBeat[];
  expressions: ExpressionItem[];
  scene: SceneConfig;
  timeline: DecodedTimeline | null;
  writerName: string;
  onChangeWriterName: (name: string) => void;
  onBack: () => void;
  onStartOver: () => void;
}

export function FinalScreen({
  beats,
  expressions,
  scene,
  timeline,
  writerName,
  onChangeWriterName,
  onBack,
  onStartOver,
}: FinalScreenProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);

  const handleDownloadVideo = async () => {
    if (!timeline) return;
    setIsExporting(true);
    setExportError(null);
    setExportProgress(0);
    setExportStatus('Preparing 30-second render...');

    try {
      const { blob, extension } = await exportFullVideoBlob(
        beats,
        scene,
        timeline,
        writerName,
        (p) => {
          setExportProgress(p.progressPct);
          setExportStatus(p.statusText);
        }
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `running-late-30s.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to export video file.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSrt = () => {
    if (!timeline) return;
    const srt = buildSrtContent(timeline);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'running-late-subtitles.srt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2F5D50]">
            Step 5 of 5 · Ready to Watch & Share
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D2522] text-balance">
            Your 30-second movie clip is ready
          </h1>
          <p className="text-base text-[#525E59]">
            Play your finished story, download the video with burned-in subtitles, or review your movie expressions.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartOver}
          className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#525E59] bg-[#ECEEE9] hover:bg-[#E1E4DD] rounded-xl inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          New Project
        </button>
      </div>

      {/* Finished Video Player */}
      <ClipPlayer
        beats={beats}
        scene={scene}
        timeline={timeline}
        writerName={writerName}
      />

      {/* Download & Credit Card */}
      <div className="rounded-2xl bg-white border border-[#E2E4DD] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-lg font-bold text-[#1D2522]">
              Made with Google AI Studio · Script by {writerName || 'Choi Yun Hwa'}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#525E59]">
              <label htmlFor="writer-name" className="font-medium">
                Script credit name:
              </label>
              <input
                id="writer-name"
                type="text"
                value={writerName}
                onChange={(e) => onChangeWriterName(e.target.value)}
                className="min-h-[38px] px-3 py-1 text-sm text-[#1D2522] bg-[#F8F9F6] border border-[#DCE0D8] rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleDownloadSrt}
              disabled={!timeline || isExporting}
              className="min-h-[52px] px-5 py-3 rounded-2xl bg-[#ECEEE9] hover:bg-[#E1E4DD] disabled:opacity-50 text-[#1D2522] font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileText className="w-5 h-5 text-[#2F5D50]" />
              Subtitles (.srt)
            </button>

            <button
              type="button"
              onClick={handleDownloadVideo}
              disabled={!timeline || isExporting}
              className="min-h-[52px] px-7 py-3 rounded-2xl bg-[#2F5D50] hover:bg-[#254B40] disabled:bg-[#9EB0A9] text-white font-semibold text-base inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Exporting {exportProgress}%
                </>
              ) : (
                <>
                  <Download className="w-5 h-5" />
                  Download Video
                </>
              )}
            </button>
          </div>
        </div>

        {isExporting && (
          <div className="space-y-1.5">
            <div className="w-full h-2.5 rounded-full bg-[#ECEEE9] overflow-hidden">
              <div
                className="h-full bg-[#2F5D50] transition-all duration-200"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
            <p className="text-sm text-[#525E59] font-mono-tabular">{exportStatus}</p>
          </div>
        )}

        {exportError && (
          <p className="text-sm text-[#B44332]" role="alert">
            {exportError}
          </p>
        )}
      </div>

      {/* Movie Expression Study Summary */}
      <div className="rounded-2xl bg-white border border-[#E2E4DD] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#1D2522]">
          Expressions Used in This Clip
        </h2>
        <div className="divide-y divide-[#ECEEE9]">
          {expressions.map((exp, idx) => (
            <div
              key={exp.id}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
            >
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-sm font-mono-tabular text-[#6A7570]">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span className="text-base font-bold text-[#1D2522]">
                  {exp.expression}
                </span>
                <span className="text-sm text-[#525E59]">— {exp.koreanMeaning}</span>
              </div>
              <span className="text-sm text-[#6A7570]">{exp.movie}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-start pt-1">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[52px] px-6 py-3 rounded-2xl bg-[#EAECE6] hover:bg-[#DFE2DA] text-[#1D2522] font-semibold text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Video Studio
        </button>
      </div>
    </section>
  );
}
