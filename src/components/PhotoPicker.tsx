import React, { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, Sparkles, X } from 'lucide-react';
import { GALLERY_PRESETS, isValidImageUrlInput } from '../lib/constants';
import { uploadImageFile } from '../lib/upload';
import { SafeImage } from './SafeImage';

interface PhotoPickerProps {
  value: string;
  onChange: (url: string) => void;
  compact?: boolean;
  onError?: (msg: string) => void;
}

export const PhotoPicker: React.FC<PhotoPickerProps> = ({ value, onChange, compact = false, onError }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'none' | 'url' | 'gallery'>('none');
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setLocalError(null);
    setUploading(true);
    try {
      const uploadedUrl = await uploadImageFile(file);
      onChange(uploadedUrl);
      setMode('none');
    } catch (err) {
      reportError(err instanceof Error ? err.message : 'Չհաջողվեց վերբեռնել նկարը');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setMode('none');
      return;
    }
    if (!/^https:\/\/.+/.test(trimmed) || !isValidImageUrlInput(trimmed)) {
      reportError('Մուտքագրիր վավեր https:// նկարի հղում');
      return;
    }
    setLocalError(null);
    onChange(trimmed);
    setUrlDraft('');
    setMode('none');
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {value && (
        <div className="relative rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#F4F5F7]">
          <SafeImage
            src={value}
            alt="Ընտրված նկարի նախադիտում"
            className={`${compact ? 'max-h-40' : 'max-h-72'} w-full object-cover`}
          />
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Հեռացնել նկարը"
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#111827] hover:bg-[#F4F5F7] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />}
          <span>{uploading ? 'Վերբեռնվում է...' : 'Ֆայլից նկար'}</span>
        </button>

        <button
          type="button"
          onClick={() => setMode(mode === 'url' ? 'none' : 'url')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            mode === 'url'
              ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
              : 'border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F4F5F7]'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Հղումով</span>
        </button>

        <button
          type="button"
          onClick={() => setMode(mode === 'gallery' ? 'none' : 'gallery')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            mode === 'gallery'
              ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
              : 'border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F4F5F7]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Պատրաստի նկարներ</span>
        </button>
      </div>

      {mode === 'url' && (
        <div className="flex items-center gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyUrl();
              }
            }}
            placeholder="https://example.com/photo.jpg"
            className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-[#E5E7EB] bg-white focus:outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ավելացնել
          </button>
        </div>
      )}

      {mode === 'gallery' && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {GALLERY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onChange(preset.url);
                setMode('none');
                setLocalError(null);
              }}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E5E7EB] hover:border-[#1D4ED8] transition-colors cursor-pointer"
              title={preset.label}
            >
              <SafeImage src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-black/55 text-[10px] text-white px-1 py-0.5 truncate">
                {preset.label}
              </span>
            </button>
          ))}
        </div>
      )}

      {localError && <p className="text-xs text-red-600">{localError}</p>}
    </div>
  );
};
