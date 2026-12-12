// src/lib/paymentGateway.js
// ═════════════════════════════════════════════════════════════════════════════
// Official Payment Gateway Integration (Razorpay / Certified Aggregators)
// Resolves Google Pay "risky transaction" error by using RBI-certified merchant rails.
// Zero setup fee, zero annual maintenance fee, and direct bank settlement.
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Dynamically loads the official Razorpay checkout script.
 */
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false)
    if (window.Razorpay) return resolve(true)

    const existingScript = document.getElementById('razorpay-checkout-js')
    if (existingScript) {
      existingScript.onload = () => resolve(true)
      return
    }

    const script = document.createElement('script')
    script.id = 'razorpay-checkout-js'
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => {
      console.warn('[paymentGateway] Failed to load Razorpay checkout script.')
      resolve(false)
    }
    document.body.appendChild(script)
  })
}

/**
 * Launches the official Razorpay checkout modal with native Google Pay support.
 *
 * @param {Object} params
 * @param {string} params.keyId - Razorpay Key ID (rzp_live_... or rzp_test_...)
 * @param {number} params.amount - Amount in INR (e.g. 400 or 1500)
 * @param {string} params.currency - Default 'INR'
 * @param {string} params.name - Business / Organization name (e.g. 'Al-Mawaid')
 * @param {string} params.description - Payment description
 * @param {Object} params.user - User details { name, email, phone, thali_number }
 * @param {Function} params.onSuccess - Callback on payment success (receives response)
 * @param {Function} params.onFailure - Callback on payment failure or dismissal
 */
export async function openRazorpayCheckout({
  keyId,
  amount,
  currency = 'INR',
  name = 'Al-Mawaid',
  description = 'Monthly Thali Contribution',
  user = {},
  onSuccess,
  onFailure
}) {
  if (!keyId) {
    throw new Error('Razorpay Key ID is not configured.')
  }

  const loaded = await loadRazorpayScript()
  if (!loaded || !window.Razorpay) {
    throw new Error('Could not load secure payment gateway. Please check your internet connection.')
  }

  const numericAmount = Math.max(1, Math.round(Number(amount) * 100)) // Amount in Paise (e.g. 40000 for ₹400)

  return new Promise((resolve, reject) => {
    const options = {
      key: keyId.trim(),
      amount: numericAmount,
      currency: currency || 'INR',
      name: name || 'Al-Mawaid',
      description: description || 'Monthly Thali Contribution',
      image: '/al-mawaid.png',
      notes: {
        thali_number: String(user?.thali_number || ''),
        user_id: String(user?.user_id || user?.id || '')
      },
      prefill: {
        name: user?.name || '',
        email: user?.email || '',
        contact: user?.phone || '6375250267'
      },
      theme: {
        color: '#10b981',
        backdrop_color: 'rgba(0, 0, 0, 0.7)'
      },
      handler: function (response) {
        if (onSuccess) onSuccess(response)
        resolve(response)
      },
      modal: {
        ondismiss: function () {
          const err = { dismissed: true, message: 'Payment cancelled by user.' }
          if (onFailure) onFailure(err)
          resolve(err)
        }
      }
    }

    try {
      const rzp = new window.Razorpay(options)
      rzp.on('payment.failed', function (response) {
        const err = response.error || { message: 'Payment failed' }
        if (onFailure) onFailure(err)
        reject(err)
      })
      rzp.open()
    } catch (err) {
      if (onFailure) onFailure(err)
      reject(err)
    }
  })
}

/**
 * Creates a payment session on the official YouPI-PG V2 gateway
 * (https://github.com/youpi-pg/YouPI-PG — POST /api/v1/payments).
 */
