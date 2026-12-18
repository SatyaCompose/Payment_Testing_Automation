import { test, expect } from '../../fixtures';
import { TEST_CARDS } from '../../utils/testCards';
import { getFirstAvailableGiftCard } from '../../utils/giftCards';
import { GIFT_CARD_MAX_AUD } from '../../fixtures/testData';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';

const TEST_ID = '6.2-cc-gift-card-fail-then-succeed';

/**
 * Test Case 6.2 (Credit Card tab) as the regression doc runs it now: a gift
 * card covers part of the order and the card pays the remainder. No failed
 * attempt first. (The frozen 06-gift-cards 6.2 still expects a decline that
 * the sandbox no longer gives: it approves the "declined" card 4000…0002.)
 */
test.describe('CC · Discounts (gift card + card)', () => {
  test('6.2 Gift card, card pays the remainder', async ({ flow, paymentPage, confirmationPage }, testInfo) => {
    const giftCardCode = await getFirstAvailableGiftCard();
    testInfo.annotations.push({ type: 'gift-card', description: giftCardCode });
    const config: CheckoutFlowConfig = {
      userType: 'guest-existing-email',
      shipping: 'standard',
      region: 'AU',
      payment: 'credit-card',
      giftCard: { number: giftCardCode, pin: process.env.GIFT_CARD_PIN },
      minCartTotalAud: GIFT_CARD_MAX_AUD, // card covers up to $200, so the CC pays a non-zero rest
    };
    await flow.arriveAtPayment(config);
    await paymentPage.fillCreditCard({
      number: TEST_CARDS.visa_approved.number,
      expiryMonth: '12',
      expiryYear: '2030',
      cvv: TEST_CARDS.visa_approved.cvv,
    });
    await paymentPage.submitCreditCard();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: TEST_ID, testInfo });
    expect(orderNumber).not.toBe('');
  });
});
