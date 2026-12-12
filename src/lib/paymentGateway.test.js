import { describe, it, expect, vi, afterEach } from 'vitest'
import { openRazorpayCheckout, createYoupiPayment, openYoupiCheckout } from './paymentGateway'

describe('paymentGateway', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })
  it('throws error if keyId is missing', async () => {
    await expect(openRazorpayCheckout({ keyId: '', amount: 400 })).rejects.toThrow(
      'Razorpay Key ID is not configured.'
    )
  })

  it('opens Razorpay with correct options when window.Razorpay is available', async () => {
    const mockOpen = vi.fn()
    const mockOn = vi.fn()
    let capturedOptions = null

    class MockRazorpay {
      constructor(options) {
        capturedOptions = options
        this.open = mockOpen
        this.on = mockOn
      }
    }
    window.Razorpay = MockRazorpay

    // Launch checkout
    const promise = openRazorpayCheckout({
      keyId: 'rzp_test_12345',
      amount: 400,
      name: 'Al-Mawaid',
      user: { name: 'Hatim', email: 'hatim@test.com', thali_number: '108' }
    })

    // Allow async loadRazorpayScript microtask to resolve
    await Promise.resolve()

    expect(capturedOptions).not.toBeNull()
    expect(capturedOptions.key).toBe('rzp_test_12345')
    expect(capturedOptions.amount).toBe(40000) // ₹400 in paise
    expect(capturedOptions.currency).toBe('INR')
    expect(capturedOptions.prefill.name).toBe('Hatim')
    expect(mockOpen).toHaveBeenCalled()

    // simulate user dismissal
    capturedOptions.modal.ondismiss()
    await expect(promise).resolves.toEqual({ dismissed: true, message: 'Payment cancelled by user.' })

    delete window.Razorpay
  })

  it('throws error if YouPI-PG gatewayUrl is missing', async () => {
    await expect(
      createYoupiPayment({ gatewayUrl: '', amount: 400 })
    ).rejects.toThrow('YouPI-PG Gateway URL is not configured.')
  })

  it('creates a YouPI-PG V2 session and resolves on SUCCESS poll', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          paymentId: 'c7942127-14e3-469a-9e4a-9359a16f903a',
          orderId: 'MAWAID-1001',
          amount: '1500.00',
          amountPaise: '150000',
          currency: 'INR',
          status: 'INITIATED',
          checkoutUrl: 'http://localhost:7000/checkout/c7942127-14e3-469a-9e4a-9359a16f903a'
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          paymentId: 'c7942127-14e3-469a-9e4a-9359a16f903a',
          orderId: 'MAWAID-1001',
          status: 'SUCCESS',
          method: 'UPI',
          verificationLevel: 2
        })
      })
    vi.stubGlobal('fetch', fetchMock)

    const closeMock = vi.fn()
    vi.stubGlobal('open', vi.fn(() => ({ closed: false, close: closeMock })))

    const onSuccess = vi.fn()
    const result = await openYoupiCheckout({
      gatewayUrl: 'http://localhost:7000',
      merchantId: '00000000-0000-0000-0000-000000000001',
      orderId: 'MAWAID-1001',
      amount: 1500,
      pollIntervalMs: 10,
      user: { name: 'Hatim', thali_number: '108' },
      onSuccess
    })

    const [, createInit] = fetchMock.mock.calls[0]
    expect(JSON.parse(createInit.body)).toMatchObject({
      orderId: 'MAWAID-1001',
      amount: '1500.00',
      currency: 'INR'
    })
    expect(createInit.headers['X-Merchant-Id']).toBe('00000000-0000-0000-0000-000000000001')
    expect(result.youpi_payment_id).toBe('c7942127-14e3-469a-9e4a-9359a16f903a')
    expect(result.verification_level).toBe(2)
    expect(onSuccess).toHaveBeenCalledWith(result)
    expect(closeMock).toHaveBeenCalled()
  })
})
