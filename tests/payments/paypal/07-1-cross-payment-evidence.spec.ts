import { test, expect } from '../../fixtures';
import { TEST_CARDS } from '../../utils/testCards';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';

const FOLDER = '7.1-pp-fail-retry-cc';

/**
 * Test Case 7.1 (PayPal tab): the PayPal payment fails because the first
 * Dispatch Order call is blocked; the buyer then pays by card in the same
 * session. Unlike 07-cross-payment, this does not require the PayPal reversal
 * call to return 2xx: staging's reversal often answers 599 (Frontastic's 10 s
 * cut-off) while the hold is in fact released, and the checkout is ready for
 * another method either way. The end of the failure handling is the site's own
 * checkout/riskifiedDenied call, so the test waits for that instead.
 */
test.describe('PP · Cross-payment retry (failure handled, any reversal status)', () => {
  const config: CheckoutFlowConfig = {
    userType: 'new-user', // fresh cart each run: a blocked dispatch leaves the cart unordered
    shipping: 'standard',
    region: 'AU',
    payment: 'paypal',
  };

  test('7.1 PayPal fails → retry with Credit Card (evidence)', async ({ page, flow, paymentPage, confirmationPage }, testInfo) => {
    test.skip(!process.env.PAYPAL_SANDBOX_EMAIL, 'PAYPAL_SANDBOX_EMAIL not set');
    await paymentPage.blockFirstDispatchOrder();
    await flow.arriveAtPayment(config);
    const failureHandled = page.waitForResponse((r) => /checkout\/riskifiedDenied/i.test(r.url()), { timeout: 240_000 });
    await paymentPage.payWithPayPal(process.env.PAYPAL_SANDBOX_EMAIL!, process.env.PAYPAL_SANDBOX_PASSWORD!);
    await failureHandled;
    await paymentPage.captureDispatchBlockedScreenshot(FOLDER, testInfo);

    await paymentPage.selectMethod('credit-card');
    await paymentPage.fillCreditCard({
      number: TEST_CARDS.visa_approved.number,
      expiryMonth: '12',
      expiryYear: '2030',
      cvv: TEST_CARDS.visa_approved.cvv,
    });
    await paymentPage.submitCreditCard();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: FOLDER, testInfo });
    expect(orderNumber).not.toBe('');
  });
});
