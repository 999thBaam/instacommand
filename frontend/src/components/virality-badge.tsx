'use client';

interface ViralityBadgeProps {
  score: number;
  size?: 'sm' | 'md';
}

export function ViralityBadge({ score, size = 'md' }: ViralityBadgeProps) {
  let bg: string;
  let border: string;
  let text: string;
  let label: string;

  if (score > 80) {
    bg = 'rgba(239,68,68,0.12)';
    border = 'rgba(239,68,68,0.4)';
    text = '#f87171';
    label = 'Viral';
  } else if (score > 60) {
    bg = 'rgba(245,158,11,0.12)';
    border = 'rgba(245,158,11,0.4)';
    text = '#fbbf24';
    label = 'Hot';
  } else if (score > 40) {
    bg = 'rgba(99,102,241,0.12)';
    border = 'rgba(99,102,241,0.4)';
    text = '#818cf8';
    label = 'Rising';
  } else {
    bg = 'rgba(113,113,122,0.12)';
    border = 'rgba(113,113,122,0.3)';
    text = '#a1a1aa';
    label = 'Low';
  }

  const px = size === 'sm' ? '6px 8px' : '4px 10px';
  const fontSize = size === 'sm' ? '10px' : '11px';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: bg,
        border: `1px solid ${border}`,
        borderRadius: 6,
        padding: px,
        fontSize,
        fontWeight: 600,
        color: text,
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap',
      }}
    >
      {score}
      <span style={{ fontWeight: 400, opacity: 0.75 }}>{label}</span>
    </span>
  );
}
