import { test, expect } from '../../fixtures';
import { requireGpayMode } from './guard';
import { getFirstAvailableGiftCard } from '../../utils/giftCards';
import { GIFT_CARD_MAX_AUD } from '../../fixtures/testData';

/**
 * Test Case 6.3 (Google pay tab) — promo code and gift card together, Google
 * Pay covers the remainder. The cart exceeds the gift card cap so Google Pay
 * still has a non-zero amount to pay.
 */
test.describe('GP · Discounts', () => {
  test.beforeEach(() => requireGpayMode());

  test('6.3 Apply promo code and gift card, pay remainder with Google Pay', async ({ flow, browserName }, testInfo) => {
    test.skip(browserName === 'webkit', 'Google Pay is not supported on WebKit');
    test.skip(!process.env.PROMO_CODE, 'PROMO_CODE not set');
    const giftCardCode = await getFirstAvailableGiftCard();
    testInfo.annotations.push({ type: 'gift-card', description: giftCardCode });

    const orderNumber = await flow.run({
      userType: 'guest-existing-email',
      shipping: 'standard',
      region: 'AU',
      payment: 'gpay',
      promoCode: process.env.PROMO_CODE,
      giftCard: { number: giftCardCode, pin: process.env.GIFT_CARD_PIN },
      minCartTotalAud: GIFT_CARD_MAX_AUD,
      testId: '6.3-gp-promo-gift-card',
      testInfo,
    });
    expect(orderNumber).not.toBe('');
  });
});
