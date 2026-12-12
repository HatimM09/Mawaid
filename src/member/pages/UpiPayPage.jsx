// ═════════════════════════════════════════════════════════════════════════════
// AL-MAWAID — Pay page (`/pay`, `/upi-pay`)
//
// Native NPCI UPI Split & Collection Module
// 100% Free, 0% Commission, No Gateway Fees
// ═════════════════════════════════════════════════════════════════════════════
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import toast from 'react-hot-toast'
import {
  ShieldCheck, Copy, Check, AlertTriangle, ChevronLeft, QrCode, Smartphone,
  Download, Clock, CheckCircle2, Building2
} from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { supabase } from '../../lib/firebaseClient'
import { ThemeCtx } from '../../admin/context'
import { THEMES } from '../theme'
import { GeoBg, GlobalStyles, Card, Btn } from '../ui'
import GooglePayStandeeCard from '../GooglePayStandeeCard'
import { generateUpiString, buildTargetedUpiUri, launchUpiApp, extractUtrNumber, buildWhatsAppProofMessage } from '../../lib/upiUtils'
import { downloadPayslipPdf } from '../../lib/payslipPdf'
import { openRazorpayCheckout, openYoupiCheckout } from '../../lib/paymentGateway'

const DEFAULT_RECEIVER = '6375250267@okbizaxis'
const DEFAULT_PAYEE = 'MURTUJA MOHAMMADHUSSAIN HAMID'
const DEFAULT_DUE = 1500
const UPI_TXN_LIMIT = 100000

