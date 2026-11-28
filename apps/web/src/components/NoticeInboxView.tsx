import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  ImagePlus,
  Trash2,
  ShieldAlert,
  ArrowRight,
  FileText,
  Copy,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { ExtractedNoticeItem, NoticeExtractionResult } from '@campuspilot/shared';
import { formatDateTime } from '../lib/datetime';

interface NoticeInboxViewProps {
  onConfirmedSuccess: () => Promise<void> | void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
  onNavigate: (tab: string) => void;
  aiProvider: string;
  aiModel: string | null;
  liveConfigured: boolean;
}

type ExtractResponse = NoticeExtractionResult & {
  noticeId: string;
  isDuplicateNotice: boolean;
  previousNoticeId: string | null;
  imageByteSize: number | null;
};

const MAX_TEXT = 20000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const INPUT_CLASS =
  'w-full px-2.5 py-1.5 border border-ink-200 rounded-md text-xs focus:border-teal-500 focus:outline-none';

export const NoticeInboxView: React.FC<NoticeInboxViewProps> = ({
  onConfirmedSuccess,
  onNotify,
  onNavigate,
  aiProvider,
  aiModel,
  liveConfigured,
}) => {
  const [samples, setSamples] = useState<Array<{ id: string; label: string; text: string }>>([]);
  const [mode, setMode] = useState<'live' | 'fixture'>('fixture');
  const [noticeText, setNoticeText] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractResponse | null>(null);
  const [items, setItems] = useState<ExtractedNoticeItem[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Array<{ field: string; message: string }>>([]);
  const [confirmed, setConfirmed] = useState<{ tasks: number; events: number; repeated: boolean } | null>(
    null
  );

  useEffect(() => {
    api
      .getNoticeSamples()
      .then((data) => {
        setSamples(data);
      })
      .catch(() => setSamples([]));

  }, []);

  const providerName =
    aiProvider === 'gemini' ? 'Google Gemini' : aiProvider === 'covexcode' ? 'CovexCode' : 'the configured AI provider';

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG or WebP images are accepted.');
      clearImage();
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(
        `Images must be 8 MB or smaller. “${file.name}” is ${(file.size / 1024 / 1024).toFixed(1)} MB.`
      );
      clearImage();
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result));
    reader.onerror = () => setError('Could not read that image file.');
    reader.readAsDataURL(file);
    setImageFile(file);
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        resolve(dataUrl.slice(dataUrl.indexOf(',') + 1));
      };
      reader.onerror = () => reject(new Error('Could not read that image file.'));
      reader.readAsDataURL(file);
    });

  const handleExtract = async () => {
    if (!noticeText.trim() && !imageFile) {
      setError('Paste a notice or attach an image first.');
      return;
    }

    setLoading(true);
    setError(null);
    setFieldErrors([]);
    setConfirmed(null);

    try {
      const base64 = imageFile ? await fileToBase64(imageFile) : undefined;

      const data = await api.extractNotice({
        text: noticeText,
        mode,
        imageBase64: base64,
        imageMimeType: imageFile?.type,
        fileLabel: imageFile?.name,
      });

      setResult(data);
      setItems(data.items.map((item) => ({ ...item, isSelected: true })));
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Extraction failed. Nothing was saved.');
      }
      setResult(null);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const updateItem = (index: number, patch: Partial<ExtractedNoticeItem>) => {
    setItems((previous) =>
      previous.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const handleConfirm = async () => {
    if (!result) return;
    setConfirming(true);
    setError(null);
    setFieldErrors([]);

    try {
      const response = await api.confirmNotice(result.noticeId, items);

      setConfirmed({
        tasks: response.savedTasksCount,
        events: response.savedEventsCount,
        repeated: Boolean(response.alreadyConfirmed),
      });
      await onConfirmedSuccess();
      onNotify(
        'success',
        response.alreadyConfirmed
          ? 'This notice was already confirmed — no duplicates were created.'
          : `Saved ${response.savedTasksCount} task${response.savedTasksCount === 1 ? '' : 's'} and ${response.savedEventsCount} event${response.savedEventsCount === 1 ? '' : 's'}.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors ?? []);
      } else {
        setError('Saving failed, so nothing was changed.');
      }
    } finally {
      setConfirming(false);
    }
  };

  const errorForItem = (index: number, field: string) =>
    fieldErrors.find((f) => f.field === `items.${index}.${field}`)?.message;

  const selectedCount = items.filter((i) => i.isSelected !== false).length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-teal-700">Step 1 of 3 · Add a message</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink-900">What did your class share?</h1>
          <p className="text-sm text-ink-500 mt-1 max-w-2xl">
            Paste the announcement. We’ll show the dates we found so you can check them before saving.
          </p>
        </div>

        <fieldset className="flex items-center gap-1 bg-paper p-1 rounded-md border border-ink-100 text-xs font-semibold shrink-0">
          <legend className="sr-only">Extraction source</legend>
          <button
            type="button"
            onClick={() => setMode('fixture')}
            aria-pressed={mode === 'fixture'}
            className={`px-3 py-1.5 rounded ${
              mode === 'fixture' ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-50'
            }`}
          >
            Try an example
          </button>
          <button
            type="button"
            onClick={() => liveConfigured && setMode('live')}
            aria-pressed={mode === 'live'}
            disabled={!liveConfigured}
            title={
              liveConfigured
                ? `Send the notice to ${providerName} for extraction`
              : 'Live AI is not set up on this installation'
            }
            className={`px-3 py-1.5 rounded disabled:opacity-40 disabled:cursor-not-allowed ${
              mode === 'live' ? 'bg-teal-600 text-white' : 'text-ink-700 hover:bg-ink-50'
            }`}
          >
              Use my notice · Live AI
          </button>
        </fieldset>
      </div>
      <div className="rounded-xl border border-[#e6d5a4] bg-[#fff8df] px-4 py-3 text-sm text-[#625324]">
        {mode === 'fixture'
          ? (liveConfigured
              ? 'Example mode stays on this device. Choose “Use my notice” only when you want to send your message to the configured AI provider.'
              : 'This installation can try the example offline. Live AI is not configured for your own announcements yet.')
          : `Your message will be sent to ${providerName}${aiModel ? ` (${aiModel})` : ''}. It will not be saved until you review and choose Save.`}
      </div>

      <div className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6 space-y-4">
        {samples.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink-700">Want to see how it works?</span>
            {samples.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setNoticeText(sample.text);
                  clearImage();
                  setResult(null);
                  setError(null);
                }}
                className="px-3 py-2 rounded-full bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 text-xs font-semibold"
              >
                {sample.label} example
              </button>
            ))}
          </div>
        )}

        <div>
          <label htmlFor="notice-text" className="block text-sm font-semibold text-ink-700 mb-1.5">
            Paste your announcement
          </label>
          <textarea
            id="notice-text"
            rows={6}
            maxLength={MAX_TEXT}
            value={noticeText}
            onChange={(e) => setNoticeText(e.target.value)}
            placeholder="Example: Chemistry lab moved to Friday at 2 pm in Room 204…"
            className="w-full p-3 border border-ink-200 rounded-lg text-sm text-ink-900 focus:border-teal-500 focus:outline-none"
          />
          <div className="flex flex-wrap justify-between gap-2 text-[11px] text-ink-500 mt-1">
            <span>
              {noticeText.length.toLocaleString()} / {MAX_TEXT.toLocaleString()} characters
            </span>
            <span>Nothing is saved until you review it.</span>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="notice-image" className="block text-sm font-semibold text-ink-700">
            Add a screenshot <span className="font-normal text-ink-500">(optional · requires Live AI)</span>
          </label>
          <input
            id="notice-image"
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => handleFile(e.target.files?.[0])}
            className="block w-full text-xs text-ink-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100"
          />
          {imagePreview && (
            <div className="flex items-center gap-3 p-2 rounded-md border border-ink-100 bg-offwhite">
              <img
                src={imagePreview}
                alt={`Preview of ${imageFile?.name ?? 'attached notice'}`}
                className="h-14 w-14 object-cover rounded border border-ink-200"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-ink-900 truncate">{imageFile?.name}</p>
                <p className="text-[11px] text-ink-500">
                  {((imageFile?.size ?? 0) / 1024).toFixed(0)} KB · the image is sent for extraction
                  only and never stored.
                </p>
              </div>
              <button
                type="button"
                onClick={clearImage}
                className="p-1.5 rounded-md text-ink-500 hover:text-ruby-600 hover:bg-ruby-100"
                aria-label="Remove attached image"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          )}
          {!liveConfigured && imagePreview && (
            <p className="text-[11px] text-gold-700 flex items-start gap-1.5">
              <ShieldAlert size={13} className="mt-px shrink-0" aria-hidden="true" />
              Images need live AI. Without a configured key, extraction will refuse rather than fake
              a result.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
          >
            <AlertCircle size={15} className="mt-px shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-500">
            {mode === 'fixture'
              ? 'Example mode recognises the sample notices only. Load one above to try it.'
              : `Your message is sent to ${providerName} to find dates and events.`}
          </p>
          <button
            type="button"
            onClick={handleExtract}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 rounded-md bg-teal-600 text-white font-bold text-xs hover:bg-teal-700 disabled:opacity-50"
          >
            <Sparkles size={16} aria-hidden="true" />
            <span>{loading ? 'Reading your notice…' : 'Find dates and events'}</span>
          </button>
        </div>
      </div>

      {confirmed && (
        <div
          role="status"
          className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold flex flex-wrap items-center gap-3"
        >
          <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
          <span className="flex-1">
            {confirmed.repeated
              ? 'Already confirmed earlier — no duplicates were created.'
              : `Saved ${confirmed.tasks} task(s) and ${confirmed.events} event(s).`}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="flex items-center gap-1 font-bold hover:underline"
          >
            View tasks <ArrowRight size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="flex items-center gap-1 font-bold hover:underline"
          >
            Plan my study time <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {result && (
        <div className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-ink-100 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-teal-700">Step 2 of 3 · Check the details</p>
              <h2 className="mt-1 text-lg font-semibold text-ink-900">Here’s what we found</h2>
              <p className="mt-1 text-xs text-ink-500">Check each item, untick anything you don’t want, then save your choices.</p>
              <p className="text-xs text-ink-500 mt-0.5">
                {result.noticeSummary || 'Notice processed.'}
              </p>
              <p className="text-[11px] text-ink-500 mt-1.5 font-mono">
                source: {result.provider}
                {result.model ? ` · ${result.model}` : ' · bundled sample'} · mode: {result.mode}
              </p>
            </div>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={confirming || selectedCount === 0}
              className="shrink-0 px-4 py-2 rounded-md bg-teal-600 text-white font-bold text-xs hover:bg-teal-700 disabled:opacity-50 flex items-center gap-2"
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              {confirming ? 'Saving…' : `Save ${selectedCount} selected`}
            </button>
          </div>

          {result.isDuplicateNotice && (
            <div className="p-3 bg-gold-100 border border-gold-200 rounded-md text-gold-700 text-xs flex items-start gap-2">
              <Copy size={15} className="mt-px shrink-0" aria-hidden="true" />
              <span>
                You have submitted this exact notice before. Saving again only happens if you
                confirm, and duplicates are still blocked per item.
              </span>
            </div>
          )}

          {result.warnings.length > 0 && (
            <ul className="space-y-1.5">
              {result.warnings.map((warning, i) => (
                <li
                  key={i}
                  className="text-[11px] text-gold-700 bg-gold-100 border border-gold-200 rounded-md px-2.5 py-1.5 flex items-start gap-1.5"
                >
                  <AlertCircle size={12} className="mt-px shrink-0" aria-hidden="true" />
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          )}

          {items.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <FileText size={22} className="mx-auto text-ink-400" aria-hidden="true" />
              <p className="text-sm text-ink-700">No actionable obligations were found.</p>
              <p className="text-xs text-ink-500">
                You can still create a task by hand from the Tasks page.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="mt-2 px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-600 text-white hover:bg-teal-700"
              >
                Go to tasks
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item, index) => {
                const selected = item.isSelected !== false;
                const isEvent = item.kind === 'event';

                return (
                  <li
                    key={item.id || index}
                    className={`p-4 rounded-xl border ${
                      selected ? 'border-teal-300 bg-paper' : 'border-ink-100 bg-offwhite'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        id={`select-${index}`}
                        checked={selected}
                        onChange={(e) => updateItem(index, { isSelected: e.target.checked })}
                        className="mt-2 w-4 h-4 accent-teal-600 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <label htmlFor={`select-${index}`} className="sr-only">
                            Save item {index + 1}
                          </label>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              isEvent
                                ? 'bg-teal-100 text-teal-700'
                                : 'bg-lavender-100 text-lavender-600'
                            }`}
                          >
                            {isEvent ? 'Fixed event' : 'Task'}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-ink-100 text-ink-700">
                            {item.certainty === 'high' ? 'Looks clear' : 'Please check'}
                          </span>
                          {item.isPotentialDuplicate && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gold-100 text-gold-700">
                              Possible duplicate
                            </span>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor={`title-${index}`}
                            className="block text-[11px] font-semibold text-ink-700 mb-1"
                          >
                            Title
                          </label>
                          <input
                            id={`title-${index}`}
                            type="text"
                            value={item.title}
                            onChange={(e) => updateItem(index, { title: e.target.value })}
                            className={INPUT_CLASS}
                          />
                          {errorForItem(index, 'title') && (
                            <p className="text-[11px] text-ruby-600 mt-1">
                              {errorForItem(index, 'title')}
                            </p>
                          )}
                        </div>

                        <p className="text-sm text-ink-600">
                          {isEvent
                            ? `When: ${item.startAt && item.endAt ? `${formatDateTime(item.startAt)} – ${formatDateTime(item.endAt)}` : 'Time not found'}`
                            : `Due: ${item.dueAt ? formatDateTime(item.dueAt) : 'No deadline found'}`}
                          {isEvent && item.location ? ` · ${item.location}` : ''}
                        </p>

                        <details className="rounded-lg border border-ink-100 bg-offwhite px-3 py-2">
                          <summary className="cursor-pointer text-xs font-semibold text-ink-700">Edit date, time or other details</summary>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                          {isEvent ? (
                            <>
                              <div>
                                <label
                                  htmlFor={`start-${index}`}
                                  className="block text-[11px] font-semibold text-ink-700 mb-1"
                                >
                                  Starts (ISO)
                                </label>
                                <input
                                  id={`start-${index}`}
                                  type="text"
                                  value={item.startAt ?? ''}
                                  placeholder="YYYY-MM-DDTHH:MM:SS+05:30"
                                  onChange={(e) =>
                                    updateItem(index, { startAt: e.target.value || null })
                                  }
                                  className={`${INPUT_CLASS} font-mono`}
                                />
                                {errorForItem(index, 'startAt') && (
                                  <p className="text-[11px] text-ruby-600 mt-1">
                                    {errorForItem(index, 'startAt')}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label
                                  htmlFor={`end-${index}`}
                                  className="block text-[11px] font-semibold text-ink-700 mb-1"
                                >
                                  Ends (ISO)
                                </label>
                                <input
                                  id={`end-${index}`}
                                  type="text"
                                  value={item.endAt ?? ''}
                                  placeholder="YYYY-MM-DDTHH:MM:SS+05:30"
                                  onChange={(e) =>
                                    updateItem(index, { endAt: e.target.value || null })
                                  }
                                  className={`${INPUT_CLASS} font-mono`}
                                />
                                {errorForItem(index, 'endAt') && (
                                  <p className="text-[11px] text-ruby-600 mt-1">
                                    {errorForItem(index, 'endAt')}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label
                                  htmlFor={`location-${index}`}
                                  className="block text-[11px] font-semibold text-ink-700 mb-1"
                                >
                                  Location
                                </label>
                                <input
                                  id={`location-${index}`}
                                  type="text"
                                  value={item.location ?? ''}
                                  onChange={(e) =>
                                    updateItem(index, { location: e.target.value || null })
                                  }
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <label
                                  htmlFor={`due-${index}`}
                                  className="block text-[11px] font-semibold text-ink-700 mb-1"
                                >
                                  Deadline (ISO)
                                </label>
                                <input
                                  id={`due-${index}`}
                                  type="text"
                                  value={item.dueAt ?? ''}
                                  placeholder="YYYY-MM-DDTHH:MM:SS+05:30"
                                  onChange={(e) =>
                                    updateItem(index, { dueAt: e.target.value || null })
                                  }
                                  className={`${INPUT_CLASS} font-mono`}
                                />
                                {errorForItem(index, 'dueAt') && (
                                  <p className="text-[11px] text-ruby-600 mt-1">
                                    {errorForItem(index, 'dueAt')}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label
                                  htmlFor={`estimate-${index}`}
                                  className="block text-[11px] font-semibold text-ink-700 mb-1"
                                >
                                  Effort (minutes)
                                </label>
                                <input
                                  id={`estimate-${index}`}
                                  type="number"
                                  min={1}
                                  max={10080}
                                  value={item.estimatedMinutes ?? ''}
                                  onChange={(e) =>
                                    updateItem(index, {
                                      estimatedMinutes: e.target.value
                                        ? Number(e.target.value)
                                        : null,
                                    })
                                  }
                                  className={INPUT_CLASS}
                                />
                                {errorForItem(index, 'estimatedMinutes') && (
                                  <p className="text-[11px] text-ruby-600 mt-1">
                                    {errorForItem(index, 'estimatedMinutes')}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label
                                  htmlFor={`course-${index}`}
                                  className="block text-[11px] font-semibold text-ink-700 mb-1"
                                >
                                  Course / organisation
                                </label>
                                <input
                                  id={`course-${index}`}
                                  type="text"
                                  value={item.courseOrOrganization ?? ''}
                                  onChange={(e) =>
                                    updateItem(index, {
                                      courseOrOrganization: e.target.value || null,
                                    })
                                  }
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </>
                          )}
                        </div>
                        </details>

                        {item.isPotentialDuplicate && item.duplicateReason && (
                          <p className="text-[11px] text-gold-700 bg-gold-100 border border-gold-200 rounded px-2 py-1.5">
                            {item.duplicateReason}
                          </p>
                        )}

                        {item.evidence.length > 0 && (
                          <details className="bg-offwhite border border-ink-100 rounded-md p-2.5">
                            <summary className="cursor-pointer text-xs font-semibold text-ink-600">Show where these details came from</summary>
                            <ul className="mt-1.5 flex flex-wrap gap-1.5">
                              {item.evidence.map((evidence, evidenceIndex) => (
                                <li
                                  key={evidenceIndex}
                                  className="px-1.5 py-0.5 rounded bg-paper border border-ink-100 text-[11px] text-ink-700 font-mono"
                                >
                                  <span className="font-semibold text-teal-700">
                                    {evidence.field}:
                                  </span>{' '}
                                  “{evidence.quote || '—'}” ({evidence.basis})
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}

                        {item.warnings.length > 0 && (
                          <ul className="space-y-1">
                            {item.warnings.map((warning, warningIndex) => (
                              <li
                                key={warningIndex}
                                className="text-[11px] text-gold-700 flex items-start gap-1.5"
                              >
                                <Clock size={11} className="mt-1 shrink-0" aria-hidden="true" />
                                <span>{warning}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
