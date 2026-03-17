'use client';

import { useState, useRef } from 'react';
import { api } from '@/lib/api';
import type { InstagramAccount } from '@/types';

interface CreatePostDialogProps {
  accounts: InstagramAccount[];
  onClose: () => void;
  onCreated: () => void;
}

const MEDIA_TYPES = [
  { value: 'reel', label: 'Reel' },
  { value: 'carousel', label: 'Carousel' },
  { value: 'image', label: 'Image' },
];

interface FilePreview {
  file: File;
  previewUrl: string;
  uploadedUrl?: string;
}

export function CreatePostDialog({ accounts, onClose, onCreated }: CreatePostDialogProps) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [mediaType, setMediaType] = useState<'reel' | 'carousel' | 'image'>('image');
  const [caption, setCaption] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('12:00');
  const [files, setFiles] = useState<FilePreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const maxFiles = mediaType === 'carousel' ? 10 : 1;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    const allowed = selected.slice(0, maxFiles - files.length);
    const previews: FilePreview[] = allowed.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setFiles((prev) => [...prev, ...previews].slice(0, maxFiles));
    // Reset input so same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function removeFile(idx: number) {
    setFiles((prev) => {
      const next = [...prev];
      URL.revokeObjectURL(next[idx].previewUrl);
      next.splice(idx, 1);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!accountId) return setError('Please select an account.');
    if (files.length === 0) return setError('Please upload at least one file.');
    if (!scheduledDate) return setError('Please pick a scheduled date.');

    setUploading(true);
    const mediaUrls: string[] = [];

    try {
      for (const fp of files) {
        const result = await api.uploadFile(fp.file);
        mediaUrls.push(result.url);
      }
    } catch {
      setError('File upload failed. Please try again.');
      setUploading(false);
      return;
    }

    setUploading(false);
    setSubmitting(true);

    try {
      const scheduledFor = new Date(`${scheduledDate}T${scheduledTime}:00`).toISOString();
      await api.createScheduled({
        accountId,
        mediaType,
        caption,
        mediaUrls,
        scheduledFor,
      });
      onCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create scheduled post.');
    } finally {
      setSubmitting(false);
    }
  }

  const isLoading = uploading || submitting;
  const loadingLabel = uploading
    ? `Uploading files…`
    : submitting
    ? 'Scheduling…'
    : '';

  return (
    /* Overlay */
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: '#111113',
          border: '1px solid #27272a',
          borderRadius: 16,
          width: '100%',
          maxWidth: 520,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#f4f4f5', letterSpacing: '-0.02em' }}>
            New Scheduled Post
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#71717a',
              cursor: 'pointer',
              fontSize: 18,
              lineHeight: 1,
              padding: '2px 6px',
              borderRadius: 4,
            }}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Account */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={labelStyle}>Account</label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              style={selectStyle}
              required
            >
              {accounts.length === 0 && (
                <option value="">No accounts connected</option>
              )}
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  @{acc.username}
                </option>
              ))}
            </select>
          </div>

          {/* Media type */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={labelStyle}>Media Type</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {MEDIA_TYPES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setMediaType(value as 'reel' | 'carousel' | 'image');
                    setFiles([]);
                  }}
                  style={{
                    flex: 1,
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                    border: '1px solid',
                    transition: 'all 0.12s ease',
                    backgroundColor: mediaType === value ? '#6366f1' : 'transparent',
                    borderColor: mediaType === value ? '#6366f1' : '#3f3f46',
                    color: mediaType === value ? '#fff' : '#71717a',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* File upload */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={labelStyle}>
              {mediaType === 'carousel' ? `Media Files (up to ${maxFiles})` : 'Media File'}
            </label>

            {/* Previews */}
            {files.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                {files.map((fp, idx) => (
                  <div key={idx} style={{ position: 'relative' }}>
                    {fp.file.type.startsWith('video/') ? (
                      <video
                        src={fp.previewUrl}
                        style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid #3f3f46' }}
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={fp.previewUrl}
                        alt={`Preview ${idx + 1}`}
                        style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid #3f3f46' }}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -6,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        backgroundColor: '#ef4444',
                        border: 'none',
                        color: '#fff',
                        fontSize: 10,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Upload area */}
            {files.length < maxFiles && (
              <div
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: '2px dashed #3f3f46',
                  borderRadius: 10,
                  padding: '20px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  color: '#71717a',
                  fontSize: 13,
                  transition: 'border-color 0.12s ease',
                }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.borderColor = '#6366f1')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.borderColor = '#3f3f46')}
              >
                <div style={{ fontSize: 24, marginBottom: 6 }}>↑</div>
                <div style={{ fontWeight: 500, color: '#a1a1aa' }}>
                  Click to upload {mediaType === 'carousel' ? 'images' : mediaType === 'reel' ? 'video' : 'image'}
                </div>
                <div style={{ fontSize: 11, marginTop: 4 }}>
                  {mediaType === 'reel'
                    ? 'MP4, MOV — video files'
                    : 'JPG, PNG, WebP — image files'}
                  {mediaType === 'carousel' && ` (${files.length}/${maxFiles} selected)`}
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple={mediaType === 'carousel'}
              accept={mediaType === 'reel' ? 'video/*' : 'image/*'}
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>

          {/* Caption */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={labelStyle}>Caption</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write your caption here…"
              rows={4}
              style={{
                ...inputStyle,
                resize: 'vertical',
                fontFamily: 'inherit',
                lineHeight: 1.5,
              }}
            />
          </div>

          {/* Date + Time */}
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={labelStyle}>Date</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                required
                style={inputStyle}
              />
            </div>
            <div style={{ width: 120, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={labelStyle}>Time</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                backgroundColor: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                color: '#f87171',
                fontSize: 13,
              }}
            >
              {error}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 500,
                background: 'transparent',
                border: '1px solid #3f3f46',
                color: '#a1a1aa',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                opacity: isLoading ? 0.5 : 1,
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              style={{
                padding: '8px 20px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                backgroundColor: isLoading ? '#4f46e5' : '#6366f1',
                border: 'none',
                color: '#fff',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                opacity: isLoading ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {isLoading && (
                <span
                  style={{
                    display: 'inline-block',
                    width: 12,
                    height: 12,
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: '#fff',
                    borderRadius: '50%',
                    animation: 'spin 0.7s linear infinite',
                  }}
                />
              )}
              {isLoading ? loadingLabel : 'Schedule Post'}
            </button>
          </div>
        </form>
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 500,
  color: '#a1a1aa',
  letterSpacing: '0.02em',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid #3f3f46',
  backgroundColor: '#09090b',
  color: '#f4f4f5',
  fontSize: 13,
  outline: 'none',
  boxSizing: 'border-box',
  colorScheme: 'dark',
};

const selectStyle: React.CSSProperties = {
  ...inputStyle,
  cursor: 'pointer',
  appearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 10px center',
  paddingRight: 32,
};
