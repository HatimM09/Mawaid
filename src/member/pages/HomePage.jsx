import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { ScanLine, SunMedium, MoonStar, Clock, ChevronRight, UtensilsCrossed, Star, Check, ClipboardCheck, CreditCard, ArrowUpRight, Receipt, Download, X, ShieldCheck } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { supabase } from '../../lib/firebaseClient'
import { downloadPayslipPdf } from '../../lib/payslipPdf'
import { useWeeklyMenu } from '../../common/useWeeklyMenu'
import { useAuth, useTheme } from '../../admin/context'
import DailyEditCard, { getCardMealInfo } from '../../components/DailyEditCard'
import SurveyModal from '../../components/SurveyModal'
import { getSurveyTargetWeek, getCalendarWeekDate } from '../../common/utils'
import { HomePageSkeleton } from '../../common/Skeleton'
import { DAYS, getTodayKey } from '../constants'
import { isSurveyOpen, canEditMeal, getEditWindow } from '../survey'

import { Card, Btn, Avatar } from '../ui'
import { fetchUserSurveyRow } from '../../lib/surveyRows'

export default function HomePage({ appSettings = {}, onGoToPayments }) {
  const t = useTheme()
  const { user } = useAuth()

  const weeklyMenu = useWeeklyMenu(getCalendarWeekDate())
  const [showQR, setShowQR] = useState(false)
  const [showWeeklySurveyModal, setShowWeeklySurveyModal] = useState(false)
  const [profileData, setProfileData] = useState(() => {
    try {
      const cached = localStorage.getItem(`almawaid_user_profile_${user?.id || 'anon'}`)
      if (cached) return JSON.parse(cached)
    } catch { /* ignore */ }
    return { name: '', thali_number: '', avatar_url: '' }
  })
  const [statsLoading, setStatsLoading] = useState(() => !profileData?.name)
  const [weeklySurveySubmitted, setWeeklySurveySubmitted] = useState(false)
  const [currentMonthPayment, setCurrentMonthPayment] = useState(null)
  const [showHomeReceiptModal, setShowHomeReceiptModal] = useState(false)
  const todayKey = getTodayKey()

  const effectiveDue = useMemo(() => {
    if (profileData?.custom_due_amount && Number(profileData.custom_due_amount) > 0) {
      return Number(profileData.custom_due_amount)
    }
    return Number(appSettings.default_payment_due || 1500)
  }, [profileData?.custom_due_amount, appSettings.default_payment_due])

  // Dues / Payment Display Condition:
  // Must be strictly hidden when payment_enabled is 'false', false, '0', 'off', or when member is exempt
  const isPaymentDisplayActive = useMemo(() => {
    if (profileData?.payment_exempt) return false
    const val = appSettings.payment_enabled
    if (val === undefined || val === null) return true // default on if not explicitly disabled
    if (val === false || val === 'false' || val === '0' || val === 'off' || val === 'disabled') return false
    return true
  }, [appSettings.payment_enabled, profileData?.payment_exempt])

  // Auto-edit card state — auto-popup when edit window opens
  const [showDailyEditCard, setShowDailyEditCard] = useState(false)
  const [dailyEditMealInfo, setDailyEditMealInfo] = useState(null)
  const [dailyEditKey, setDailyEditKey] = useState(0)
  // Tracks cards the user opened manually (via the Quick Edit button) so the
  // auto-window checker never force-closes them mid-edit (the "blinking" bug).
  const manualEditOpenRef = useRef(false)

  const editPromptStorageKey = useCallback((day, meal) =>
    `almawaid_edit_prompt_${user?.id || 'anon'}_${getCalendarWeekDate()}_${day}_${meal}`
  , [user?.id])

  const markEditPromptDone = useCallback((day, meal) => {
    if (!day || !meal) return
    try { localStorage.setItem(editPromptStorageKey(day, meal), '1') } catch { /* ignore */ }
  }, [editPromptStorageKey])

  const wasEditPromptShown = useCallback((day, meal) => {
    try { return localStorage.getItem(editPromptStorageKey(day, meal)) === '1' } catch { return false }
  }, [editPromptStorageKey])

  const openDailyEditCard = useCallback((mealInfo) => {
    manualEditOpenRef.current = true  // user-initiated — auto-checker must not close it
    setDailyEditMealInfo(mealInfo)
    setDailyEditKey(prev => prev + 1)
    setShowDailyEditCard(true)
  }, [])

  // Check if auto-edit is enabled and current time is within the timing window
  const checkAutoEditWindow = useCallback(() => {
    if (!user || !weeklyMenu) return

    const lunchAuto = appSettings.lunch_edit_status === 'auto'
    const dinnerAuto = appSettings.dinner_edit_status === 'auto'

    if (!lunchAuto && !dinnerAuto) {
      // Only auto-dismiss cards we opened ourselves — never a manual one.
      if (!manualEditOpenRef.current) {
        setShowDailyEditCard(false)
        setDailyEditMealInfo(null)
      }
      return
    }

    const calendarWeek = getCalendarWeekDate()
    const today = todayKey

    const pick = (day, meal) => {
      if (wasEditPromptShown(day, meal)) return false
      if (manualEditOpenRef.current) return true  // leave a manually-opened card alone
      setDailyEditMealInfo({ day, meal })
      setShowDailyEditCard(true)
      return true
    }

    if (lunchAuto && canEditMeal(today, calendarWeek, 'lunch', appSettings)) {
      if (pick(today, 'lunch')) return
    }
    if (dinnerAuto && canEditMeal(today, calendarWeek, 'dinner', appSettings)) {
      if (pick(today, 'dinner')) return
    }

    const todayIdx = DAYS.indexOf(today)
    const nextDay = todayIdx >= 0 ? DAYS[(todayIdx + 1) % DAYS.length] : null
    if (nextDay && lunchAuto && canEditMeal(nextDay, calendarWeek, 'lunch', appSettings)) {
      if (pick(nextDay, 'lunch')) return
    }

    // Window ended — auto-dismiss only cards the auto-checker itself opened.
    if (!manualEditOpenRef.current) {
      setShowDailyEditCard(false)
      setDailyEditMealInfo(null)
    }
  }, [user, weeklyMenu, todayKey, wasEditPromptShown, appSettings])

  const closeDailyEditCard = useCallback((markDone = true) => {
    if (markDone && dailyEditMealInfo) {
      markEditPromptDone(dailyEditMealInfo.day, dailyEditMealInfo.meal)
    }
    manualEditOpenRef.current = false
    setShowDailyEditCard(false)
  }, [dailyEditMealInfo, markEditPromptDone])

  // Check auto-edit window every minute
  useEffect(() => {
    checkAutoEditWindow()
    const interval = setInterval(checkAutoEditWindow, 60000)
    return () => clearInterval(interval)
  }, [checkAutoEditWindow])

  // Feedback State
  const [submittingFeedback, setSubmittingFeedback] = useState(false)
  const [feedbackSubmitted, setFeedbackSubmitted] = useState({ lunch: false, dinner: false })
  const [feedbackError, setFeedbackError] = useState('')
  const [lunchStars, setLunchStars] = useState(0)
  const [dinnerStars, setDinnerStars] = useState(0)
  const [lunchComment, setLunchComment] = useState('')
  const [dinnerComment, setDinnerComment] = useState('')
  const STAR_LABELS = { 1: '😞 Poor', 2: '😐 Fair', 3: '🙂 Good', 4: '😄 Great', 5: '🤩 Excellent' }

  const loadData = useCallback(async () => {
    try {
      const weekId = getSurveyTargetWeek(appSettings)
      const calWeek = getCalendarWeekDate()
      const now = new Date()
      const monthStartIso = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
      const [{ data: profile }, { data: existingFb }, surveyData, { data: latestPayment }] = await Promise.all([
        supabase.from('user_stats').select('*').eq('user_id', user.id).maybeSingle(),
        // Feedback renews weekly: scope to this week's rows only
        supabase.from('daily_feedback').select('*').eq('user_id', user.id).eq('day', todayKey).eq('week_id', calWeek).maybeSingle(),
        // Survey responses now live in survey_day_responses (merged flat shape)
        fetchUserSurveyRow(user.id, weekId).then(r => r.data),
        supabase.from('user_payments').select('*').eq('user_id', user.id).gte('created_at', monthStartIso).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ])
      setCurrentMonthPayment(latestPayment || null)
      if (profile) {
        const updated = {
          name: profile.name || '',
          thali_number: profile.thali_number || '',
          avatar_url: profile.avatar_url || '',
          payment_exempt: Boolean(profile.payment_exempt),
          custom_due_amount: profile.custom_due_amount || null
        }
        setProfileData(updated)
        try { localStorage.setItem(`almawaid_user_profile_${user?.id || 'anon'}`, JSON.stringify(updated)) } catch { /* ignore */ }
      }
      if (existingFb) {
        setFeedbackSubmitted({ lunch: !!existingFb.lunch_stars, dinner: !!existingFb.dinner_stars })
        setLunchStars(existingFb.lunch_stars || 0)
        setDinnerStars(existingFb.dinner_stars || 0)
        setLunchComment(existingFb.lunch_comment || '')
        setDinnerComment(existingFb.dinner_comment || '')
      }
      // Hide the weekly-survey notice once every EXPECTED meal is answered.
      const expectedSlots = DAYS.flatMap(day => [{ day, meal: 'lunch' }, { day, meal: 'dinner' }])
      const allDone = Boolean(surveyData && expectedSlots.every(slot => {
        const dk = slot.day.substring(0, 3).toLowerCase()
        const mk = slot.meal === 'lunch' ? 'l' : 'd'
        return Boolean(surveyData[`${dk}_${mk}_status`])
      }))
      setWeeklySurveySubmitted(allDone)
    } catch { /* ignore */ }
    setStatsLoading(false)
  }, [user?.id, todayKey, appSettings])

  useEffect(() => { loadData() }, [loadData])

  // Hide the survey notice the moment the whole week gets filled (e.g. from the
  // Survey tab), even while the Home screen stays mounted.
  useEffect(() => {
    if (!user?.id) return
    const ch = supabase.channel('home-survey-status')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'survey_day_responses', filter: `user_id=eq.${user.id}` }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_payments', filter: `user_id=eq.${user.id}` }, () => loadData())
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [user?.id, loadData])

  // Reset feedback state when day changes
  useEffect(() => {
    setFeedbackSubmitted({ lunch: false, dinner: false })
    setLunchStars(0)
    setDinnerStars(0)
    setLunchComment('')
    setDinnerComment('')
  }, [todayKey])

  const handleSubmitCombined = async () => {
    if (!lunchStars && !dinnerStars) {
      setFeedbackError('Please rate at least one meal')
      return
    }
    setSubmittingFeedback(true)
    setFeedbackError('')
    try {
      const { error: dbErr } = await supabase.from('daily_feedback').upsert([{
        user_id: user.id, day: todayKey, week_id: getCalendarWeekDate(),
        lunch_stars: lunchStars || null, lunch_emoji: lunchStars ? STAR_LABELS[lunchStars] : null,
        dinner_stars: dinnerStars || null, dinner_emoji: dinnerStars ? STAR_LABELS[dinnerStars] : null,
        lunch_comment: lunchComment.trim() || null,
        dinner_comment: dinnerComment.trim() || null,
        created_at: new Date().toISOString()
      }], { onConflict: 'user_id,day,week_id' })
      if (dbErr) throw dbErr
      setFeedbackSubmitted({ lunch: !!lunchStars, dinner: !!dinnerStars })

      // Notify admins (in-app + push) the first time this member rates each meal
      // for the day, so feedback is seen even when nobody is watching the page.
      const hasNewFeedback = (lunchStars && !feedbackSubmitted.lunch) || (dinnerStars && !feedbackSubmitted.dinner)
      if (hasNewFeedback) {
        try {
          let userName = 'A member'
          try {
            const { data: profile } = await supabase.from('user_stats').select('name, thali_number').eq('user_id', user.id).maybeSingle()
            if (profile?.name) userName = profile.name
            if (profile?.thali_number) userName += ` (#${profile.thali_number})`
          } catch { /* name is optional */ }
          const ratingParts = []
          if (lunchStars) ratingParts.push(`Lunch: ${lunchStars}★`)
          if (dinnerStars) ratingParts.push(`Dinner: ${dinnerStars}★`)
          await supabase.functions.invoke('send-push', {
            body: {
              title: '★ New Daily Feedback',
              body: `${userName} rated ${ratingParts.join(', ')}.`,
              target_type: 'admins',
              notify_in_app: true,
              type: 'feedback',
              sender_name: 'Al-Mawaid',
              url: '/admin/feedback'
            }
          })
        } catch (notifyErr) {
          console.warn('Feedback notification failed:', notifyErr)
        }
      }
    } catch (err) {
      setFeedbackError('Failed to submit feedback. Please try again.')
      console.error('Feedback submission error:', err)
    } finally { setSubmittingFeedback(false) }
  }

  const calendarWeek = getCalendarWeekDate()

  // Time-window lunch/dinner quick-edit: only shown while a meal's edit window is live
  const currentMealInfo = weeklyMenu ? getCardMealInfo(weeklyMenu, appSettings) : null
  const currentEditableMeal = (currentMealInfo && canEditMeal(currentMealInfo.day, currentMealInfo.weekId || calendarWeek, currentMealInfo.meal, appSettings))
    ? currentMealInfo
    : null

  // Check if any meal is editable (for override users) - memoized to prevent recalculation
  const isAnyMealEditable = useMemo(() =>
    DAYS.some(d =>
      canEditMeal(d, calendarWeek, 'lunch', appSettings) ||
      canEditMeal(d, calendarWeek, 'dinner', appSettings)
    ),
    [calendarWeek, appSettings]
  )

  // Weekly survey notice — show when survey window is open OR user has override access
  const surveyTabVisible = isSurveyOpen(appSettings, user?.id) || isAnyMealEditable

  if (!weeklyMenu || statsLoading) return <HomePageSkeleton />

  return (
    <main style={{ flex: 1, padding: '16px 16px calc(110px + env(safe-area-inset-bottom, 20px))', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      {/* Profile strip */}
      <Card active style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16, padding: '14px 16px', borderRadius: 18, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -20, left: -20, width: 80, height: 80, background: t.accentGrad, borderRadius: '50%', filter: 'blur(40px)', opacity: 0.08 }} />
        <Avatar avatarUrl={profileData?.avatar_url} name={profileData?.name} size={46} />
        <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 19, fontWeight: 800, color: t.accent, fontFamily: "'Playfair Display',serif", lineHeight: 1.2 }}>{profileData?.name || 'Thali User'}</div>
          <div style={{ fontSize: 13, color: t.textSub, fontFamily: "'DM Sans',sans-serif", marginTop: 2 }}>Thali #{profileData?.thali_number || '—'}</div>
        </div>
        <button onClick={() => setShowQR(true)} style={{ background: t.accentBg, border: `1px solid ${t.accentBorder}`, borderRadius: 12, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 2, position: 'relative' }}>
          <ScanLine size={22} color={t.accent} />
        </button>
      </Card>

      {/* Weekly survey notice — opens SurveyModal directly as popup overlay */}
      {surveyTabVisible && !weeklySurveySubmitted && (
        <button
          onClick={() => setShowWeeklySurveyModal(true)}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 12,
            padding: '13px 16px', margin: '0 0 16px', boxSizing: 'border-box',
            borderRadius: 18, cursor: 'pointer', textAlign: 'left',
            background: `linear-gradient(135deg, ${t.accentBg}, transparent 72%)`,
            border: `1.5px solid ${t.accentBorder}`,
            boxShadow: `0 8px 22px ${t.accentBg}`,
            transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s',
            fontFamily: "'DM Sans',sans-serif",
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 12px 28px ${t.accentBg}` }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 8px 22px ${t.accentBg}` }}
        >
          <div style={{ width: 38, height: 38, borderRadius: 12, background: t.accentGrad, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: `0 6px 16px ${t.accentBg}` }}>
            <ClipboardCheck size={19} color="#000" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: t.accent }}>Weekly Survey Open</div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: t.text, marginTop: 2, lineHeight: 1.35 }}>
              Tap here to fill your <span style={{ color: t.accent, fontWeight: 800 }}>Weekly Survey</span>
            </div>
          </div>
          <ChevronRight size={18} color={t.accent} style={{ flexShrink: 0 }} />
        </button>
      )}

      {/* Weekly Survey Modal Popup */}
      {showWeeklySurveyModal && (
        <SurveyModal
          onClose={() => {
            setShowWeeklySurveyModal(false)
            loadData()
          }}
          appSettings={appSettings}
        />
      )}

      {/* Home Payment Receipt Card (shown to all users once marked paid / verified for this month) */}
      {!profileData?.payment_exempt && currentMonthPayment?.status === 'verified' ? (() => {
        const payMonthLabel = new Date(currentMonthPayment.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        const markedBy = currentMonthPayment.verified_by ||
          (String(currentMonthPayment.note || '').includes('Mulla Murtaza') ||
           currentMonthPayment.transaction_ref === 'CASH' ||
           currentMonthPayment.transaction_ref === 'VERIFIED_BY_ADMIN'
            ? 'Mulla Murtaza Mohammadhussain Hamid'
            : null)
        return (
          <div
            style={{
              margin: '0 0 16px',
              padding: '15px 16px',
              borderRadius: 18,
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(197, 160, 89, 0.08) 100%)',
              border: `1.5px solid rgba(16, 185, 129, 0.45)`,
              boxShadow: '0 8px 24px rgba(0,0,0,0.16)',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 12,
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
                }}>
                  <ShieldCheck size={19} color="#ffffff" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#34d399' }}>
                    Payment Receipt · {payMonthLabel}
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: t.text, marginTop: 1 }}>
                    ₹{Number(currentMonthPayment.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
              <span style={{
                fontSize: 10, fontWeight: 800, textTransform: 'uppercase',
                padding: '4px 9px', borderRadius: 999,
                background: 'rgba(16, 185, 129, 0.18)', color: '#34d399',
                border: '1px solid rgba(16, 185, 129, 0.4)', flexShrink: 0
              }}>
                Verified Paid
              </span>
            </div>

            <div style={{
              background: 'rgba(0,0,0,0.16)', borderRadius: 12, padding: '9px 12px',
              display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, marginBottom: 12
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: t.textSub }}>Mode of Transfer</span>
                <span style={{ fontWeight: 700, color: t.text }}>{currentMonthPayment.payment_method || 'UPI Pay'}</span>
              </div>
              {markedBy && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ color: t.textSub }}>Marked Paid By</span>
                  <span style={{ fontWeight: 700, color: t.accent, textAlign: 'right' }}>{markedBy}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: t.textSub }}>Date &amp; Ref</span>
                <span style={{ color: t.text, fontWeight: 600 }}>
                  {new Date(currentMonthPayment.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  {currentMonthPayment.transaction_ref ? ` · ${currentMonthPayment.transaction_ref}` : ''}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setShowHomeReceiptModal(true)}
                style={{
                  flex: 1, padding: '9px 12px', borderRadius: 11,
                  border: `1px solid ${t.accentBorder}`, background: t.accentBg,
                  color: t.accent, fontSize: 12, fontWeight: 800, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                }}
              >
                <Receipt size={14} />
                <span>View Receipt</span>
              </button>
              <button
                onClick={() => downloadPayslipPdf({
                  payment: { ...currentMonthPayment, verified_by: markedBy || currentMonthPayment.verified_by },
                  memberName: profileData?.name || currentMonthPayment.user_name,
                  thaliNumber: profileData?.thali_number || currentMonthPayment.thali_number,
                  payeeUpi: currentMonthPayment.upi_id || appSettings.upi_id || '',
                  payeeName: currentMonthPayment.payee_name || appSettings.upi_payee_name || 'Al-Mawaid',
                  monthLabel: payMonthLabel
                })}
                style={{
                  flex: 1.2, padding: '9px 12px', borderRadius: 11, border: 'none',
                  background: 'linear-gradient(135deg, #B8860B, #D4AF37)', color: '#000',
                  fontSize: 12, fontWeight: 900, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                }}
              >
                <Download size={14} />
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        )
      })() : isPaymentDisplayActive && (
        <div
          style={{
            margin: '0 0 16px',
            padding: '14px 16px',
            borderRadius: 18,
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(197, 160, 89, 0.06) 100%)',
            border: `1.5px solid ${t.borderActive || 'rgba(197,160,89,0.3)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
            boxSizing: 'border-box'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
            }}>
              <CreditCard size={19} color="#ffffff" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: t.accent }}>
                {appSettings.payment_title || 'Monthly Contribution'}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: t.text, display: 'flex', alignItems: 'center', gap: 6, marginTop: 1 }}>
                <span>Due: ₹{effectiveDue.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button
              onClick={() => onGoToPayments?.()}
              style={{
                padding: '8px 14px',
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
              }}
            >
              <span>Pay Dues</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Home Digital Receipt Slip Modal */}
      {showHomeReceiptModal && currentMonthPayment && (() => {
        const payMonthLabel = new Date(currentMonthPayment.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        const markedBy = currentMonthPayment.verified_by ||
          (String(currentMonthPayment.note || '').includes('Mulla Murtaza') ||
           currentMonthPayment.transaction_ref === 'CASH' ||
           currentMonthPayment.transaction_ref === 'VERIFIED_BY_ADMIN'
            ? 'Mulla Murtaza Mohammadhussain Hamid'
            : null)
        return (
          <div
            onClick={() => setShowHomeReceiptModal(false)}
            style={{
              position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.7)',
              backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                background: t.card, borderRadius: '24px 24px 0 0', borderTop: `2px solid ${t.accent}`,
                maxWidth: 440, width: '100%', padding: '16px 20px calc(24px + env(safe-area-inset-bottom, 0px))',
                boxSizing: 'border-box'
              }}
            >
              <div style={{ width: 40, height: 4, borderRadius: 999, background: t.border, margin: '0 auto 14px' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: t.text, fontFamily: "'Playfair Display', serif" }}>
                  Payment Receipt
                </h3>
                <button onClick={() => setShowHomeReceiptModal(false)} style={{ background: 'none', border: 'none', color: t.textSub, cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>
              <div style={{ background: t.inputBg, borderRadius: 14, padding: 14, border: `1px solid ${t.border}`, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: t.textSub }}>Member</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: t.text }}>{profileData?.name || currentMonthPayment.user_name || 'Member'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: t.textSub }}>Amount</span>
                  <span style={{ fontSize: 16, fontWeight: 800, color: t.accent }}>
                    ₹{Number(currentMonthPayment.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: t.textSub }}>Status</span>
                  <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#34d399' }}>Verified ✅</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: t.textSub }}>Mode of Transfer</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: t.text }}>{currentMonthPayment.payment_method || 'UPI Pay'}</span>
                </div>
                {markedBy && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 12, color: t.textSub }}>Marked Paid By</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: t.accent, textAlign: 'right' }}>{markedBy}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: t.textSub }}>Date</span>
                  <span style={{ fontSize: 12, color: t.text }}>{new Date(currentMonthPayment.created_at).toLocaleString('en-GB')}</span>
                </div>
                {currentMonthPayment.transaction_ref && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 12, color: t.textSub }}>Ref / UTR</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: t.text, fontFamily: 'monospace' }}>{currentMonthPayment.transaction_ref}</span>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => setShowHomeReceiptModal(false)}
                  style={{ flex: 1, padding: '12px', borderRadius: 12, border: `1px solid ${t.border}`, background: 'transparent', color: t.textSub, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                >
                  Close
                </button>
                <button
                  onClick={() => downloadPayslipPdf({
                    payment: { ...currentMonthPayment, verified_by: markedBy || currentMonthPayment.verified_by },
                    memberName: profileData?.name || currentMonthPayment.user_name,
                    thaliNumber: profileData?.thali_number || currentMonthPayment.thali_number,
                    payeeUpi: currentMonthPayment.upi_id || appSettings.upi_id || '',
                    payeeName: currentMonthPayment.payee_name || appSettings.upi_payee_name || 'Al-Mawaid',
                    monthLabel: payMonthLabel
                  })}
                  style={{
                    flex: 1.5, padding: '12px', borderRadius: 12, border: 'none',
                    background: 'linear-gradient(135deg, #B8860B, #D4AF37)', color: '#000',
                    fontSize: 13.5, fontWeight: 900, cursor: 'pointer', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', gap: 6
                  }}
                >
                  <Download size={15} />
                  <span>Download PDF Slip</span>
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Time-based Daily Survey Edit button — shows during lunch/dinner edit window */}
      {currentEditableMeal && (() => {
        const isLunch = currentEditableMeal.meal === 'lunch'
        const MealIcon = isLunch ? SunMedium : MoonStar
        const window = getEditWindow(appSettings, currentEditableMeal.meal)
        return (
          <button
            onClick={() => openDailyEditCard(currentEditableMeal)}
            style={{
              width: '100%', margin: '0 0 16px', padding: 0,
              border: `1.5px solid ${t.accentBorder}`, cursor: 'pointer',
              textAlign: 'left', borderRadius: 22, position: 'relative',
              overflow: 'hidden', background: t.cardActive,
              boxShadow: `0 18px 40px ${t.accentBg}`,
              transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s'
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 24px 50px ${t.accentBg}` }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 18px 40px ${t.accentBg}` }}
          >
            <div
              style={{
                position: 'absolute', top: -30, right: -30, width: 110, height: 110,
                background: t.accentGrad, borderRadius: '50%', filter: 'blur(50px)', opacity: 0.16
              }}
            />
            <div style={{
              position: 'relative', zIndex: 1, width: '100%',
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '18px 20px', borderRadius: 22, boxSizing: 'border-box',
              background: `linear-gradient(135deg, ${t.accentBg}, transparent 55%)`
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: 14, background: t.accentGrad,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, boxShadow: `0 8px 18px ${t.accentBg}`
              }}>
                <MealIcon size={22} color="#fff" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: 10, fontWeight: 800, letterSpacing: '0.14em',
                  color: t.accent, fontFamily: "'DM Sans',sans-serif", textTransform: 'uppercase'
                }}>
                  {isLunch ? 'Today\'s Lunch' : 'Today\'s Dinner'} • Daily Edit
                </div>
                <div style={{
                  fontSize: 18, fontWeight: 800, color: t.text,
                  fontFamily: "'Playfair Display',serif", lineHeight: 1.25
                }}>
                  {isLunch ? 'Edit Lunch Survey' : 'Edit Dinner Survey'}
                </div>
                <div style={{
                  fontSize: 12, color: t.textSub, marginTop: 4,
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontFamily: "'DM Sans',sans-serif", fontWeight: 600
                }}>
                  <Clock size={13} color={t.accent} />
                  Edit window {window.open} – {window.close}
                </div>
              </div>
              <div style={{
                width: 36, height: 36, borderRadius: 12, background: t.accentGrad,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
              }}>
                <ChevronRight size={20} color="#fff" />
              </div>
            </div>
          </button>
        )
      })()}

      {/* Daily Edit Modal Sheet Popup */}
      {showDailyEditCard && (dailyEditMealInfo || currentMealInfo) && (
        <DailyEditCard
          key={`daily_edit_${dailyEditMealInfo?.day || currentMealInfo?.day}_${dailyEditMealInfo?.meal || currentMealInfo?.meal}_${dailyEditKey}`}
          weeklyMenu={weeklyMenu}
          mealInfo={dailyEditMealInfo || currentMealInfo}
          isOpen={showDailyEditCard}
          onClose={() => closeDailyEditCard(true)}
          onComplete={() => {
            closeDailyEditCard(true)
            loadData()
          }}
          appSettings={appSettings}
        />
      )}

      {showQR && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(10px)' }} onClick={() => setShowQR(false)}>
          <div style={{ background: '#fff', padding: 32, borderRadius: 32, textAlign: 'center', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 20px', color: '#000', fontSize: 22, fontWeight: 800, fontFamily: "'Playfair Display',serif" }}>Member ID</h3>
            <div style={{ padding: 16, background: '#fff', borderRadius: 20, border: '2px solid #f0f0f0', display: 'inline-block' }}>
               <QRCodeCanvas value={`ALMAWAID:${user.id}`} size={220} level="H" />
            </div>
            <div style={{ marginTop: 20, fontSize: 18, fontWeight: 800, color: '#000', fontFamily: "'DM Sans',sans-serif" }}>#{profileData?.thali_number}</div>
            <button onClick={() => setShowQR(false)} style={{ marginTop: 24, padding: '12px 32px', borderRadius: 16, background: '#000', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 16, fontFamily: "'DM Sans',sans-serif", width: '100%' }}>Close</button>
          </div>
        </div>
      )}

      {/* Daily Feedback Section */}
      <Card organic style={{ marginBottom: 24 }}>
        <div style={{ position: 'absolute', top: -30, right: -30, width: 150, height: 150, background: t.accentGrad, borderRadius: '50%', filter: 'blur(60px)', opacity: 0.12 }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: t.accentGrad, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 4px 15px ${t.accentBg}` }}><UtensilsCrossed size={16} color="#fff" /></div>
          <div style={{ fontSize: 18, fontWeight: 800, color: t.accent, fontFamily: "'Playfair Display',serif" }}>Today's Menu & Feedback</div>
        </div>

        {/* Current Day Menu & Feedback combined vertically */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 16 }}>
          {['lunch', 'dinner'].map(meal => {
            const menuItems = weeklyMenu[todayKey]?.[meal] || []
            const menuText = menuItems.length ? menuItems.join(', ') : 'Preparation in progress...'
            const stars = meal === 'lunch' ? lunchStars : dinnerStars
            const setStars = meal === 'lunch' ? setLunchStars : setDinnerStars
            const submitted = feedbackSubmitted[meal]
            const Icon = meal === 'lunch' ? SunMedium : MoonStar

            return (
              <div key={meal} style={{ background: 'rgba(255, 255, 255, 0.03)', padding: 20, borderRadius: 20, border: `1px solid ${stars > 0 ? t.accentBorder : t.border}`, transition: 'border-color 0.3s', boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.05), 0 8px 20px rgba(0,0,0,0.1)' }}>
                {/* Menu Part */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: t.accent, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.1em', display: 'flex', alignItems: 'center', gap: 6 }}><Icon size={14} /> {meal} Menu</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: t.textBody }}>{menuText}</div>
                </div>

                <hr style={{ border: 'none', borderTop: `1px solid ${t.border}`, margin: '0 0 16px' }} />

                {/* Rating Part */}
                <div style={{ fontSize: 11, fontWeight: 800, color: t.textSub, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: "'DM Sans',sans-serif" }}>
                  Rate this meal
                </div>
                {submitted ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: t.successText, fontWeight: 600 }}><Check size={14} /> Rated!</div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                      {[1, 2, 3, 4, 5].map(num => (
                        <button key={num} onClick={() => setStars(num)} style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', transition: 'transform 0.2s', transform: stars >= num ? 'scale(1.15)' : 'scale(1)' }}>
                          <Star size={28} color={t.accent} fill={stars >= num ? t.accent : 'none'} strokeWidth={1.5} style={{ transition: 'fill 0.2s, color 0.2s', filter: stars >= num ? `drop-shadow(0 2px 8px ${t.accentBg})` : 'none' }} />
                        </button>
                      ))}
                    </div>
                    {stars > 0 && <div style={{ fontSize: 14, fontWeight: 700, color: t.accent, opacity: 0.9, fontFamily: "'DM Sans',sans-serif" }}>{STAR_LABELS[stars]}</div>}
                  </div>
                )}
                {/* Separate comment field per meal */}
                <div style={{ marginTop: 16 }}>
                  <label htmlFor={`${meal}Comment`} style={{ display: 'block', fontSize: 10, fontWeight: 800, color: t.textSub, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{meal === 'lunch' ? 'Lunch' : 'Dinner'} Comment</label>
                  {submitted ? (
                    <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: `1px solid ${t.border}`, color: t.textSub, fontSize: 13, minHeight: 60, boxSizing: 'border-box', fontStyle: 'italic' }}>
                      {meal === 'lunch' ? lunchComment || '—' : dinnerComment || '—'}
                    </div>
                  ) : (
                    <textarea
                      name={`${meal}Comment`}
                      id={`${meal}Comment`}
                      value={meal === 'lunch' ? lunchComment : dinnerComment}
                      onChange={e => meal === 'lunch' ? setLunchComment(e.target.value) : setDinnerComment(e.target.value)}
                      placeholder={`Tell us how ${meal} was...`}
                      style={{ width: '100%', padding: '12px 14px', borderRadius: 12, background: t.inputBg, border: `1px solid ${t.border}`, color: t.text, fontSize: 13, resize: 'none', outline: 'none', fontFamily: "'DM Sans',sans-serif", minHeight: 60, boxSizing: 'border-box', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)' }}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {feedbackError && (
          <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(220,60,60,0.09)', border: '1px solid rgba(220,60,60,0.28)', color: '#e05555', fontSize: 13, marginBottom: 12, fontFamily: "'DM Sans',sans-serif" }}>
            {feedbackError}
          </div>
        )}

        {feedbackSubmitted.lunch && feedbackSubmitted.dinner ? (
          <div style={{ width: '100%', padding: '14px 0', textAlign: 'center', color: t.successText, fontSize: 14, fontWeight: 700, fontFamily: "'DM Sans',sans-serif" }}>
            ✅ Feedback submitted for today. Shukran!
          </div>
        ) : (
          <Btn onClick={handleSubmitCombined} disabled={submittingFeedback || (!lunchStars && !dinnerStars)} style={{ width: '100%', height: 52, fontSize: 15, borderRadius: 16 }}>
            {submittingFeedback ? 'Saving...' : 'Submit Feedback'}
          </Btn>
        )}
      </Card>
    </main>
  )
}
