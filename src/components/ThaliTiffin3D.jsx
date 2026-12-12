import React, { useId } from 'react'

const PCT_PALETTE = {
  0:          { base: '#e11d48', light: '#fda4af', dark: '#fb7185', fill: '#fecdd3', bg: '#fff1f2', border: '#fb7185', text: '#881337' },
  25:         { base: '#d97706', light: '#fcd34d', dark: '#f59e0b', fill: '#fde68a', bg: '#fffbeb', border: '#f59e0b', text: '#78350f' },
  50:         { base: '#0284c7', light: '#7dd3fc', dark: '#38bdf8', fill: '#bae6fd', bg: '#f0f9ff', border: '#38bdf8', text: '#0c4a6e' },
  75:         { base: '#0d9488', light: '#5eead4', dark: '#2dd4bf', fill: '#99f6e4', bg: '#f0fdfa', border: '#2dd4bf', text: '#134e4a' },
  100:        { base: '#059669', light: '#86efac', dark: '#34d399', fill: '#bbf7d0', bg: '#ecfdf5', border: '#34d399', text: '#064e3b' },
  count:      { base: '#4f46e5', light: '#a5b4fc', dark: '#818cf8', fill: '#c7d2fe', bg: '#e0e7ff', border: '#818cf8', text: '#1e1b4b' },
  percentage: { base: '#059669', light: '#86efac', dark: '#34d399', fill: '#bbf7d0', bg: '#dcfce7', border: '#34d399', text: '#064e3b' },
}

export const TIFFIN_3D_START_WEEK = '2026-12-07'
export const TIFFIN_3D_LAUNCH_DATE = '2026-12-12T00:00:00'

export const is3DTiffinLiveNow = () => {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview3d') === '1') {
    return true
  }
  return Date.now() >= new Date(TIFFIN_3D_LAUNCH_DATE).getTime()
}

