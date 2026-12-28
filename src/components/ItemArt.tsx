import type { ArtVariant } from '../types';

interface ItemArtProps {
  variant: ArtVariant;
  tone: 'spruce' | 'slate' | 'stone' | 'amber' | 'rose' | 'cobalt';
  className?: string;
}

const TONE_PALETTE: Record<
  ItemArtProps['tone'],
  { bg: string; accent: string; soft: string; stroke: string }
> = {
  spruce: { bg: '#EDF2F0', accent: '#1D4D42', soft: '#C8D9D3', stroke: '#14382F' },
  slate: { bg: '#EFF1F3', accent: '#334155', soft: '#CBD5E1', stroke: '#1E293B' },
  stone: { bg: '#F2F1EC', accent: '#6B665A', soft: '#DCD9CF', stroke: '#3F3C35' },
  amber: { bg: '#F6F1E7', accent: '#9A6324', soft: '#E5D3B3', stroke: '#5C3B14' },
  rose: { bg: '#F6EEEE', accent: '#8F3F49', soft: '#E3C9CC', stroke: '#5E272E' },
  cobalt: { bg: '#EDF1F6', accent: '#2C4E73', soft: '#C5D5E6', stroke: '#1D3550' },
};

export function ItemArt({ variant, tone, className = 'w-full h-full' }: ItemArtProps) {
  const p = TONE_PALETTE[tone];

  return (
    <div
      className={`relative overflow-hidden select-none flex items-center justify-center ${className}`}
      style={{ backgroundColor: p.bg }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 160 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        {/* Subtle studio tabletop horizon */}
        <line x1="16" y1="96" x2="144" y2="96" stroke={p.soft} strokeWidth="1.2" />

        {variant === 'plates' && (
          <g>
            <ellipse cx="80" cy="84" rx="44" ry="12" fill={p.soft} opacity="0.7" />
            <ellipse cx="80" cy="76" rx="42" ry="12" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.6" />
            <ellipse cx="80" cy="68" rx="40" ry="11.5" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.6" />
            <ellipse cx="80" cy="60" rx="38" ry="11" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <ellipse cx="80" cy="59" rx="25" ry="6.5" fill="none" stroke={p.soft} strokeWidth="1.2" />
            <circle cx="64" cy="58" r="1.2" fill={p.accent} opacity="0.5" />
            <circle cx="96" cy="61" r="1" fill={p.accent} opacity="0.45" />
            <circle cx="81" cy="56" r="1" fill={p.accent} opacity="0.4" />
          </g>
        )}

        {variant === 'napkins' && (
          <g>
            <rect x="44" y="42" width="60" height="44" rx="2" fill={p.soft} transform="rotate(-6 74 64)" />
            <rect x="52" y="38" width="62" height="46" rx="2" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.5" />
            <line x1="52" y1="54" x2="114" y2="54" stroke={p.soft} strokeWidth="1.4" />
            <path d="M52 72 L114 72" stroke={p.accent} strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
            <rect x="74" y="54" width="18" height="30" fill={p.accent} opacity="0.12" />
          </g>
        )}

        {variant === 'cups' && (
          <g>
            <path d="M46 38 L52 90 C52 93 72 93 72 90 L78 38 Z" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.5" />
            <ellipse cx="62" cy="38" rx="16" ry="4" fill={p.soft} stroke={p.accent} strokeWidth="1.4" />
            <path d="M84 44 L89 90 C89 93 109 93 109 90 L114 44 Z" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <ellipse cx="99" cy="44" rx="15" ry="3.8" fill={p.bg} stroke={p.stroke} strokeWidth="1.5" />
            <line x1="93" y1="52" x2="95" y2="85" stroke={p.soft} strokeWidth="1.6" />
            <line x1="100" y1="52" x2="100" y2="86" stroke={p.soft} strokeWidth="1.6" />
            <line x1="106" y1="52" x2="104" y2="85" stroke={p.soft} strokeWidth="1.6" />
          </g>
        )}

        {variant === 'cutlery' && (
          <g stroke={p.stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M58 30 V54 C58 59 66 59 66 54 V30" fill="none" />
            <line x1="62" y1="30" x2="62" y2="90" />
            <path d="M80 30 C86 38 86 52 80 56 V90" fill={p.soft} />
            <ellipse cx="102" cy="41" rx="8" ry="12" fill={p.soft} />
            <line x1="102" y1="53" x2="102" y2="90" />
          </g>
        )}

        {variant === 'platter' && (
          <g>
            <rect x="28" y="60" width="104" height="24" rx="12" fill={p.soft} stroke={p.stroke} strokeWidth="1.6" />
            <rect x="44" y="42" width="72" height="16" rx="8" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.5" />
            <circle cx="118" cy="72" r="4" fill={p.bg} stroke={p.stroke} strokeWidth="1.4" />
            <line x1="40" y1="69" x2="94" y2="69" stroke={p.accent} strokeWidth="1.1" opacity="0.45" />
            <line x1="48" y1="76" x2="88" y2="76" stroke={p.accent} strokeWidth="1.1" opacity="0.35" />
          </g>
        )}

        {variant === 'olives' && (
          <g>
            <path d="M40 60 C40 84 56 92 80 92 C104 92 120 84 120 60 Z" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <ellipse cx="80" cy="60" rx="40" ry="9" fill={p.bg} stroke={p.stroke} strokeWidth="1.5" />
            <ellipse cx="64" cy="56" rx="9" ry="7" fill={p.accent} />
            <ellipse cx="82" cy="53" rx="9.5" ry="7.2" fill={p.accent} opacity="0.88" />
            <ellipse cx="97" cy="58" rx="8.5" ry="6.5" fill={p.accent} opacity="0.95" />
            <ellipse cx="73" cy="61" rx="8" ry="6" fill={p.soft} stroke={p.accent} strokeWidth="1.2" />
            <circle cx="61" cy="54" r="1.5" fill="#FFFFFF" opacity="0.7" />
            <circle cx="80" cy="51" r="1.6" fill="#FFFFFF" opacity="0.7" />
            <line x1="94" y1="42" x2="112" y2="54" stroke={p.stroke} strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}

        {variant === 'cheese' && (
          <g>
            <polygon points="34,76 86,44 126,64 74,90" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="34,76 74,90 74,78 34,64" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="74,90 126,64 126,52 74,78" fill={p.accent} opacity="0.28" stroke={p.stroke} strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="34,64 86,32 126,52 74,78" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="72" cy="56" r="4" fill={p.soft} />
            <circle cx="96" cy="52" r="2.8" fill={p.soft} />
            <circle cx="58" cy="64" r="2.4" fill={p.soft} />
          </g>
        )}

        {variant === 'dip' && (
          <g>
            <ellipse cx="80" cy="70" rx="38" ry="20" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <ellipse cx="80" cy="64" rx="34" ry="15" fill={p.soft} />
            <path d="M58 63 C66 56 88 70 100 60" stroke={p.accent} strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <circle cx="74" cy="61" r="2" fill={p.accent} />
            <circle cx="88" cy="66" r="1.8" fill={p.accent} />
            <rect x="108" y="34" width="6" height="32" rx="3" fill={p.accent} transform="rotate(24 111 50)" opacity="0.85" />
            <rect x="98" y="32" width="5" height="30" rx="2.5" fill={p.accent} transform="rotate(10 100 47)" opacity="0.55" />
          </g>
        )}

        {variant === 'crackers' && (
          <g>
            <rect x="40" y="38" width="44" height="48" rx="4" fill={p.soft} stroke={p.accent} strokeWidth="1.4" transform="rotate(-10 62 62)" />
            <rect x="64" y="34" width="46" height="52" rx="4" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" transform="rotate(6 87 60)" />
            {[
              [78, 48],
              [92, 46],
              [76, 62],
              [90, 60],
              [82, 74],
              [96, 72],
            ].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy} r="1.6" fill={p.accent} opacity="0.7" />
            ))}
          </g>
        )}

        {variant === 'pastries' && (
          <g>
            <ellipse cx="80" cy="84" rx="46" ry="10" fill={p.soft} opacity="0.75" />
            <path d="M40 78 C42 52 60 44 80 44 C100 44 118 52 120 78 Z" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <path d="M52 78 C55 58 67 50 80 50 C93 50 105 58 108 78" fill="none" stroke={p.accent} strokeWidth="1.4" />
            <path d="M62 46 Q80 62 98 46" fill="none" stroke={p.accent} strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="80" cy="40" r="4" fill={p.accent} />
          </g>
        )}

        {variant === 'fruit' && (
          <g>
            <circle cx="62" cy="64" r="21" fill={p.accent} opacity="0.88" />
            <circle cx="62" cy="64" r="17" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
            <circle cx="96" cy="56" r="17" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" />
            <line x1="96" y1="39" x2="96" y2="73" stroke={p.accent} strokeWidth="1.1" />
            <line x1="79" y1="56" x2="113" y2="56" stroke={p.accent} strokeWidth="1.1" />
            <circle cx="84" cy="79" r="7" fill={p.stroke} />
            <circle cx="96" cy="81" r="6" fill={p.accent} />
            <circle cx="72" cy="82" r="5.5" fill={p.stroke} opacity="0.85" />
          </g>
        )}

        {variant === 'popcorn' && (
          <g>
            <polygon points="52,52 108,52 100,92 60,92" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="68" y1="52" x2="71" y2="92" stroke={p.accent} strokeWidth="4" opacity="0.25" />
            <line x1="88" y1="52" x2="86" y2="92" stroke={p.accent} strokeWidth="4" opacity="0.25" />
            <circle cx="62" cy="46" r="9" fill={p.soft} stroke={p.stroke} strokeWidth="1.4" />
            <circle cx="78" cy="40" r="11" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.4" />
            <circle cx="95" cy="46" r="9.5" fill={p.soft} stroke={p.stroke} strokeWidth="1.4" />
            <circle cx="72" cy="48" r="7" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.2" />
            <circle cx="86" cy="49" r="7.5" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.2" />
          </g>
        )}

        {(variant === 'sparkling' || variant === 'mocktail') && (
          <g>
            <rect x="48" y="34" width="28" height="58" rx="5" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <rect x="48" y="50" width="28" height="22" fill={p.accent} opacity="0.85" />
            <line x1="51" y1="34" x2="73" y2="34" stroke={p.stroke} strokeWidth="2.4" />
            <rect x="84" y="42" width="28" height="50" rx="5" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" />
            <circle cx="98" cy="67" r="7" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.3" />
            <circle cx="62" cy="24" r="2" fill={p.accent} opacity="0.55" />
            <circle cx="70" cy="18" r="1.6" fill={p.accent} opacity="0.4" />
          </g>
        )}

        {(variant === 'citrus-mixer' || variant === 'wine') && (
          <g>
            <path d="M56 26 H66 V44 L76 58 V92 H46 V58 L56 44 Z" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <rect x="46" y="64" width="30" height="16" fill={p.accent} opacity="0.88" />
            <rect x="55" y="22" width="12" height="5" rx="1" fill={p.stroke} />
            <path d="M92 34 H100 V50 L108 62 V92 H84 V62 L92 50 Z" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="84" y="70" width="24" height="12" fill="#FFFFFF" stroke={p.accent} strokeWidth="1" />
          </g>
        )}

        {variant === 'coffee' && (
          <g>
            <rect x="44" y="38" width="72" height="54" rx="4" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <path d="M62 38 C62 24 98 24 98 38" fill="none" stroke={p.stroke} strokeWidth="2.4" />
            <rect x="56" y="50" width="48" height="20" fill={p.soft} />
            <circle cx="80" cy="81" r="4" fill={p.accent} />
            <line x1="66" y1="60" x2="94" y2="60" stroke={p.stroke} strokeWidth="1.6" />
          </g>
        )}

        {variant === 'ice' && (
          <g>
            <rect x="44" y="54" width="28" height="28" rx="4" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.5" transform="rotate(-12 58 68)" />
            <rect x="74" y="42" width="32" height="32" rx="4" fill={p.soft} stroke={p.accent} strokeWidth="1.5" transform="rotate(8 90 58)" />
            <rect x="64" y="64" width="26" height="26" rx="4" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.5" opacity="0.95" transform="rotate(15 77 77)" />
          </g>
        )}

        {variant === 'lights' && (
          <g>
            <path d="M16 32 Q80 68 144 32" fill="none" stroke={p.stroke} strokeWidth="1.6" />
            {[
              [34, 42],
              [57, 49],
              [80, 52],
              [103, 49],
              [126, 42],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <line x1={cx} y1={cy - 4} x2={cx} y2={cy + 4} stroke={p.stroke} strokeWidth="1.6" />
                <circle cx={cx} cy={cy + 14} r="10" fill={p.soft} opacity="0.45" />
                <circle cx={cx} cy={cy + 14} r="6.5" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.5" />
                <circle cx={cx} cy={cy + 14} r="2.2" fill={p.accent} />
              </g>
            ))}
          </g>
        )}

        {variant === 'candles' && (
          <g>
            <rect x="48" y="46" width="12" height="44" rx="2" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.5" />
            <rect x="74" y="34" width="12" height="56" rx="2" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" />
            <rect x="100" y="52" width="12" height="38" rx="2" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.5" />
            <path d="M54 34 Q58 40 54 44 Q50 40 54 34 Z" fill={p.accent} />
            <path d="M80 22 Q84 28 80 32 Q76 28 80 22 Z" fill={p.accent} />
            <path d="M106 40 Q110 46 106 50 Q102 46 106 40 Z" fill={p.accent} />
            <line x1="40" y1="90" x2="120" y2="90" stroke={p.stroke} strokeWidth="1.8" />
          </g>
        )}

        {variant === 'runner' && (
          <g>
            <path d="M30 48 Q80 42 130 48 L122 86 Q80 80 38 86 Z" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" />
            <path d="M40 54 Q80 49 120 54" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
            <path d="M44 66 Q80 61 116 66" fill="none" stroke={p.accent} strokeWidth="1.2" opacity="0.55" />
            <path d="M48 78 Q80 73 112 78" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
          </g>
        )}

        {variant === 'flowers' && (
          <g>
            <path d="M68 64 L64 92 H96 L92 64 Z" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="80" y1="64" x2="80" y2="30" stroke={p.accent} strokeWidth="1.6" />
            <line x1="80" y1="64" x2="58" y2="36" stroke={p.accent} strokeWidth="1.4" />
            <line x1="80" y1="64" x2="102" y2="38" stroke={p.accent} strokeWidth="1.4" />
            <ellipse cx="64" cy="46" rx="8" ry="4" fill={p.soft} stroke={p.accent} strokeWidth="1.2" transform="rotate(-30 64 46)" />
            <ellipse cx="96" cy="48" rx="8" ry="4" fill={p.soft} stroke={p.accent} strokeWidth="1.2" transform="rotate(30 96 48)" />
            <circle cx="80" cy="28" r="8" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.4" />
            <circle cx="58" cy="34" r="6" fill={p.soft} stroke={p.accent} strokeWidth="1.3" />
            <circle cx="102" cy="36" r="6.5" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.3" />
          </g>
        )}

        {variant === 'garland' && (
          <g>
            <path d="M18 32 Q80 56 142 32" fill="none" stroke={p.stroke} strokeWidth="1.4" />
            <polygon points="32,38 50,43 38,66" fill={p.accent} opacity="0.88" />
            <polygon points="56,44 74,47 64,71" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.4" />
            <polygon points="82,47 100,45 92,70" fill={p.soft} stroke={p.accent} strokeWidth="1.3" />
            <polygon points="108,42 126,38 120,64" fill={p.accent} opacity="0.72" />
          </g>
        )}

        {(variant === 'cards' || variant === 'menu-cards') && (
          <g>
            <rect x="44" y="34" width="54" height="58" rx="4" fill={p.soft} stroke={p.accent} strokeWidth="1.4" transform="rotate(-8 71 63)" />
            <rect x="60" y="30" width="54" height="60" rx="4" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" transform="rotate(4 87 60)" />
            <line x1="72" y1="48" x2="100" y2="46" stroke={p.stroke} strokeWidth="1.6" />
            <line x1="73" y1="58" x2="102" y2="56" stroke={p.accent} strokeWidth="1.2" opacity="0.6" />
            <line x1="74" y1="66" x2="96" y2="64" stroke={p.accent} strokeWidth="1.2" opacity="0.45" />
          </g>
        )}

        {variant === 'blanket' && (
          <g>
            <rect x="38" y="42" width="84" height="44" rx="5" fill={p.soft} stroke={p.stroke} strokeWidth="1.6" />
            <rect x="38" y="54" width="84" height="10" fill={p.accent} opacity="0.82" />
            <rect x="38" y="72" width="84" height="6" fill="#FFFFFF" opacity="0.7" />
            <line x1="38" y1="48" x2="28" y2="48" stroke={p.stroke} strokeWidth="1.4" />
            <line x1="38" y1="60" x2="28" y2="60" stroke={p.stroke} strokeWidth="1.4" />
            <line x1="38" y1="74" x2="28" y2="74" stroke={p.stroke} strokeWidth="1.4" />
            <line x1="122" y1="48" x2="132" y2="48" stroke={p.stroke} strokeWidth="1.4" />
            <line x1="122" y1="60" x2="132" y2="60" stroke={p.stroke} strokeWidth="1.4" />
            <line x1="122" y1="74" x2="132" y2="74" stroke={p.stroke} strokeWidth="1.4" />
          </g>
        )}

        {variant === 'coasters' && (
          <g>
            <ellipse cx="80" cy="80" rx="34" ry="9" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" />
            <ellipse cx="80" cy="70" rx="34" ry="9" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.5" />
            <ellipse cx="80" cy="60" rx="34" ry="9" fill={p.soft} stroke={p.accent} strokeWidth="1.5" />
            <ellipse cx="80" cy="59" rx="22" ry="5" fill="none" stroke={p.stroke} strokeWidth="1.1" opacity="0.55" />
          </g>
        )}

        {variant === 'favors' && (
          <g>
            <rect x="42" y="42" width="32" height="48" rx="4" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.6" />
            <rect x="40" y="38" width="36" height="9" rx="2" fill={p.soft} stroke={p.stroke} strokeWidth="1.5" />
            <rect x="48" y="57" width="20" height="16" fill={p.accent} opacity="0.18" />
            <rect x="86" y="48" width="32" height="42" rx="4" fill={p.soft} stroke={p.stroke} strokeWidth="1.6" />
            <rect x="84" y="44" width="36" height="9" rx="2" fill="#FFFFFF" stroke={p.stroke} strokeWidth="1.5" />
            <line x1="94" y1="68" x2="110" y2="68" stroke={p.accent} strokeWidth="1.6" />
          </g>
        )}

        {variant === 'canopy' && (
          <g>
            <polygon points="26,54 80,24 134,54" fill={p.soft} stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="80" y1="24" x2="80" y2="54" stroke={p.accent} strokeWidth="1.2" opacity="0.55" />
            <line x1="34" y1="54" x2="34" y2="94" stroke={p.stroke} strokeWidth="1.8" />
            <line x1="126" y1="54" x2="126" y2="94" stroke={p.stroke} strokeWidth="1.8" />
            <line x1="26" y1="54" x2="134" y2="54" stroke={p.accent} strokeWidth="2.4" />
            <rect x="29" y="88" width="10" height="8" rx="1" fill={p.accent} opacity="0.7" />
            <rect x="121" y="88" width="10" height="8" rx="1" fill={p.accent} opacity="0.7" />
          </g>
        )}

        {variant === 'chairs' && (
          <g stroke={p.stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="38" y="34" width="32" height="24" rx="2" fill="#FFFFFF" />
            <line x1="42" y1="38" x2="66" y2="54" stroke={p.accent} strokeWidth="1.3" />
            <line x1="66" y1="38" x2="42" y2="54" stroke={p.accent} strokeWidth="1.3" />
            <line x1="36" y1="62" x2="72" y2="62" strokeWidth="2.2" />
            <line x1="40" y1="58" x2="36" y2="94" />
            <line x1="68" y1="58" x2="72" y2="94" />
            <rect x="90" y="34" width="32" height="24" rx="2" fill={p.soft} />
            <line x1="94" y1="38" x2="118" y2="54" stroke={p.accent} strokeWidth="1.3" />
            <line x1="118" y1="38" x2="94" y2="54" stroke={p.accent} strokeWidth="1.3" />
            <line x1="88" y1="62" x2="124" y2="62" strokeWidth="2.2" />
            <line x1="92" y1="58" x2="88" y2="94" />
            <line x1="120" y1="58" x2="124" y2="94" />
          </g>
        )}

        {variant === 'cape' && (
          <g>
            <path d="M58 32 C68 42 92 42 102 32 L120 88 Q80 96 40 88 Z" fill={p.soft} stroke={p.stroke} strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="80,48 85,60 98,60 87,68 91,80 80,72 69,80 73,68 62,60 75,60" fill={p.accent} opacity="0.88" />
          </g>
        )}

        {(variant === 'balloons' || variant === 'polaroid' || variant === 'towels' || variant === 'speakers') && (
          <g>
            <circle cx="80" cy="56" r="24" fill={p.soft} stroke={p.stroke} strokeWidth="1.6" />
            <circle cx="80" cy="56" r="10" fill="#FFFFFF" stroke={p.accent} strokeWidth="1.5" />
          </g>
        )}
      </svg>
    </div>
  );
}
