import { test, expect } from '../../fixtures';
import { TEST_CARDS } from '../../utils/testCards';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';
import { DISPATCH_ORDER_URL } from '../../pages/payment/dispatchOrder';

/**
 * Cross-payment retry (Credit Card tab 7.2–7.3), with the failure screenshot:
 * Dispatch Order is blocked, so the card payment is reversed and declined; the
 * buyer then pays with another method in the same session. The decline is
 * checked by its own message text, not by role="alert". The staging sandbox
 * now approves the "declined" test card (4000…0002), so the failure comes from
 * the block, and the block stays on until the decline shows: submitCreditCard
 * clicks Pay twice, and a second call let through would place the order by card.
 */
test.describe('CC · Cross-payment retry (with failure screenshot)', () => {
  const baseConfig: CheckoutFlowConfig = {
    userType: 'guest-existing-email',
    shipping: 'standard',
    region: 'AU',
    payment: 'credit-card',
    minCartTotalAud: 100, // the 7.3 retry is Afterpay, which needs $100 or more
  };
  const FOLDER: Record<string, string> = { '7.2': '7.2-cc-fail-retry-paypal', '7.3': '7.3-cc-fail-retry-afterpay' };

  test.beforeEach(async ({ page, flow, paymentPage }, testInfo) => {
    let block = true;
    await page.route(DISPATCH_ORDER_URL, (route) =>
      block
        ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Simulated dispatch failure' }) })
        : route.continue(),
    );
    await flow.arriveAtPayment(baseConfig);
    await paymentPage.fillCreditCard({
      number: TEST_CARDS.visa_approved.number,
      expiryMonth: '12',
      expiryYear: '2030',
      cvv: TEST_CARDS.visa_approved.cvv,
    });
    // submitCreditCard may click Pay twice; each click creates a payment that is
    // blocked and then reversed. Wait until every one is reversed, so the page has
    // left "Processing your order" before the screenshot and the method switch.
    let created = 0;
    let reversed = 0;
    page.on('request', (r) => { if (/method=create/i.test(r.url())) created++; });
    page.on('response', (r) => { if (/method=reversal/i.test(r.url()) && r.status() < 300) reversed++; });
    await paymentPage.submitCreditCard();
    await expect.poll(() => created > 0 && reversed >= created, { timeout: 120_000 }).toBe(true);
    await paymentPage.expectPaymentDeclined();
    await paymentPage.captureDispatchBlockedScreenshot(FOLDER[testInfo.title.slice(0, 3)], testInfo);
    block = false;
  });

  test('7.2 CC fails → retry with PayPal (evidence)', async ({ paymentPage, confirmationPage }, testInfo) => {
    test.skip(!process.env.PAYPAL_SANDBOX_EMAIL, 'PAYPAL_SANDBOX_EMAIL not set');
    await paymentPage.selectMethod('paypal');
    await paymentPage.payWithPayPal(process.env.PAYPAL_SANDBOX_EMAIL!, process.env.PAYPAL_SANDBOX_PASSWORD!);
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: FOLDER['7.2'], testInfo });
    expect(orderNumber).not.toBe('');
  });

  test('7.3 CC fails → retry with Afterpay (evidence)', async ({ paymentPage, confirmationPage }, testInfo) => {
    test.skip(!process.env.AFTERPAY_SANDBOX_EMAIL, 'AFTERPAY_SANDBOX_EMAIL not set');
    await paymentPage.selectMethod('afterpay');
    await paymentPage.payWithAfterpay(process.env.AFTERPAY_SANDBOX_EMAIL!, process.env.AFTERPAY_SANDBOX_PASSWORD!);
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: FOLDER['7.3'], testInfo });
    expect(orderNumber).not.toBe('');
  });
});