export const is3DTiffinEnabledForWeek = (weekId) => {
  if (is3DTiffinLiveNow()) return true
  if (!weekId) return false
  const norm = String(weekId).trim().split('T')[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(norm) && norm >= TIFFIN_3D_START_WEEK
}

export const getTiffinPalette = (pct) => {
  if (typeof pct === 'string' && PCT_PALETTE[pct]) return PCT_PALETTE[pct]
  const n = Number(pct)
  if (n <= 0) return PCT_PALETTE[0]
  if (n <= 25) return PCT_PALETTE[25]
  if (n <= 50) return PCT_PALETTE[50]
  if (n <= 75) return PCT_PALETTE[75]
  return PCT_PALETTE[100]
}

/**
 * Full-card 3D brass/champagne-gold tiffin.
 * Each dish compartment acts as the card background with a live 3D colored
 * portion fill behind the dish name and interactive response controls.
 */
export default function ThaliTiffin3D({
  dishes = [],
  renderDishContent,
  logoHref = '/al-mawaid.svg',
  maxWidth = 420,
}) {
  const uid = useId().replace(/:/g, '')

  return (
    <div style={{ width: '100%', maxWidth, margin: '0 auto' }}>
      {/* Top 3D Brass Handle + Logo Medallion + Domed Lid */}
      <svg
        viewBox="0 0 360 112"
        aria-hidden="true"
        style={{ width: '100%', height: 'auto', display: 'block', marginBottom: -2 }}
      >
        <defs>
          <linearGradient id={`${uid}-brassCyl`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8b734b" />
            <stop offset="18%" stopColor="#c9b084" />
            <stop offset="40%" stopColor="#f4ebd9" />
            <stop offset="58%" stopColor="#d6c096" />
            <stop offset="82%" stopColor="#9a8054" />
            <stop offset="100%" stopColor="#6b5634" />
          </linearGradient>
          <linearGradient id={`${uid}-brassVert`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f4ebd9" />
            <stop offset="45%" stopColor="#d6c096" />
            <stop offset="85%" stopColor="#c9b084" />
            <stop offset="100%" stopColor="#6b5634" />
          </linearGradient>
          <filter id={`${uid}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Arch Handle */}
        <path
          d="M118 88 V34 Q118 12 142 12 H218 Q242 12 242 34 V88"
          fill="none"
          stroke={`url(#${uid}-brassCyl)`}
          strokeWidth={11}
          strokeLinecap="round"
        />
        {/* Handle Logo Medallion */}
        <circle
          cx={180}
          cy={46}
          r={28}
          fill="#fdfaf3"
          stroke={`url(#${uid}-brassVert)`}
          strokeWidth={3.5}
          filter={`url(#${uid}-shadow)`}
        />
        <image
          href={logoHref}
          x={157}
          y={23}
          width={46}
          height={46}
          preserveAspectRatio="xMidYMid meet"
        />

        {/* Domed Lid */}
        <path d="M22 94 Q22 72 48 72 H312 Q338 72 338 94 Z" fill={`url(#${uid}-brassCyl)`} />
        <rect
          x={12}
          y={88}
          width={336}
          height={22}
          rx={8}
          fill={`url(#${uid}-brassVert)`}
          filter={`url(#${uid}-shadow)`}
        />
        <line x1={26} y1={91} x2={334} y2={91} stroke="#fff7d6" strokeOpacity={0.55} strokeWidth={1.5} />
      </svg>

      {/* Tiffin Body: Left & Right Brass Side Bars + Stacked 3D Dish Compartments */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'stretch',
          padding: '6px 0',
          background: 'rgba(255,255,255,0.06)',
          borderRadius: 4,
        }}
      >
        {/* Left Champagne-Satin Locking Bar */}
        <div
          aria-hidden="true"
          style={{
            width: 6,
            flexShrink: 0,
            borderRadius: 4,
            background: 'linear-gradient(90deg, #8b734b, #c9b084 24%, #f4ebd9 50%, #9a8054 78%, #6b5634)',
            boxShadow: '2px 0 8px rgba(0,0,0,0.25)',
            marginRight: 4,
          }}
        />

        {/* Dish Compartments */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {dishes.map((d, idx) => {
            const pct = Math.max(0, Math.min(100, Number(d.percent) || 0))
            const isPicked = d.picked !== false
            const pal = d.fillColorKey !== undefined ? getTiffinPalette(d.fillColorKey) : getTiffinPalette(pct)

            return (
              <div
                key={`${d.name}-${idx}`}
                style={{
                  position: 'relative',
                  borderRadius: 14,
                  border: `1.5px solid ${isPicked ? pal.border : '#d6c39c'}`,
                  background: isPicked ? pal.bg : '#f9f5ec',
                  boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.12)',
                  overflow: 'hidden',
                  transition: 'border-color 0.25s ease, background 0.25s ease',
                }}
              >
                {/* Live 3D Pastel Fill Rising from Bottom */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: isPicked ? `${pct}%` : '0%',
                    background: `linear-gradient(135deg, ${pal.fill} 0%, ${pal.bg} 100%)`,
                    opacity: 0.92,
                    transition: 'height 0.5s cubic-bezier(0.22, 1, 0.36, 1), background 0.25s ease',
                    pointerEvents: 'none',
                  }}
                >
                  {/* 3D Meniscus Highlight Edge at Top of Fill */}
                  {isPicked && pct > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 3,
                        background: pal.border,
                      }}
                    />
                  )}
                </div>

                {/* Soft Specular Sheen Overlay */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(90deg, rgba(255,255,255,0.32) 0%, transparent 25%, rgba(255,255,255,0.22) 45%, transparent 72%, rgba(0,0,0,0.04) 100%)',
                    pointerEvents: 'none',
                  }}
                />

                {/* Foreground Dish Name + Response Buttons */}
                <div style={{ position: 'relative', zIndex: 1, padding: '9px 7px 9px' }}>
                  {renderDishContent ? (
                    renderDishContent(d, idx, pal)
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 15, fontWeight: 800, color: pal.text }}>
                        {d.name}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 800, color: '#ffffff', background: pal.base, padding: '3px 10px', borderRadius: 999 }}>
                        {d.displayLabel || `${pct}%`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Right Champagne-Satin Locking Bar */}
        <div
          aria-hidden="true"
          style={{
            width: 6,
            flexShrink: 0,
            borderRadius: 4,
            background: 'linear-gradient(90deg, #8b734b, #c9b084 24%, #f4ebd9 50%, #9a8054 78%, #6b5634)',
            boxShadow: '-2px 0 8px rgba(0,0,0,0.25)',
            marginLeft: 4,
          }}
        />
      </div>

      {/* Bottom 3D Brass Pedestal Base */}
      <svg
        viewBox="0 0 360 36"
        aria-hidden="true"
        style={{ width: '100%', height: 'auto', display: 'block', marginTop: -2 }}
      >
        <defs>
          <linearGradient id={`${uid}-baseCyl`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8b734b" />
            <stop offset="18%" stopColor="#c9b084" />
            <stop offset="40%" stopColor="#f4ebd9" />
            <stop offset="58%" stopColor="#d6c096" />
            <stop offset="82%" stopColor="#9a8054" />
            <stop offset="100%" stopColor="#6b5634" />
          </linearGradient>
          <radialGradient id={`${uid}-floor`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={180} cy={28} rx={155} ry={7} fill={`url(#${uid}-floor)`} />
        <rect x={16} y={2} width={328} height={9} rx={4} fill={`url(#${uid}-baseCyl)`} />
        <rect x={6} y={9} width={348} height={18} rx={9} fill={`url(#${uid}-baseCyl)`} />
      </svg>
    </div>
  )
}
