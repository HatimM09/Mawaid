import React, { useId } from 'react'

const PCT_PALETTE = {
  0:   { base: '#ef4444', light: '#fca5a5', dark: '#7f1d1d' },
  25:  { base: '#f59e0b', light: '#fde68a', dark: '#78350f' },
  50:  { base: '#3b82f6', light: '#93c5fd', dark: '#1e3a8a' },
  75:  { base: '#22d3ee', light: '#a5f3fc', dark: '#164e63' },
  100: { base: '#10b981', light: '#6ee7b7', dark: '#064e3b' },
}

export const TIFFIN_3D_START_WEEK = '2026-12-14'
export const TIFFIN_3D_LAUNCH_DATE = '2026-12-12T00:00:00'

export const is3DTiffinLiveNow = () => {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview3d') === '1') {
    return true
  }
  return Date.now() >= new Date(TIFFIN_3D_LAUNCH_DATE).getTime()
}

export const is3DTiffinEnabledForWeek = (weekId) => {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview3d') === '1') {
    return true
  }
  if (!weekId) return false
  const norm = String(weekId).trim().split('T')[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(norm) && norm >= TIFFIN_3D_START_WEEK
}

export const getTiffinPalette = (pct) => {
  if (pct <= 0) return PCT_PALETTE[0]
  if (pct <= 25) return PCT_PALETTE[25]
  if (pct <= 50) return PCT_PALETTE[50]
  if (pct <= 75) return PCT_PALETTE[75]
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
            <stop offset="0%" stopColor="#5c4308" />
            <stop offset="18%" stopColor="#a98324" />
            <stop offset="36%" stopColor="#f5de8a" />
            <stop offset="52%" stopColor="#c5a059" />
            <stop offset="82%" stopColor="#846312" />
            <stop offset="100%" stopColor="#4a3505" />
          </linearGradient>
          <linearGradient id={`${uid}-brassVert`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f7e49c" />
            <stop offset="35%" stopColor="#c5a059" />
            <stop offset="78%" stopColor="#8a6818" />
            <stop offset="100%" stopColor="#4f3907" />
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
          fill="#111622"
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
          background: 'linear-gradient(90deg, rgba(197,160,89,0.10), rgba(17,22,34,0.04) 15%, rgba(17,22,34,0.04) 85%, rgba(197,160,89,0.10))',
        }}
      >
        {/* Left Brass Locking Bar */}
        <div
          aria-hidden="true"
          style={{
            width: 6,
            flexShrink: 0,
            borderRadius: 4,
            background: 'linear-gradient(90deg, #5c4308, #a98324 25%, #f5de8a 48%, #846312 85%, #4a3505)',
            boxShadow: '2px 0 8px rgba(0,0,0,0.35)',
            marginRight: 3,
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
                  border: `2px solid ${isPicked ? `${pal.base}cc` : '#c5a059'}`,
                  background: 'linear-gradient(90deg, #0d111a 0%, #171e2d 28%, #141a28 72%, #0a0e16 100%)',
                  boxShadow: 'inset 0 6px 14px rgba(0,0,0,0.55), 0 4px 14px rgba(0,0,0,0.28)',
                  overflow: 'hidden',
                  transition: 'border-color 0.25s ease',
                }}
              >
                {/* Live 3D Colored Fill Rising from Bottom */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: isPicked ? `${pct}%` : '0%',
                    background: `linear-gradient(90deg, ${pal.dark} 0%, ${pal.base} 24%, ${pal.light} 44%, ${pal.base} 66%, ${pal.dark} 100%)`,
                    opacity: 0.78,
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
                        height: 4,
                        background: `linear-gradient(180deg, rgba(255,255,255,0.55), ${pal.base})`,
                      }}
                    />
                  )}
                </div>

                {/* Specular Glass/Metallic Sheen Overlay */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(90deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.02) 18%, rgba(255,255,255,0.14) 32%, transparent 48%, rgba(0,0,0,0.20) 100%)',
                    pointerEvents: 'none',
                  }}
                />

                {/* Foreground Dish Name + Response Buttons */}
                <div style={{ position: 'relative', zIndex: 1, padding: '9px 7px 9px' }}>
                  {renderDishContent ? (
                    renderDishContent(d, idx, pal)
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 15, fontWeight: 800, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>
                        {d.name}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 800, color: '#fff', background: 'rgba(0,0,0,0.45)', padding: '3px 10px', borderRadius: 999 }}>
                        {d.displayLabel || `${pct}%`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Right Brass Locking Bar */}
        <div
          aria-hidden="true"
          style={{
            width: 6,
            flexShrink: 0,
            borderRadius: 4,
            background: 'linear-gradient(90deg, #5c4308, #a98324 25%, #f5de8a 48%, #846312 85%, #4a3505)',
            boxShadow: '-2px 0 8px rgba(0,0,0,0.35)',
            marginLeft: 3,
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
            <stop offset="0%" stopColor="#5c4308" />
            <stop offset="18%" stopColor="#a98324" />
            <stop offset="36%" stopColor="#f5de8a" />
            <stop offset="52%" stopColor="#c5a059" />
            <stop offset="82%" stopColor="#846312" />
            <stop offset="100%" stopColor="#4a3505" />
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