const isValidVpa = (v) => /^[\w.-]{2,256}@[a-zA-Z]{2,64}$/.test((v || '').trim())
const monthKeyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const formatInr = (n) =>
  Number(n).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export default function UpiPayPage() {
  const [receiverVpa, setReceiverVpa] = useState('')
  const [fallbackUpiId, setFallbackUpiId] = useState('')
  const [selectedUpiSlot, setSelectedUpiSlot] = useState('primary') // 'primary' | 'backup'
  const [merchantCode, setMerchantCode] = useState('')
  const [payeeName, setPayeeName] = useState(DEFAULT_PAYEE)
  const [bankName, setBankName] = useState('Axis Bank')
  const [bankAccountNo, setBankAccountNo] = useState('921020037841489')
  const [bankIfsc, setBankIfsc] = useState('UTIB0000000')
  const [bankHolder, setBankHolder] = useState('MURTUJA MOHAMMADHUSSAIN HAMID')
  const [copiedBankField, setCopiedBankField] = useState('')
  const [showDirectBankCard, setShowDirectBankCard] = useState(false)
  const [gatewayEnabled, setGatewayEnabled] = useState(false)
  const [gatewayProvider, setGatewayProvider] = useState('youpi')
  const [gatewayKeyId, setGatewayKeyId] = useState('')
  const [youpiUrl, setYoupiUrl] = useState(import.meta.env?.VITE_YOUPI_PG_URL || 'http://localhost:7000')
  const [youpiMerchantId, setYoupiMerchantId] = useState(import.meta.env?.VITE_YOUPI_MERCHANT_ID || '')
  const [youpiApiKey, setYoupiApiKey] = useState(import.meta.env?.VITE_YOUPI_PG_API_KEY || '')
  const [processingGateway, setProcessingGateway] = useState(false)
  const [title, setTitle] = useState('Monthly Thali Contribution')
  const [paymentsEnabled, setPaymentsEnabled] = useState(true)

  const [sessionUser, setSessionUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [balance, setBalance] = useState(null)
  const [currentMonthPayment, setCurrentMonthPayment] = useState(null)

  const [amount, setAmount] = useState('')
  const [utrNumber, setUtrNumber] = useState('')
  const [submittingUtr, setSubmittingUtr] = useState(false)
  const [copied, setCopied] = useState(false)
  const [opening, setOpening] = useState(false)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const tapGapRef = useRef(0)
  const copiedTimerRef = useRef(null)
  const [themeId] = useState(() => localStorage.getItem('almawaid_theme') || 'dark')

  useEffect(() => () => clearTimeout(copiedTimerRef.current), [])

  // ── Load Settings & User Payment Status ──
  useEffect(() => {
    let alive = true
    const run = async () => {
      try {
        let userObj = null
        try {
          const { data } = await supabase.auth.getUser()
          userObj = data?.user || null
          if (alive) setSessionUser(userObj)
        } catch { /* offline / guest */ }

        const { data: rows, error: cfgErr } = await supabase
          .from('app_settings')
          .select('key,value')
          .in('key', [
            'upi_id', 'upi_id_2', 'upi_mc', 'upi_payee_name', 'default_payment_due',
            'payment_title', 'payment_enabled', 'bank_name', 'bank_account_no', 'bank_ifsc', 'bank_holder',
            'payment_gateway_enabled', 'payment_gateway_provider', 'razorpay_key_id', 'youpi_pg_url', 'youpi_merchant_id', 'youpi_pg_api_key'
          ])
        if (!alive) return
        if (cfgErr) setLoadError('Could not verify receiver UPI ID. Showing default.')

        const map = {}
          ; (rows || []).forEach(r => { map[r.key] = r.value })
        setReceiverVpa(String(map.upi_id || '').trim())
        if (map.upi_id_2) setFallbackUpiId(String(map.upi_id_2).trim())
        if (map.upi_mc) setMerchantCode(String(map.upi_mc).trim())
        if (map.upi_payee_name) setPayeeName(String(map.upi_payee_name).trim())
        if (map.bank_name) setBankName(String(map.bank_name).trim())
        if (map.bank_account_no) setBankAccountNo(String(map.bank_account_no).trim())
        if (map.bank_ifsc) setBankIfsc(String(map.bank_ifsc).trim())
        if (map.bank_holder) setBankHolder(String(map.bank_holder).trim())
        if (map.payment_gateway_enabled != null) setGatewayEnabled(String(map.payment_gateway_enabled) === 'true')
        if (map.payment_gateway_provider) setGatewayProvider(String(map.payment_gateway_provider).trim())
        if (map.razorpay_key_id) setGatewayKeyId(String(map.razorpay_key_id).trim())
        if (map.youpi_pg_url) setYoupiUrl(String(map.youpi_pg_url).trim())
        if (map.youpi_merchant_id) setYoupiMerchantId(String(map.youpi_merchant_id).trim())
        if (map.youpi_pg_api_key) setYoupiApiKey(String(map.youpi_pg_api_key).trim())
        if (map.payment_title) setTitle(String(map.payment_title).trim())
        if (map.payment_enabled != null) setPaymentsEnabled(String(map.payment_enabled) !== 'false')

        const due = Number(map.default_payment_due)
        const safeDue = Number.isFinite(due) && due > 0 ? due : DEFAULT_DUE

        if (!userObj) {
          setAmount(String(safeDue))
        } else {
          const currentMonth = monthKeyOf(new Date())
          const [statsRes, payRes] = await Promise.all([
            supabase.from('user_stats')
              .select('user_id, name, thali_number, email, payment_exempt')
              .eq('user_id', userObj.id)
              .maybeSingle(),
            supabase.from('user_payments')
              .select('*')
              .eq('user_id', userObj.id)
              .order('created_at', { ascending: false }),
          ])
          if (!alive) return
          setProfile(statsRes.data || null)

          const monthPays = (payRes.data || []).filter(p => p.created_at && monthKeyOf(new Date(p.created_at)) === currentMonth)
          const latestMonthPay = monthPays[0] || null
          setCurrentMonthPayment(latestMonthPay)

          const paid = monthPays.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
          const owed = Math.max(0, Number((safeDue - paid).toFixed(2)))
          setBalance(owed)
          setAmount(statsRes.data?.payment_exempt || owed <= 0 ? '' : String(owed))
        }
      } catch {
        if (alive) setLoadError('Could not load payment settings.')
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => { alive = false }
  }, [])

  const receiver = isValidVpa(receiverVpa) ? receiverVpa : DEFAULT_RECEIVER
  const activeReceiverVpa = (selectedUpiSlot === 'backup' && fallbackUpiId?.trim()) ? fallbackUpiId.trim() : receiver
  const receiverIsConfigured = isValidVpa(activeReceiverVpa)

  const numericAmount = Math.max(0, parseFloat(amount) || 0)
  const amountValid = Number.isFinite(numericAmount) && numericAmount >= 1 && numericAmount <= UPI_TXN_LIMIT
  const canCopy = paymentsEnabled && receiverIsConfigured && !loading

  // Full UPI Deep-Link
  const upiUri = useMemo(() => {
    return generateUpiString({
      upiId: activeReceiverVpa,
      payeeName: payeeName || 'MURTUJA MOHAMMADHUSSAIN HAMID',
      amount: amountValid ? numericAmount : undefined,
      note: 'Thali Dues', // Clean note avoids triggering spam filters
      mc: merchantCode
    })
  }, [activeReceiverVpa, payeeName, amountValid, numericAmount, merchantCode])

  const flashCopied = useCallback(() => {
    setCopied(true)
    clearTimeout(copiedTimerRef.current)
    copiedTimerRef.current = setTimeout(() => setCopied(false), 2500)
  }, [])

  const copyReceiver = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeReceiverVpa)
      return true
    } catch {
      try {
        const ta = document.createElement('textarea')
        ta.value = activeReceiverVpa
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        return ok
      } catch { return false }
    }
  }, [activeReceiverVpa])

  const handleCopy = async () => {
    if (!paymentsEnabled) {
      toast.error('Payments are currently paused. Please contact management.')
      return
    }
    if (!receiverIsConfigured) {
      toast.error('Receiver UPI ID is not configured.')
      return
    }
    if (Date.now() - tapGapRef.current < 1200) return
    tapGapRef.current = Date.now()

    const ok = await copyReceiver()
    setNotice('copy')
    if (ok) {
      flashCopied()
      toast.success(`Copied ${activeReceiverVpa} to clipboard!`, { duration: 4000 })
    }
  }

  const handleCopyBankField = async (field, val) => {
    if (!val) return
    try {
      await navigator.clipboard.writeText(String(val).trim())
      setCopiedBankField(field)
      toast.success(`Copied: ${val}`)
      setTimeout(() => setCopiedBankField(''), 2500)
    } catch {
      toast('Copied!', { icon: '📋' })
    }
  }

  const handleOpenUpi = async (app = 'upi') => {
    if (!paymentsEnabled) {
      toast.error('Payments are currently paused.')
      return
    }
    if (!receiverIsConfigured) {
      toast.error('Receiver UPI ID is not configured.')
      return
    }
    if (loading || opening) return

    if (app === 'gpay_number') {
      try {
        await navigator.clipboard.writeText('6375250267')
        toast.success('📱 Copied 6375250267! In Google Pay, tap "Pay phone number" and paste it to pay.', { duration: 6000 })
      } catch {
        toast('Copied 6375250267!', { icon: '📋' })
      }
      await launchUpiApp(null, 'gpay_number', numericAmount || DEFAULT_DUE, '6375250267')
      return
    }

    setOpening(true)
    const opened = await launchUpiApp(upiUri, app, numericAmount || DEFAULT_DUE)
    setOpening(false)

    if (!opened) {
      setNotice('copy')
      toast.error('Could not open UPI app. Copy UPI ID or scan the QR code.', { duration: 5000 })
      return
    }
    setNotice('open')
    toast.success(`Opening your UPI app...`, { duration: 4000 })
  }

  // ── UPI Payment Gateway (`YouPI-PG` V2 or Razorpay) ──
  const handlePayWithGateway = async () => {
    const useYoupi = gatewayProvider === 'youpi' || (!gatewayKeyId && Boolean(youpiUrl))
    if (useYoupi && !youpiUrl) {
      toast.error('YouPI-PG URL is not configured.')
      return
    }
    if (!useYoupi && !gatewayKeyId) {
      toast.error('Payment Gateway Key ID is not configured.')
      return
    }
    setProcessingGateway(true)
    try {
      const recordVerifiedPayment = async (refId, methodLabel, noteDetail) => {
        toast.success('🎉 Payment successful! Creating verified receipt...')
        if (sessionUser?.id) {
          try {
            const payload = {
              user_id: sessionUser.id,
              user_name: profile?.name || 'Member',
              user_email: profile?.email || sessionUser.email || '',
              thali_number: profile?.thali_number ? String(profile.thali_number) : '',
              amount: numericAmount || DEFAULT_DUE,
              currency: 'INR',
              status: 'verified',
              transaction_ref: refId,
              upi_id: receiver,
              payee_name: payeeName,
              payment_method: methodLabel,
              note: `${title} - ${noteDetail}`,
              created_at: new Date().toISOString()
            }
            const { data, error } = await supabase.from('user_payments').insert([payload]).select().single()
            if (!error && data) {
              setCurrentMonthPayment(data)
              toast.success('Receipt created! Contribution settled for this month. ✅')
            }
          } catch (e) {
            console.error('Record gateway payment error:', e)
          }
        }
      }

      if (useYoupi) {
        await openYoupiCheckout({
          gatewayUrl: youpiUrl,
          merchantId: youpiMerchantId,
          apiKey: youpiApiKey,
          amount: numericAmount || DEFAULT_DUE,
          description: `${title} - ${profile?.name || 'Member'}`,
          user: {
            name: profile?.name || sessionUser?.email?.split('@')[0] || 'Member',
            email: profile?.email || sessionUser?.email || '',
            phone: profile?.phone || '6375250267',
            thali_number: profile?.thali_number || '',
            id: sessionUser?.id
          },
          onSuccess: async (response) => {
            const ref = response.youpi_payment_id || response.order_id || `YPI_${Date.now()}`
            await recordVerifiedPayment(ref, 'UPI PG (YouPI-PG)', `YouPI-PG: ${ref}`)
          },
          onFailure: (err) => {
            if (!err?.dismissed) {
              toast.error(err?.message || 'Payment could not be completed via YouPI-PG.')
            }
          }
        })
      } else {
        await openRazorpayCheckout({
          keyId: gatewayKeyId,
          amount: numericAmount || DEFAULT_DUE,
          currency: 'INR',
          name: payeeName || 'Al-Mawaid',
          description: `${title} - ${profile?.name || 'Member'}`,
          user: {
            name: profile?.name || sessionUser?.email?.split('@')[0] || 'Member',
            email: profile?.email || sessionUser?.email || '',
            phone: profile?.phone || '6375250267',
            thali_number: profile?.thali_number || '',
            id: sessionUser?.id
          },
          onSuccess: async (response) => {
            const ref = response.razorpay_payment_id || `RZP_${Date.now()}`
            await recordVerifiedPayment(ref, 'Gateway (Google Pay / UPI)', `Razorpay: ${ref}`)
          },
          onFailure: (err) => {
            if (!err?.dismissed) {
              toast.error(err?.message || 'Payment could not be completed via gateway.')
            }
          }
        })
      }
    } catch (err) {
      console.error('Gateway checkout error:', err)
      toast.error(err?.message || 'Could not launch payment gateway. You can use Direct UPI below.')
    } finally {
      setProcessingGateway(false)
    }
  }

  // ── Save QR Image to Gallery / Downloads ──
  const handleSaveQrImage = () => {
    const canvas = document.getElementById('upi-pay-qr-canvas')
    if (!canvas) {
      toast.error('QR Code not ready.')
      return
    }
    try {
      const dataUrl = canvas.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `AlMawaid-UPI-QR.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      toast.success('QR saved to Gallery / Downloads! Open GPay/PhonePe and choose Upload from Gallery.')
    } catch {
      toast.error('Could not save QR image.')
    }
  }

  // ── Submit UTR Verification ──
  const handleSubmitUtr = async (e) => {
    e.preventDefault()
    if (!sessionUser) {
      toast.error('Please log in to submit UTR confirmation.')
      return
    }
    const cleanUtr = utrNumber.trim()
    if (!cleanUtr || cleanUtr.length < 4) {
      toast.error('Please enter the 12-digit UPI Ref / UTR number.')
      return
    }

    setSubmittingUtr(true)
    try {
      const payload = {
        user_id: sessionUser.id,
        user_name: profile?.name || sessionUser.email?.split('@')[0] || 'Member',
        user_email: profile?.email || sessionUser.email || '',
        thali_number: profile?.thali_number ? String(profile.thali_number) : '',
        amount: numericAmount || DEFAULT_DUE,
        currency: 'INR',
        status: 'submitted',
        transaction_ref: cleanUtr,
        upi_id: receiver,
        payee_name: payeeName,
        payment_method: 'UPI Pay',
        note: `${title} - Pay Page Submission`,
        created_at: new Date().toISOString()
      }

      const { data, error } = await supabase.from('user_payments').insert([payload]).select().single()
      if (error) throw error

      setCurrentMonthPayment(data)
      setUtrNumber('')
      toast.success('UTR submitted! Your payment is marked Under Review.')
    } catch (err) {
      console.error('Submit UTR error:', err)
      toast.error('Could not submit UTR. Please retry.')
    } finally {
      setSubmittingUtr(false)
    }
  }

  const t = THEMES[themeId] || THEMES.dark
  const labelStyle = {
    display: 'block', fontSize: 11.5, fontWeight: 800, letterSpacing: '0.14em',
    textTransform: 'uppercase', color: t.textSub, opacity: 0.8,
    fontFamily: "'DM Sans', sans-serif",
  }
  const mutedStyle = { margin: 0, fontSize: 12.5, color: t.textSub, opacity: 0.72, lineHeight: 1.6 }
  const amountLabel = amountValid ? `₹${formatInr(numericAmount)}` : 'the amount'

  return (
    <ThemeCtx.Provider value={t}>
      <div style={{
        minHeight: '100dvh', background: t.bgGrad, color: t.text,
        fontFamily: "'DM Sans','Segoe UI',-apple-system,sans-serif",
        position: 'relative', overflowX: 'hidden',
      }}>
        <GeoBg t={t} />
        <GlobalStyles />

        <main style={{
          position: 'relative', zIndex: 1, maxWidth: 440, margin: '0 auto',
          padding: 'calc(env(safe-area-inset-top, 12px) + 20px) clamp(16px, 4vw, 22px) 48px',
        }}>
          {/* Header */}
          <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <button
              onClick={() => (window.history.length > 1 ? window.history.back() : (window.location.href = '/'))}
              aria-label="Go back"
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6, color: t.accent, flexShrink: 0 }}
            >
              <ChevronLeft size={20} />
            </button>
            <div style={{ flex: 1 }}>
              <h1 style={{
                margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '0.02em',
                color: t.accent, fontFamily: "'Playfair Display',serif",
              }}>
                Pay via UPI
              </h1>
              <p style={{ margin: '3px 0 0', fontSize: 12.5, color: t.textSub, opacity: 0.72 }}>
                {title} · 100% Free · 0% Commission
              </p>
            </div>
            <img
              src="/al-mawaid.png"
              alt=""
              style={{ width: 38, height: 38, objectFit: 'contain', opacity: 0.95 }}
            />
          </header>

          {loadError && (
            <div style={{
              marginBottom: 14, padding: '11px 13px', borderRadius: 12,
              background: 'rgba(220,60,60,0.09)', border: '1px solid rgba(220,60,60,0.28)',
              color: '#e05555', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />{loadError}
            </div>
          )}

          {/* Current Month Status Banner if applicable */}
          {currentMonthPayment?.status === 'verified' && (
            <div style={{
              marginBottom: 14, padding: '12px 14px', borderRadius: 12,
              background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.35)',
              color: '#34d399', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8
            }}>
              <CheckCircle2 size={18} />
              <span>Your contribution is settled for this month! ✅</span>
            </div>
          )}

          {currentMonthPayment?.status === 'submitted' && (
            <div style={{
              marginBottom: 14, padding: '12px 14px', borderRadius: 12,
              background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.35)',
              color: '#fbbf24', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8
            }}>
              <Clock size={18} />
              <span>UTR {currentMonthPayment.transaction_ref} submitted · Under Review 🕒</span>
            </div>
          )}

          {/* ── Main Payment Card ── */}
          <Card style={{ padding: '20px 18px', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <label htmlFor="upi-amount" style={labelStyle}>Amount</label>
              {balance !== null && balance > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(balance))}
                  style={{
                    background: 'none', border: 'none', padding: '2px 0', cursor: 'pointer',
                    color: t.accent, fontSize: 12, fontWeight: 800, fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  ₹{formatInr(balance)} due
                </button>
              )}
            </div>

            <div style={{
              display: 'flex', alignItems: 'center', gap: 4,
              marginTop: 6, paddingBottom: 8,
              borderBottom: `1px solid ${amountValid || amount === '' ? t.inputBorder : '#e05555'}`,
            }}>
              <span style={{ fontSize: 26, fontWeight: 700, color: t.accent, lineHeight: 1 }}>₹</span>
              <input
                id="upi-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                max={UPI_TXN_LIMIT}
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{
                  flex: 1, width: '100%', minWidth: 0, padding: 0,
                  background: 'transparent', border: 'none', outline: 'none',
                  color: t.text, fontSize: 36, fontWeight: 800, letterSpacing: '-0.02em',
                  fontFamily: "'DM Sans', sans-serif",
                }}
              />
            </div>

            {/* ── Primary vs Backup UPI Route Switcher ── */}
            {fallbackUpiId ? (
              <div style={{
                display: 'flex', gap: 6, marginTop: 14, marginBottom: 4, padding: 4, borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.05)', border: `1px solid ${t.border}`
              }}>
                <button
                  type="button"
                  onClick={() => setSelectedUpiSlot('primary')}
                  style={{
                    flex: 1, padding: '8px 10px', borderRadius: 9, border: 'none',
                    background: selectedUpiSlot === 'primary' ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'transparent',
                    color: selectedUpiSlot === 'primary' ? '#ffffff' : t.textSub,
                    fontWeight: 700, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5
                  }}
                >
                  <span>Primary UPI</span>
                  <span style={{ fontSize: 10, opacity: 0.85, fontFamily: 'monospace' }}>
                    ({(receiver || '').split('@')[1] || 'VPA'})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUpiSlot('backup')}
                  style={{
                    flex: 1, padding: '8px 10px', borderRadius: 9, border: 'none',
                    background: selectedUpiSlot === 'backup' ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'transparent',
                    color: selectedUpiSlot === 'backup' ? '#ffffff' : t.textSub,
                    fontWeight: 700, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5
                  }}
                >
                  <span>Backup UPI</span>
                  <span style={{ fontSize: 10, opacity: 0.85, fontFamily: 'monospace' }}>
                    ({(fallbackUpiId || '').split('@')[1] || 'Backup'})
                  </span>
                </button>
              </div>
            ) : null}

            {/* ── UPI Payment Gateway (YouPI-PG / Razorpay) ── */}
            {gatewayEnabled && ((gatewayProvider === 'youpi' && youpiUrl) || gatewayKeyId) ? (
              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  onClick={handlePayWithGateway}
                  disabled={processingGateway || !paymentsEnabled}
                  style={{
                    width: '100%', padding: '14px 18px', borderRadius: 14, border: 'none',
                    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)', color: '#ffffff',
                    fontSize: 15, fontWeight: 900, cursor: 'pointer', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', gap: 10,
                    boxShadow: '0 6px 20px rgba(16, 185, 129, 0.4)'
                  }}
                >
                  <ShieldCheck size={20} />
                  <span>
                    {processingGateway ? 'Launching Gateway…' : `Pay ₹${formatInr(numericAmount || DEFAULT_DUE)} with Google Pay / UPI (Verified)`}
                  </span>
                </button>
                <div style={{ textAlign: 'center', marginTop: 5, fontSize: 11, color: '#34d399', fontWeight: 600 }}>
                  🔒 Verified RBI Gateway • Zero Security Warnings on Google Pay • Automatic Receipt
                </div>
              </div>
            ) : null}

            {/* Official Google Pay Standee Card */}
            <div style={{ marginTop: 14 }}>
              <GooglePayStandeeCard
                qrId="upi-pay-qr-canvas"
                upiUri={upiUri}
                payeeName={payeeName}
                phoneNumber="+91 63752 50267"
                upiId={activeReceiverVpa}
                amount={amountValid ? numericAmount : undefined}
                size={195}
              />
            </div>

            {/* ── Google Pay "Risky Transaction" Safety Notice & Instant Bypass ── */}
            <div style={{
              marginTop: 12, marginBottom: 12, padding: '12px 14px', borderRadius: 14,
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(220, 38, 38, 0.05) 100%)',
              border: '1.5px solid rgba(239, 68, 68, 0.35)'
            }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#f87171', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                <AlertTriangle size={16} />
                <span>GPay says "This transaction may be risky"?</span>
              </div>
              <div style={{ fontSize: 11.5, color: t.textSub, lineHeight: 1.55 }}>
                Google Pay's AI blocks 1-tap browser links on some phones for anti-fraud safety. <strong>3 Ways to Pay Instantly without any block:</strong>
                <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div>👉 <strong>1. PhonePe or Paytm:</strong> Tap below — PhonePe &amp; Paytm do NOT block this payment.</div>
                  <div>👉 <strong>2. Save QR to Gallery:</strong> Save QR ➔ In GPay tap <strong>Scan QR</strong> ➔ <strong>Upload from Gallery</strong>.</div>
                  <div>👉 <strong>3. Pay to Phone Number:</strong> In GPay tap <strong>Pay phone number</strong> ➔ enter <strong>6375250267</strong>.</div>
                </div>
              </div>
            </div>

            {/* ── Recommended 1: Pay via PhonePe or Paytm (Zero Risk Block) ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <button
                type="button"
                onClick={() => handleOpenUpi('phonepe')}
                disabled={!canCopy || opening}
                style={{
                  padding: '12px 14px', borderRadius: 12, border: 'none',
                  background: 'linear-gradient(135deg, #5f259f 0%, #7c3aed 100%)', color: '#ffffff',
                  fontSize: 13.5, fontWeight: 800, cursor: canCopy ? 'pointer' : 'not-allowed', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6,
                  boxShadow: '0 4px 15px rgba(124, 58, 237, 0.35)'
                }}
              >
                <span>💜 Pay via PhonePe</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenUpi('paytm')}
                disabled={!canCopy || opening}
                style={{
                  padding: '12px 14px', borderRadius: 12, border: 'none',
                  background: 'linear-gradient(135deg, #002970 0%, #00baf2 100%)', color: '#ffffff',
                  fontSize: 13.5, fontWeight: 800, cursor: canCopy ? 'pointer' : 'not-allowed', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6,
                  boxShadow: '0 4px 15px rgba(0, 186, 242, 0.35)'
                }}
              >
                <span>💙 Pay via Paytm</span>
              </button>
            </div>

            {/* ── Recommended 2: Save QR Image Button ── */}
            <button
              type="button"
              onClick={handleSaveQrImage}
              style={{
                width: '100%', marginBottom: 10, padding: '12px 14px', borderRadius: 12,
                border: '1.5px solid rgba(16,185,129,0.4)', background: 'rgba(16,185,129,0.15)',
                color: '#34d399', fontSize: 13.5, fontWeight: 800, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                boxShadow: '0 2px 8px rgba(16,185,129,0.15)'
              }}
            >
              <Download size={16} />
              <span>Save QR to Gallery (Scan in GPay • 100% Success)</span>
            </button>

            {/* ── Recommended 3: Copy Mobile No & Open GPay ── */}
            <button
              type="button"
              onClick={() => handleOpenUpi('gpay_number')}
              disabled={!canCopy || opening}
              style={{
                width: '100%', marginBottom: 10, padding: '12px 14px', borderRadius: 12,
                border: '1.5px solid rgba(66, 133, 244, 0.4)', background: 'rgba(66, 133, 244, 0.12)',
                color: '#60a5fa', fontSize: 13.5, fontWeight: 800, cursor: canCopy ? 'pointer' : 'not-allowed',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
              }}
            >
              <span>📱 Copy Mobile No (6375250267) &amp; Open GPay</span>
            </button>

            {/* Direct 1-Tap Pay Button */}
            <Btn
              onClick={() => handleOpenUpi('upi')}
              disabled={!canCopy || opening}
              style={{ width: '100%', marginBottom: 10, padding: '13px 20px', fontSize: 14 }}
            >
              <Smartphone size={16} />
              {opening ? 'Opening UPI app…' : `Pay ₹${formatInr(numericAmount || DEFAULT_DUE)} via UPI Intent`}
            </Btn>

            {/* 1-Click WhatsApp Direct Pay Banner */}
            <button
              type="button"
              onClick={() => handleOpenUpi('whatsapp')}
              disabled={!canCopy || opening}
              style={{
                width: '100%', marginBottom: 10, padding: '12px 18px', borderRadius: 12, border: 'none',
                background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)', color: '#ffffff',
                fontSize: 13.5, fontWeight: 800, cursor: canCopy ? 'pointer' : 'not-allowed', display: 'flex',
                alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: '0 4px 15px rgba(37, 211, 102, 0.3)'
              }}
            >
              <Smartphone size={17} />
              <span>{opening ? 'Opening WhatsApp…' : `Pay ₹${formatInr(numericAmount || DEFAULT_DUE)} via WhatsApp (0% Fee)`}</span>
            </button>

            {/* Copy UPI ID Button */}
            <button
              type="button"
              onClick={handleCopy}
              disabled={!canCopy}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                marginTop: 10, padding: '11px 12px', borderRadius: 12,
                background: t.accentBg, border: `1px solid ${t.accentBorder}`,
                color: t.text, cursor: canCopy ? 'pointer' : 'not-allowed',
                textAlign: 'left', fontFamily: "'DM Sans', sans-serif",
              }}
            >
              <ShieldCheck size={16} color={t.accent} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 12 }}>
                <strong style={{ color: t.text }}>{payeeName}:</strong>{' '}
                <span style={{ color: t.accent, wordBreak: 'break-all' }}>{activeReceiverVpa}</span>
              </span>
              {copied ? <Check size={15} color={t.accent} /> : <Copy size={15} color={t.accent} />}
            </button>

            {/* ── Direct Bank Transfer (A/C + IFSC) Option ── */}
            <div style={{
              marginTop: 12, borderRadius: 14, overflow: 'hidden',
              background: 'rgba(255, 255, 255, 0.03)',
              border: `1.5px solid ${showDirectBankCard ? 'rgba(59, 130, 246, 0.5)' : t.border}`,
              transition: 'all 0.2s'
            }}>
              <div
                onClick={() => setShowDirectBankCard(prev => !prev)}
                style={{
                  padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  cursor: 'pointer', userSelect: 'none'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Building2 size={17} color="#60a5fa" />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: t.text }}>
                      Direct Bank Transfer (A/C + IFSC)
                    </div>
                    <div style={{ fontSize: 11, color: t.textSub }}>
                      100% Success • Use if UPI app or bank server declines PIN
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: 12, color: '#60a5fa', fontWeight: 700 }}>
                  {showDirectBankCard ? 'Hide ▲' : 'Show Details ▼'}
                </span>
              </div>

              {showDirectBankCard && (
                <div style={{ padding: '0 14px 14px 14px', borderTop: `1px solid ${t.border}`, fontSize: 12 }}>
                  <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>
                    <div>
                      <span style={{ color: t.textSub, fontSize: 11 }}>Account Holder:</span>
                      <div style={{ fontWeight: 700, color: t.text }}>{bankHolder || 'MURTUJA MOHAMMADHUSSAIN HAMID'}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>
                    <div>
                      <span style={{ color: t.textSub, fontSize: 11 }}>Account Number:</span>
                      <div style={{ fontWeight: 800, fontFamily: 'monospace', color: t.text, fontSize: 13 }}>
                        {bankAccountNo || '921020037841489'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyBankField('ac', bankAccountNo || '921020037841489')}
                      style={{
                        padding: '5px 12px', borderRadius: 6, border: 'none',
                        background: copiedBankField === 'ac' ? '#10b981' : 'rgba(59, 130, 246, 0.2)',
                        color: copiedBankField === 'ac' ? '#fff' : '#60a5fa',
                        fontSize: 11.5, fontWeight: 700, cursor: 'pointer'
                      }}
                    >
                      {copiedBankField === 'ac' ? 'Copied!' : 'Copy A/C'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>
                    <div>
                      <span style={{ color: t.textSub, fontSize: 11 }}>IFSC Code:</span>
                      <div style={{ fontWeight: 800, fontFamily: 'monospace', color: t.text, fontSize: 13 }}>
                        {bankIfsc || 'UTIB0000000'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyBankField('ifsc', bankIfsc || 'UTIB0000000')}
                      style={{
                        padding: '5px 12px', borderRadius: 6, border: 'none',
                        background: copiedBankField === 'ifsc' ? '#10b981' : 'rgba(59, 130, 246, 0.2)',
                        color: copiedBankField === 'ifsc' ? '#fff' : '#60a5fa',
                        fontSize: 11.5, fontWeight: 700, cursor: 'pointer'
                      }}
                    >
                      {copiedBankField === 'ifsc' ? 'Copied!' : 'Copy IFSC'}
                    </button>
                  </div>

                  <div style={{ padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.04)', marginBottom: 8 }}>
                    <span style={{ color: t.textSub, fontSize: 11 }}>Bank:</span>
                    <div style={{ fontWeight: 700, color: t.text }}>{bankName || 'Axis Bank'}</div>
                  </div>

                  <div style={{ fontSize: 11, color: t.textSub, lineHeight: 1.5 }}>
                    💡 In Google Pay, PhonePe, or Paytm, tap <strong>"To Bank A/C"</strong>, paste Account No &amp; IFSC, and transfer ₹{formatInr(numericAmount || DEFAULT_DUE)}. Then enter the 12-digit UTR below.
                  </div>
                </div>
              )}
            </div>

            {/* Clear Guidance on GPay "Bank Server Down / Declined After PIN" */}
            <div style={{
              marginTop: 12, padding: '11px 13px', borderRadius: 12,
              background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)',
              color: t.textSub, fontSize: 11.5, lineHeight: 1.55
            }}>
              <strong style={{ color: '#fbbf24', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4, fontSize: 12 }}>
                <AlertTriangle size={15} /> GPay says "Bank Server Down" or "Declined after PIN"?
              </strong>
              <span>
                1. <strong>Self-Transfer rule:</strong> NPCI strictly blocks paying your own account if your phone is linked to 6375250267. Test from another family member's phone.<br />
                2. <strong>Bank switch downtime:</strong> Axis Bank's server may be temporarily busy. Tap <strong>Backup UPI</strong> above or <strong>Direct Bank Transfer</strong> to pay with 100% guarantee.
              </span>
            </div>

            {/* Notice for First-Time Payers Seeing Bank Risk Warnings */}
            <div style={{
              marginTop: 12, padding: '10px 12px', borderRadius: 10,
              background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.25)',
              color: t.textSub, fontSize: 11.5, lineHeight: 1.45
            }}>
              <strong style={{ color: t.text, display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                <span>💡</span> Seeing "Transaction is Risky" or blocked on your phone?
              </strong>
              <span>
                UPI apps flag 1-tap browser links for some first-time payees. <strong>Fix:</strong> Tap <strong>Save QR to Gallery</strong> above ➔ Open GPay/PhonePe ➔ Scan QR ➔ <strong>Upload from Gallery</strong> to pay without any warning.
              </span>
            </div>
          </Card>

          {/* Verification Section */}
          <Card style={{ padding: '16px 18px', marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: t.textSub, marginBottom: 8 }}>
              After paying, enter the 12-digit UPI Ref / UTR No:
            </label>
            <form onSubmit={handleSubmitUtr} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                maxLength={16}
                placeholder="e.g. 429810394812"
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))}
                style={{
                  flex: 1, padding: '10px 12px', borderRadius: 10,
                  border: `1px solid ${t.border}`, background: t.inputBg,
                  color: t.text, fontSize: 13, fontFamily: 'monospace', outline: 'none'
                }}
              />
              <button
                type="submit"
                disabled={submittingUtr || !utrNumber.trim()}
                style={{
                  padding: '10px 16px', borderRadius: 10, border: 'none',
                  background: 'linear-gradient(135deg, #3b82f6, #2563eb)', color: '#fff',
                  fontSize: 12.5, fontWeight: 800, cursor: 'pointer'
                }}
              >
                {submittingUtr ? 'Marking…' : 'Mark Paid'}
              </button>
            </form>
          </Card>

          <p style={{ margin: '12px 2px 0', ...mutedStyle, textAlign: 'center' }}>
            Direct bank-to-bank UPI payment. 0% platform fee, 100% free.
          </p>
        </main>
      </div>
    </ThemeCtx.Provider>
  )
}
