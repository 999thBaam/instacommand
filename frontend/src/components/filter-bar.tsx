'use client';

interface FilterBarProps {
  mediaType: string;
  sort: string;
  onMediaTypeChange: (v: string) => void;
  onSortChange: (v: string) => void;
}

const MEDIA_TYPES = [
  { value: '', label: 'All' },
  { value: 'reel', label: 'Reels' },
  { value: 'carousel', label: 'Carousels' },
  { value: 'image', label: 'Images' },
];

const SORT_OPTIONS = [
  { value: 'recent', label: 'Recent' },
  { value: 'virality', label: 'Top Virality' },
  { value: 'trending', label: 'Trending Now' },
];

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '5px 14px',
        borderRadius: 20,
        fontSize: 13,
        fontWeight: active ? 600 : 400,
        cursor: 'pointer',
        border: active ? '1px solid transparent' : '1px solid #3f3f46',
        background: active ? '#fff' : 'transparent',
        color: active ? '#09090b' : '#a1a1aa',
        transition: 'all 0.15s ease',
        outline: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  );
}

export function FilterBar({ mediaType, sort, onMediaTypeChange, onSortChange }: FilterBarProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
      }}
    >
      {/* Type chips */}
      <div style={{ display: 'flex', gap: 6 }}>
        {MEDIA_TYPES.map((t) => (
          <Chip
            key={t.value}
            active={mediaType === t.value}
            onClick={() => onMediaTypeChange(t.value)}
          >
            {t.label}
          </Chip>
        ))}
      </div>

      {/* Divider */}
      <div
        style={{
          width: 1,
          height: 20,
          background: '#3f3f46',
          margin: '0 4px',
        }}
      />

      {/* Sort chips */}
      <div style={{ display: 'flex', gap: 6 }}>
        {SORT_OPTIONS.map((s) => (
          <Chip
            key={s.value}
            active={sort === s.value}
            onClick={() => onSortChange(s.value)}
          >
            {s.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}
