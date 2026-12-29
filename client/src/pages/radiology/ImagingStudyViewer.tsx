import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileWarning,
  HardDrive,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scan,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { downloadAuthFile } from '../../components/ui/QuickModal';
import { Badge, Button, Input } from '../../components/ui/Primitives';
import { fmtDateTime, fmtEnum } from '../../lib/utils';
import { useAuthStore } from '../../store/auth.store';
import { Item, Stagger } from "../../motion";

export interface ImagingStudyItem {
  id: string;
  radiologyOrderId: string;
  dicomPath: string;
  modality: string;
  studyUid: string | null;
  capturedAt: string;
  storageKind?: 'LOCAL_DICOM' | 'LOCAL_IMAGE' | 'EXTERNAL_PACS' | 'MISSING_FILE';
  mimeType?: string | null;
  isRenderableImage?: boolean;
  fileExists?: boolean;
  fileSize?: number | null;
  fileName?: string;
  fileUrl?: string;
}

const SUPPORTED_EXT_RE = /\.(dcm|jpg|jpeg|png|webp)$/i;
const UPLOAD_ROLES = ['SUPER_ADMIN', 'ADMIN', 'RADIOLOGIST', 'DOCTOR'];
const DELETE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'RADIOLOGIST'];

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ImagingStudyViewerProps {
  order: any;
  onStudiesChanged: (orderId: string, updater: (prev: ImagingStudyItem[]) => ImagingStudyItem[]) => void;
}