export async function createYoupiPayment({
  gatewayUrl = 'http://localhost:7000',
  merchantId,
  apiKey,
  orderId,
  amount,
  method = 'MANUAL_UPI',
  description = 'Monthly Thali Contribution',
  returnUrl,
  user = {}
}) {
  if (!gatewayUrl) throw new Error('YouPI-PG Gateway URL is not configured.')

  const baseUrl = String(gatewayUrl).replace(/\/$/, '')
  const formattedAmount = Math.max(1, Number(amount)).toFixed(2)
  const resolvedOrderId =
    orderId || `MAWAID-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`

  const headers = {
    'Content-Type': 'application/json',
    'Idempotency-Key': `idem_${resolvedOrderId}`
  }
  if (merchantId) headers['X-Merchant-Id'] = String(merchantId).trim()
  if (apiKey) headers['X-Merchant-Key'] = String(apiKey).trim()

  const customer = {}
  if (user?.name) customer.name = String(user.name).slice(0, 100)
  if (user?.email) customer.email = String(user.email)
  if (user?.phone) customer.phoneNumber = String(user.phone).slice(0, 20)

  const res = await fetch(`${baseUrl}/api/v1/payments`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      orderId: resolvedOrderId,
      amount: formattedAmount,
      currency: 'INR',
      ...(method ? { method } : {}),
      ...(Object.keys(customer).length > 0 ? { customer } : {}),
      description: String(description).slice(0, 120),
      ...(returnUrl ? { returnUrl } : {}),
      metadata: {
        thali_number: String(user?.thali_number || ''),
        user_id: String(user?.user_id || user?.id || '')
      }
    })
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data?.error?.message || data?.message || `YouPI-PG error (${res.status})`)
  }
  return data
}

/**
 * Launches the YouPI-PG V2 hosted checkout in a popup window and polls
 * `GET /api/v1/payments/{id}` until SUCCESS / FAILED / EXPIRED / CANCELLED.
 */
export async function openYoupiCheckout({
  gatewayUrl = 'http://localhost:7000',
  merchantId,
  apiKey,
  amount,
  description = 'Monthly Thali Contribution',
  orderId,
  returnUrl,
  user = {},
  pollIntervalMs = 2000,
  onSuccess,
  onFailure
}) {
  const baseUrl = String(gatewayUrl || 'http://localhost:7000').replace(/\/$/, '')
  const session = await createYoupiPayment({
    gatewayUrl: baseUrl,
    merchantId,
    apiKey,
    orderId,
    amount,
    description,
    returnUrl,
    user
  })

  const paymentId = session.paymentId || session.id
  const checkoutUrl = session.checkoutUrl || `${baseUrl}/checkout/${paymentId}`
  const popup =
    typeof window !== 'undefined'
      ? window.open(checkoutUrl, 'youpi_pg_checkout', 'width=460,height=720,noopener=no')
      : null

  return new Promise((resolve, reject) => {
    let settled = false
    const startTime = Date.now()
    const maxWaitMs = 15 * 60 * 1000

    const finishSuccess = (statusData) => {
      if (settled) return
      settled = true
      clearInterval(timer)
      try { popup?.close?.() } catch { /* ignore */ }
      const result = {
        youpi_payment_id: statusData.paymentId || paymentId,
        order_id: statusData.orderId || session.orderId,
        verification_level: statusData.verificationLevel ?? null,
        method: statusData.method || 'UPI',
        payment: statusData
      }
      if (onSuccess) onSuccess(result)
      resolve(result)
    }

    const finishFailure = (err, shouldReject = false) => {
      if (settled) return
      settled = true
      clearInterval(timer)
      if (onFailure) onFailure(err)
      if (shouldReject) reject(err)
      else resolve(err)
    }

    const checkStatus = async () => {
      try {
        const res = await fetch(`${baseUrl}/api/v1/payments/${encodeURIComponent(paymentId)}`)
        if (!res.ok) return null
        return await res.json()
      } catch {
        return null
      }
    }

    const cancelSession = async () => {
      try {
        await fetch(`${baseUrl}/api/v1/checkout/${encodeURIComponent(paymentId)}/cancel`, {
          method: 'POST'
        })
      } catch { /* best-effort slot release */ }
    }

    const timer = setInterval(async () => {
      if (settled) return

      const statusData = await checkStatus()
      const status = statusData?.status
      if (status === 'SUCCESS' || status === 'SUCCEEDED') {
        finishSuccess(statusData)
        return
      }
      if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED') {
        finishFailure(
          { message: `Payment ${status.toLowerCase()}.`, status },
          true
        )
        return
      }

      if (popup && popup.closed) {
        const finalCheck = await checkStatus()
        if (finalCheck?.status === 'SUCCESS' || finalCheck?.status === 'SUCCEEDED') {
          finishSuccess(finalCheck)
        } else {
          void cancelSession()
          finishFailure({ dismissed: true, message: 'Payment window closed.' }, false)
        }
        return
      }

      if (Date.now() - startTime > maxWaitMs) {
        finishFailure({ message: 'Payment timed out.' }, true)
      }
    }, pollIntervalMs)
  })
}
