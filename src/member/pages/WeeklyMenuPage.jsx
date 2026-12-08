import React, { useState, useEffect, useMemo } from 'react'
import { SunMedium, MoonStar, CalendarDays, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/firebaseClient'
import { useWeeklyMenu } from '../../common/useWeeklyMenu'
import { useAuth, useTheme } from '../../admin/context'
import { getCalendarWeekDate, addWeeks } from '../../common/utils'
import { getDishSnapshot } from '../../hooks/useSurvey'
import { WeeklyMenuSkeleton } from '../../common/Skeleton'
import { DAYS, getTodayKey } from '../constants'
import { fetchUserSurveyRow } from '../../lib/surveyRows'
import ThaliTiffin3D, { is3DTiffinEnabledForWeek, is3DTiffinLiveNow } from '../../components/ThaliTiffin3D'

const getMenuHighlightMeal = (now = new Date()) => (now.getHours() >= 15 ? 'dinner' : 'lunch')

const formatWeekSpan = (weekStart) => {
  try {
    const d = new Date(weekStart + 'T00:00:00')
    const end = new Date(d)
    end.setDate(end.getDate() + 5)
    return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
  } catch {
    return weekStart
  }
}

export default function WeeklyMenuPage() {
  const t = useTheme()
  const calendarWeekId = getCalendarWeekDate()
  const nextWeekId = addWeeks(calendarWeekId, 1)

  const [selectedWeekId, setSelectedWeekId] = useState(calendarWeekId)
  const weeklyMenu = useWeeklyMenu(selectedWeekId)
  const todayKey = getTodayKey()
  const [selectedDay, setSelectedDay] = useState(() => (DAYS.includes(todayKey) ? todayKey : 'monday'))
  const [liveMeal, setLiveMeal] = useState(() => getMenuHighlightMeal())
  const [activeMeal, setActiveMeal] = useState(() => getMenuHighlightMeal())
  const [isDesktop, setIsDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 720 : false))
  const { user } = useAuth()
  const [userSurvey, setUserSurvey] = useState(null)
  const [swapNotice, setSwapNotice] = useState(null)

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 720)
    window.addEventListener('resize', onResize)
    const timer = setInterval(() => setLiveMeal(getMenuHighlightMeal()), 60000)
    return () => {
      window.removeEventListener('resize', onResize)
      clearInterval(timer)
    }
  }, [])

  const weekOptions = useMemo(() => [
    { id: calendarWeekId, label: 'This Week' },
    { id: nextWeekId, label: 'Next Week' },
  ], [calendarWeekId, nextWeekId])

  const hasCurrentDishes = useMemo(() => {
    if (!weeklyMenu) return false
    return DAYS.some(d => (weeklyMenu[d]?.lunch?.length || 0) > 0 || (weeklyMenu[d]?.dinner?.length || 0) > 0)
  }, [weeklyMenu])

  useEffect(() => {
    let active = true
    const fetchSurvey = async () => {
      if (!user?.id) return
      const { data: normal } = await fetchUserSurveyRow(user.id, selectedWeekId)
      if (active) setUserSurvey(normal || null)
    }
    const fetchSwapNotice = async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', `menu_swap_notice_${selectedWeekId}`)
        .maybeSingle()
      if (active && data?.value) {
        try { setSwapNotice(JSON.parse(data.value)) } catch { setSwapNotice(null) }
      } else if (active) {
        setSwapNotice(null)
      }
    }
    fetchSurvey()
    fetchSwapNotice()
    return () => { active = false }
  }, [user?.id, selectedWeekId])

  const getMealStatus = (day, meal) => {
    if (!userSurvey) return null
    const dk = day.substring(0, 3).toLowerCase()
    const mk = meal === 'lunch' ? 'l' : 'd'
    return userSurvey[`${dk}_${mk}_status`] || null
  }

  const getDishResp = (day, meal, idx, dishName) => {
    if (!userSurvey) return null
    const dayKey = day.substring(0, 3).toLowerCase()
    const mealKey = meal === 'lunch' ? 'l' : 'd'
    const snapshotList = getDishSnapshot(userSurvey, day, meal) || []
    let pos = idx
    if (dishName && snapshotList.length > 0 && snapshotList.includes(dishName)) {
      pos = snapshotList.indexOf(dishName)
    }
    const col = `${dayKey}_${mealKey}_dish_${pos + 1}`
    const val = userSurvey[col]
    if (val === undefined || val === null || val === '') return null
    const str = String(val).trim()
    const lower = str.toLowerCase()
    if (lower === 'yes') return 'yes'
    if (lower === 'no') return 'no'
    if (typeof val === 'number') return val
    if (str.endsWith('%')) return parseInt(str.replace('%', ''), 10) || str
    if (/^\d+$/.test(str)) return parseInt(str, 10)
    return val
  }

  if (!weeklyMenu) return <WeeklyMenuSkeleton />

  const currentMenu = weeklyMenu[selectedDay] || { en: '', ar: '', lunch: [], dinner: [] }
  const shortDay = selectedDay.substring(0, 3).toLowerCase()
  const swapInfo = swapNotice?.swaps?.[shortDay]
  const isTodaySelected = selectedWeekId === calendarWeekId && selectedDay === todayKey
  const show3DMenu = is3DTiffinLiveNow() || is3DTiffinEnabledForWeek(selectedWeekId)

  const renderMealTiffin = (meal) => {
    const dishes = meal === 'lunch' ? (currentMenu.lunch || []) : (currentMenu.dinner || [])
    const mealStatus = getMealStatus(selectedDay, meal)
    const isLunch = meal === 'lunch'
    const isHighlighted = isTodaySelected && liveMeal === meal
    const hlColor = isLunch ? '#f59e0b' : '#818cf8'
    const hlBg = isLunch
      ? `linear-gradient(180deg, rgba(245, 158, 11, 0.14), ${t.card} 42%)`
      : `linear-gradient(180deg, rgba(129, 140, 248, 0.14), ${t.card} 42%)`

    return (
      <section
        key={meal}
        style={{
          borderRadius: isDesktop ? 24 : 20,
          background: isHighlighted ? hlBg : t.card,
          border: `${isHighlighted ? '2px' : '1px'} solid ${isHighlighted ? hlColor : t.border}`,
          padding: isDesktop ? '16px 14px 18px' : '12px 8px 14px',
          boxShadow: isHighlighted ? '0 14px 36px rgba(0,0,0,0.28)' : '0 10px 30px rgba(0,0,0,0.16)',
          opacity: isTodaySelected && !isHighlighted && isDesktop ? 0.86 : 1,
          transition: 'border-color 0.25s ease, box-shadow 0.25s ease, opacity 0.25s ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12, padding: '0 4px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isLunch
              ? <SunMedium size={18} color="#f59e0b" />
              : <MoonStar size={18} color="#818cf8" />}
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: t.text, fontFamily: "'DM Sans', sans-serif" }}>
              {isLunch ? 'Lunch Menu' : 'Dinner Menu'}
            </h2>
            {isHighlighted && (
              <span style={{
                fontSize: 12,
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: 999,
                background: isLunch ? 'rgba(245, 158, 11, 0.18)' : 'rgba(129, 140, 248, 0.18)',
                color: hlColor,
                border: `1px solid ${hlColor}`,
              }}>
                Now
              </span>
            )}
          </div>
          <MealStatusPill
            label={mealStatus === 'Applied' ? 'Applied' : mealStatus === 'Skipped' ? 'Skipped' : 'Menu'}
            status={mealStatus}
            t={t}
          />
        </div>

        {dishes.length > 0 ? (
          show3DMenu ? (
            <ThaliTiffin3D
              maxWidth={400}
              dishes={dishes.map((dish, idx) => {
                const resp = getDishResp(selectedDay, meal, idx, dish)
                if (mealStatus === 'Skipped') return { name: dish, percent: 0, picked: true, resp: 'no' }
                if (resp === null) return { name: dish, percent: 100, picked: true, resp: null }
                if (resp === 'yes') return { name: dish, percent: 100, picked: true, resp }
                if (resp === 'no') return { name: dish, percent: 0, picked: true, resp }
                if (typeof resp === 'number' && resp <= 100 && resp % 25 === 0) {
                  return { name: dish, percent: resp, picked: true, resp }
                }
                return { name: dish, percent: Number(resp) > 0 ? 100 : 0, picked: true, resp }
              })}
              renderDishContent={(d, idx, pal) => {
                const resp = d.resp
                const respText = resp === null
                  ? '100%'
                  : resp === 'yes'
                    ? '✓ Yes'
                    : resp === 'no'
                      ? '✕ Skip'
                      : (typeof resp === 'number' && resp <= 100 && resp % 25 === 0
                        ? `${resp}%`
                        : `${resp} person${resp === 1 ? '' : 's'}`)

                return (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span style={{
                        width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                        background: 'rgba(197,160,89,0.22)', border: '1px solid rgba(197,160,89,0.5)',
                        color: '#f3db8c', fontSize: 12, fontWeight: 800,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {idx + 1}
                      </span>
                      <span style={{
                        fontSize: 14.5, fontWeight: 800, color: '#FFFFFF',
                        textShadow: '0 1px 4px rgba(0,0,0,0.8)',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {d.name}
                      </span>
                    </div>
                    <span style={{
                      fontSize: 12, fontWeight: 800, flexShrink: 0,
                      padding: '4px 10px', borderRadius: 999,
                      background: resp === null ? 'rgba(0,0,0,0.48)' : pal.base,
                      color: resp === 75 ? '#042f2e' : '#FFFFFF',
                      border: `1px solid ${resp === null ? 'rgba(197,160,89,0.5)' : pal.light}`,
                      fontFamily: "'DM Sans', sans-serif",
                    }}>
                      {respText}
                    </span>
                  </div>
                )
              }}
            />
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {dishes.map((dish, idx) => {
                const resp = getDishResp(selectedDay, meal, idx, dish)
                return (
                  <div key={`${dish}-${idx}`} style={{
                    padding: '8px 14px', borderRadius: 12,
                    background: resp === 'yes' ? 'rgba(76, 175, 80, 0.1)' : resp === 'no' ? 'rgba(244, 67, 54, 0.1)' : t.inputBg,
                    border: `1px solid ${resp === 'yes' ? '#4CAF50' : resp === 'no' ? '#F44336' : t.border}`,
                    fontSize: 13.5, fontWeight: 600, color: t.textBody,
                    display: 'flex', alignItems: 'center', gap: 8,
                  }}>
                    <span>{dish}</span>
                    {resp !== null && (
                      <span style={{ fontWeight: 800, color: resp === 'yes' ? '#4CAF50' : resp === 'no' ? '#F44336' : t.accent }}>
                        {resp === 'yes' ? '✓' : resp === 'no' ? '✕' : (typeof resp === 'number' && resp <= 100 && resp % 25 === 0 ? `${resp}%` : `${resp} person${resp === 1 ? '' : 's'}`)}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          )
        ) : (
          <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 13.5, color: t.textSub }}>
            Menu is being prepared by the Al-Mawaid team.
          </div>
        )}
      </section>
    )
  }

  return (
    <main style={{
      flex: 1,
      padding: isDesktop ? '18px 16px calc(110px + env(safe-area-inset-bottom, 20px))' : '12px 10px calc(104px + env(safe-area-inset-bottom, 20px))',
      maxWidth: 900,
      margin: '0 auto',
      width: '100%',
      boxSizing: 'border-box',
    }}>
      {/* Clean Editorial Header */}
      <div style={{
        display: 'flex',
        flexDirection: isDesktop ? 'row' : 'column',
        alignItems: isDesktop ? 'center' : 'stretch',
        justifyContent: 'space-between',
        gap: isDesktop ? 12 : 10,
        marginBottom: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <h1 style={{
            margin: 0,
            fontSize: 'clamp(22px, 4vw, 28px)',
            fontWeight: 800,
            color: t.text,
            fontFamily: "'Playfair Display', serif",
            letterSpacing: '-0.02em',
          }}>
            Weekly Menu
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: t.textSub, fontFamily: "'DM Sans', sans-serif" }}>
            <CalendarDays size={13} color={t.accent} />
            <span>{formatWeekSpan(selectedWeekId)}</span>
          </div>
        </div>

        {/* Week Switcher */}
        <div style={{
          display: isDesktop ? 'inline-flex' : 'grid',
          gridTemplateColumns: isDesktop ? undefined : '1fr 1fr',
          background: t.card,
          padding: 4,
          borderRadius: 12,
          border: `1px solid ${t.border}`,
          gap: 4,
        }}>
          {weekOptions.map(opt => {
            const active = selectedWeekId === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedWeekId(opt.id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 9,
                  border: 'none',
                  background: active ? t.accentGrad : 'transparent',
                  color: active ? '#111622' : t.textSub,
                  fontSize: 12.5,
                  fontWeight: active ? 800 : 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {!hasCurrentDishes ? (
        <div style={{
          padding: '44px 20px',
          textAlign: 'center',
          borderRadius: 24,
          background: t.card,
          border: `1px solid ${t.border}`,
          boxShadow: '0 12px 32px rgba(0,0,0,0.2)',
        }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: t.text, fontFamily: "'Playfair Display', serif" }}>
            Preparation in Progress
          </div>
          <p style={{ fontSize: 14, color: t.textSub, margin: '8px auto 0', maxWidth: 420, lineHeight: 1.6 }}>
            {selectedWeekId === nextWeekId ? "Next week's" : "This week's"} thali menu is being finalized by our culinary team and will appear here as soon as it is published.
          </p>
        </div>
      ) : (
        <>
          {/* 6-Day Horizontal Selector Strip */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
            gap: isDesktop ? 8 : 4,
            marginBottom: 12,
          }}>
            {DAYS.map(day => {
              const active = day === selectedDay
              const isToday = day === todayKey
              const dShort = day.substring(0, 3).toLowerCase()
              const hasSwap = Boolean(swapNotice?.swaps?.[dShort])
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  style={{
                    minWidth: 0,
                    padding: isDesktop ? '10px 6px' : '8px 2px',
                    borderRadius: 12,
                    border: `1.5px solid ${active ? t.accent : t.border}`,
                    background: active ? t.accentGrad : t.card,
                    color: active ? '#111622' : t.text,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3,
                    transition: 'all 0.18s ease',
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase' }}>
                    {day.slice(0, 3)}
                  </span>
                  <span style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: isToday
                      ? (active ? '#111622' : t.accent)
                      : hasSwap
                        ? '#f59e0b'
                        : 'transparent',
                  }} />
                </button>
              )
            })}
          </div>

          {/* Swap Notice if present */}
          {(swapNotice || swapInfo) && (
            <div style={{
              marginBottom: 14,
              padding: '12px 14px',
              borderRadius: 14,
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 13,
              color: t.text,
            }}>
              <RefreshCw size={15} color="#f59e0b" style={{ flexShrink: 0 }} />
              <span>
                {swapInfo
                  ? `Schedule updated: swapped with ${swapInfo.swappedWith}.`
                  : (swapNotice?.message || 'Dishes were updated by management.')}
              </span>
            </div>
          )}

          {/* Arabic Day Title if provided */}
          {currentMenu.ar && (
            <div style={{
              textAlign: 'center',
              marginBottom: 12,
              fontFamily: "'Amiri', serif",
              fontSize: 18,
              color: t.accent,
            }}>
              {currentMenu.ar}
            </div>
          )}

          {/* Mobile Meal Switcher (< 720px) */}
          {!isDesktop && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              padding: 4,
              borderRadius: 14,
              background: t.card,
              border: `1px solid ${t.border}`,
              marginBottom: 14,
            }}>
              {['lunch', 'dinner'].map(m => {
                const active = activeMeal === m
                const isLive = isTodaySelected && liveMeal === m
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setActiveMeal(m)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: isLive && !active ? `1px solid ${m === 'lunch' ? '#f59e0b' : '#818cf8'}` : 'none',
                      background: active ? t.accentGrad : 'transparent',
                      color: active ? '#111622' : t.textSub,
                      fontSize: 13.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontFamily: "'DM Sans', sans-serif",
                    }}
                  >
                    {m === 'lunch' ? <SunMedium size={15} /> : <MoonStar size={15} />}
                    <span>{m === 'lunch' ? 'Lunch' : 'Dinner'}</span>
                    {isLive && (
                      <span style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: active ? '#111622' : (m === 'lunch' ? '#f59e0b' : '#818cf8'),
                      }} />
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {/* Hero 3D Tiffin Stage */}
          {isDesktop ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>
              {renderMealTiffin('lunch')}
              {renderMealTiffin('dinner')}
            </div>
          ) : (
            renderMealTiffin(activeMeal)
          )}
        </>
      )}
    </main>
  )
}

export const MealStatusPill = ({ label, status, t }) => {
  const applied = status === 'Applied'
  const skipped = status === 'Skipped'
  const color = applied ? '#4CAF50' : skipped ? '#F44336' : t.textSub
  const bg = applied ? 'rgba(76,175,80,0.12)' : skipped ? 'rgba(244,67,54,0.12)' : 'rgba(255,255,255,0.04)'
  const bd = applied ? 'rgba(76,175,80,0.3)' : skipped ? 'rgba(244,67,54,0.3)' : t.border
  const icon = applied ? '✓' : skipped ? '✕' : '○'
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '4px 10px', borderRadius: 100, fontSize: 12, fontWeight: 800,
      background: bg, color, border: `1px solid ${bd}`,
      fontFamily: "'DM Sans', sans-serif", letterSpacing: '0.03em',
    }}>
      {icon} {label}
    </span>
  )
}