export function ImagingStudyViewer({ order, onStudiesChanged }: ImagingStudyViewerProps) {
  const userRoles = useAuthStore((s) => s.user?.roles ?? []);
  const accessToken = useAuthStore((s) => s.accessToken);
  const canUpload = userRoles.some((r) => UPLOAD_ROLES.includes(r));
  const canDelete = userRoles.some((r) => DELETE_ROLES.includes(r));

  const studies: ImagingStudyItem[] = Array.isArray(order?.studies) ? order.studies : [];
  const [selectedId, setSelectedId] = useState<string | null>(studies[0]?.id ?? null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [customStudyUid, setCustomStudyUid] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (studies.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !studies.some((s) => s.id === selectedId)) {
      setSelectedId(studies[0].id);
    }
  }, [studies, selectedId]);

  const activeStudy = studies.find((s) => s.id === selectedId) ?? studies[0] ?? null;

  useEffect(() => {
    setZoom(1);
    setLoadError(null);
    let activeUrl: string | null = null;
    const ctrl = new AbortController();

    if (!activeStudy || !activeStudy.isRenderableImage || !activeStudy.fileExists) {
      setBlobUrl(null);
      setLoadState('idle');
      return;
    }

    setLoadState('loading');
    setBlobUrl(null);

    const url = activeStudy.fileUrl || `/api/radiology/studies/${activeStudy.id}/file`;
    fetch(url, {
      credentials: 'include',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      signal: ctrl.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          let msg = `Failed to load imaging series (HTTP ${res.status}).`;
          try {
            const j = await res.json();
            if (j?.error) msg = j.error;
          } catch {
            // ignore non-json error body
          }
          throw new Error(msg);
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!ct.startsWith('image/')) {
          throw new Error(`Unsupported preview format returned (${ct || 'unknown'}).`);
        }
        const blob = await res.blob();
        activeUrl = URL.createObjectURL(blob);
        setBlobUrl(activeUrl);
        setLoadState('ready');
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setLoadError(err?.message || 'Unable to load imaging preview.');
        setLoadState('error');
      });

    return () => {
      ctrl.abort();
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [activeStudy?.id, activeStudy?.isRenderableImage, activeStudy?.fileExists, activeStudy?.fileUrl, accessToken, reloadTick]);

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;
    setUploadError(null);

    if (!SUPPORTED_EXT_RE.test(file.name)) {
      setUploadError(
        `Unsupported format "${file.name}". Upload a DICOM (.dcm) file or a diagnostic preview image (JPEG, PNG, WebP).`,
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadError('File exceeds the 25 MB upload limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('modality', order.modality);
    if (customStudyUid.trim()) formData.append('studyUid', customStudyUid.trim());

    setUploading(true);
    try {
      const created = await apiFetch<ImagingStudyItem>(`/radiology/${order.id}/studies`, {
        method: 'POST',
        body: formData,
      });
      onStudiesChanged(order.id, (prev) => [created, ...prev]);
      setSelectedId(created.id);
      setCustomStudyUid('');
      toast.success('Imaging series attached to study');
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to upload imaging series.');
      toast.error(err?.message || 'Failed to upload imaging series');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeleteStudy(study: ImagingStudyItem) {
    setDeletingId(study.id);
    try {
      await apiFetch(`/radiology/${order.id}/studies/${study.id}`, { method: 'DELETE' });
      onStudiesChanged(order.id, (prev) => prev.filter((s) => s.id !== study.id));
      toast.success('Imaging series detached');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to detach imaging series');
    } finally {
      setDeletingId(null);
    }
  }

  const triggerUpload = () => {
    setUploadError(null);
    fileInputRef.current?.click();
  };

  return (
    <Stagger className="space-y-3">
      <Item><input
        ref={fileInputRef}
        type="file"
        accept=".dcm,application/dicom,image/jpeg,image/png,image/webp"
        className="hidden"
        data-testid="radiology-series-input"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      /></Item>

      {/* Main Viewport */}
      <Item><div className="rounded-xl bg-slate-950 text-slate-100 border border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/90 bg-slate-900/70 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <Badge tone="indigo">{fmtEnum(order.modality)}</Badge>
            <span className="font-semibold truncate">{order.studyName}</span>
            <span className="text-slate-400 font-mono hidden sm:inline">• {order.orderCode}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {studies.length > 0 && (
              <span className="text-slate-400 mr-1">
                {studies.length} {studies.length === 1 ? 'series' : 'series'}
              </span>
            )}
            {activeStudy?.isRenderableImage && loadState === 'ready' && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-slate-300 w-10 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300"
                  title="Reset zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Viewport Body */}
        <div className="min-h-[240px] flex flex-col items-center justify-center p-6 text-center">
          {/* State 1: No DICOM series attached */}
          {!activeStudy && (
            <div className="max-w-md space-y-3" data-testid="radiology-empty-state">
              <div className="mx-auto h-12 w-12 rounded-xl bg-slate-900 border border-slate-700/80 flex items-center justify-center text-teal-400">
                <Scan className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">No DICOM series attached to this study</p>
                <p className="text-xs text-slate-400 mt-1">
                  This imaging order is recorded with clinical metadata, but no DICOM (.dcm) or diagnostic image series has been uploaded yet.
                </p>
              </div>
              <div className="text-[11px] text-slate-400 bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap justify-center gap-x-3 gap-y-1">
                <span>Order: <strong className="text-slate-200 font-mono">{order.orderCode}</strong></span>
                <span>Priority: <strong className="text-slate-200">{fmtEnum(order.priority)}</strong></span>
                <span>Status: <strong className="text-slate-200">{fmtEnum(order.status)}</strong></span>
                <span>Requested: <strong className="text-slate-200">{fmtDateTime(order.createdAt)}</strong></span>
              </div>
              {canUpload ? (
                <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                  <Button type="button" onClick={triggerUpload} disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploading ? 'Uploading...' : 'Attach DICOM / Image Series'}
                  </Button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Authorized roles (Radiologist, Doctor, or Admin) can attach DICOM or diagnostic image series to this order.
                </p>
              )}
            </div>
          )}

          {/* State 2: Loading image preview */}
          {activeStudy?.isRenderableImage && loadState === 'loading' && (
            <div className="space-y-2" data-testid="radiology-loading-state">
              <Loader2 className="h-8 w-8 animate-spin text-teal-400 mx-auto" />
              <p className="text-xs text-slate-300">Loading imaging series...</p>
            </div>
          )}

          {/* State 3: Viewer load failure */}
          {activeStudy?.isRenderableImage && loadState === 'error' && (
            <div className="max-w-md space-y-3" data-testid="radiology-error-state">
              <div className="mx-auto h-11 w-11 rounded-xl bg-rose-950/60 border border-rose-800/70 flex items-center justify-center text-rose-400">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-rose-200">Imaging viewer failed to load series</p>
                <p className="text-xs text-slate-400 mt-1">{loadError}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" variant="secondary" onClick={() => setReloadTick((t) => t + 1)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Retry
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => downloadAuthFile(`/api/radiology/studies/${activeStudy.id}/file`, activeStudy.fileName || 'study-image')}
                >
                  <Download className="h-3.5 w-3.5" /> Download File
                </Button>
              </div>
            </div>
          )}

          {/* State 4: Renderable uploaded diagnostic image */}
          {activeStudy?.isRenderableImage && loadState === 'ready' && blobUrl && (
            <div className="w-full max-h-[380px] overflow-auto flex items-center justify-center" data-testid="radiology-image-viewer">
              <img
                src={blobUrl}
                alt={`${fmtEnum(activeStudy.modality)} study for ${order.orderCode}`}
                className="max-h-[360px] object-contain transition-transform duration-150 rounded"
                style={{ transform: `scale(${zoom})` }}
              />
            </div>
          )}

          {/* State 5: Valid Part-10 DICOM binary stored locally */}
          {activeStudy && activeStudy.storageKind === 'LOCAL_DICOM' && (
            <div className="max-w-md space-y-3" data-testid="radiology-dicom-stored-state">
              <div className="mx-auto h-12 w-12 rounded-xl bg-teal-950/60 border border-teal-700/60 flex items-center justify-center text-teal-400">
                <HardDrive className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">DICOM Series Archived on Server</p>
                <p className="text-xs text-slate-400 mt-1">
                  This Part-10 DICOM file is stored securely. Browser pixel decoding is not enabled; download the file to open it in your diagnostic PACS workstation.
                </p>
              </div>
              <div className="text-[11px] text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2 space-y-1 text-left font-mono">
                <div className="flex justify-between gap-3"><span className="text-slate-500">Study UID</span><span className="truncate">{activeStudy.studyUid || '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">File</span><span className="truncate">{activeStudy.fileName}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Size</span><span>{formatBytes(activeStudy.fileSize)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Captured</span><span>{fmtDateTime(activeStudy.capturedAt)}</span></div>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  onClick={() => downloadAuthFile(`/api/radiology/studies/${activeStudy.id}/file`, activeStudy.fileName || `${order.orderCode}.dcm`)}
                >
                  <Download className="h-4 w-4" /> Download DICOM (.dcm)
                </Button>
                {canUpload && (
                  <Button type="button" variant="secondary" onClick={triggerUpload} disabled={uploading}>
                    <Upload className="h-4 w-4" /> Attach Additional Series
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* State 6: External PACS reference or missing stored binary */}
          {activeStudy && (activeStudy.storageKind === 'EXTERNAL_PACS' || activeStudy.storageKind === 'MISSING_FILE') && (
            <div className="max-w-md space-y-3" data-testid="radiology-external-pacs-state">
              <div className="mx-auto h-12 w-12 rounded-xl bg-amber-950/60 border border-amber-700/60 flex items-center justify-center text-amber-400">
                <FileWarning className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-200">
                  {activeStudy.storageKind === 'EXTERNAL_PACS'
                    ? 'External PACS Reference — No Local Binary'
                    : 'Attached Series File Missing'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {activeStudy.storageKind === 'EXTERNAL_PACS'
                    ? 'A DICOM metadata reference exists for this order, but the imaging binary is not stored on this application server.'
                    : 'The database record points to a local imaging file that could not be found in storage.'}
                </p>
              </div>
              <div className="text-[11px] text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2 space-y-1 text-left font-mono">
                <div className="flex justify-between gap-3"><span className="text-slate-500">Study UID</span><span className="truncate">{activeStudy.studyUid || '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Reference Path</span><span className="truncate">{activeStudy.dicomPath}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Captured</span><span>{fmtDateTime(activeStudy.capturedAt)}</span></div>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {canUpload && (
                  <Button type="button" onClick={triggerUpload} disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploading ? 'Uploading...' : 'Attach Local Series'}
                  </Button>
                )}
                <Button type="button" variant="secondary" onClick={() => setReloadTick((t) => t + 1)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Re-check
                </Button>
              </div>
            </div>
          )}
        </div>
      </div></Item>

      {/* Upload validation / format error recovery banner */}
      <Item>{uploadError && (
        <div
          className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300"
          data-testid="radiology-upload-error"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
          <Button type="button" variant="secondary" onClick={triggerUpload}>
            Choose Supported File
          </Button>
        </div>
      )}</Item>

      {/* Optional upload toolbar & series list */}
      <Item>{(canUpload || studies.length > 0) && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-3 space-y-2.5 text-xs">
          {canUpload && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[180px]">
                <Input
                  placeholder="Optional Study Instance UID (auto-generated if blank)"
                  value={customStudyUid}
                  onChange={(e) => setCustomStudyUid(e.target.value)}
                  className="text-xs"
                />
              </div>
              <Button type="button" variant="secondary" onClick={triggerUpload} disabled={uploading}>
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {uploading ? 'Uploading...' : 'Attach Series'}
              </Button>
              <span className="text-[11px] opacity-60">DICOM (.dcm), JPEG, PNG, WebP • max 25 MB</span>
            </div>
          )}

          {studies.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide opacity-55">
                Attached Series ({studies.length})
              </p>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60">
                {studies.map((st) => {
                  const selected = st.id === activeStudy?.id;
                  return (
                    <div
                      key={st.id}
                      onClick={() => setSelectedId(st.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 cursor-pointer transition-colors ${
                        selected ? 'bg-teal-50/70 dark:bg-teal-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">
                          {st.fileName || st.dicomPath}
                          <span className="ml-2 text-[10px] font-mono opacity-60">{fmtEnum(st.modality)}</span>
                        </p>
                        <p className="text-[11px] opacity-60 truncate font-mono">
                          UID: {st.studyUid || '—'} · {fmtDateTime(st.capturedAt)}
                          {st.fileSize ? ` · ${formatBytes(st.fileSize)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge
                          tone={
                            st.storageKind === 'LOCAL_IMAGE'
                              ? 'emerald'
                              : st.storageKind === 'LOCAL_DICOM'
                                ? 'blue'
                                : 'amber'
                          }
                        >
                          {st.storageKind === 'LOCAL_IMAGE'
                            ? 'Image'
                            : st.storageKind === 'LOCAL_DICOM'
                              ? 'DICOM'
                              : st.storageKind === 'EXTERNAL_PACS'
                                ? 'PACS Ref'
                                : 'Missing'}
                        </Badge>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === st.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteStudy(st);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Detach series"
                          >
                            {deletingId === st.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}</Item>
    </Stagger>
  );
}
