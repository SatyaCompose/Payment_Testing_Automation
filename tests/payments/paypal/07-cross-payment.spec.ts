import { test, expect } from '../../fixtures';
import { TEST_CARDS } from '../../utils/testCards';
import { requireGpayMode } from '../gpay/guard';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';

/**
 * Cross-payment retry (PayPal tab 7.1–7.3): the PayPal payment fails because
 * the first Dispatch Order call is blocked; the site reverses the PayPal
 * authorisation and shows "Paypal payment declined…". The buyer then pays
 * with another method in the same session.
 */
test.describe('PP · Cross-payment retry', () => {
  const baseConfig: CheckoutFlowConfig = {
    userType: 'new-user', // fresh cart each run: a blocked dispatch leaves the cart unordered
    shipping: 'standard',
    region: 'AU',
    payment: 'paypal',
    minCartTotalAud: 100, // keeps the Afterpay retry inside its $100 minimum
  };

  // Screenshot folder per test id; the dispatch-blocked shot sits beside the confirmation.
  const FOLDER: Record<string, string> = { '7.1': '7.1-pp-fail-retry-cc', '7.2': '7.2-pp-fail-retry-gpay', '7.3': '7.3-pp-fail-retry-afterpay' };

  test.beforeEach(async ({ flow, paymentPage }, testInfo) => {
    test.skip(!process.env.PAYPAL_SANDBOX_EMAIL, 'PAYPAL_SANDBOX_EMAIL not set');
    const { waitForReversal } = await paymentPage.blockFirstDispatchOrder();
    await flow.arriveAtPayment(baseConfig);
    await paymentPage.payWithPayPal(process.env.PAYPAL_SANDBOX_EMAIL!, process.env.PAYPAL_SANDBOX_PASSWORD!);
    expect((await waitForReversal()).status(), 'PayPal payment reversed after the dispatch failure').toBeLessThan(300);
    await paymentPage.expectPaymentDeclined();
    await paymentPage.captureDispatchBlockedScreenshot(FOLDER[testInfo.title.slice(0, 3)], testInfo);
  });

  test('7.1 PayPal fails → retry with Credit Card', async ({ paymentPage, confirmationPage }, testInfo) => {
    await paymentPage.selectMethod('credit-card');
    await paymentPage.fillCreditCard({
      number: TEST_CARDS.visa_approved.number,
      expiryMonth: '12',
      expiryYear: '2030',
      cvv: TEST_CARDS.visa_approved.cvv,
    });
    await paymentPage.submitCreditCard();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: FOLDER['7.1'], testInfo });
    expect(orderNumber).not.toBe('');
  });

  test('7.2 PayPal fails → retry with Google Pay', async ({ paymentPage, confirmationPage, browserName }, testInfo) => {
    test.skip(browserName === 'webkit', 'Google Pay not supported on WebKit');
    requireGpayMode();
    await paymentPage.selectMethod('gpay');
    await paymentPage.payWithGooglePay();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: FOLDER['7.2'], testInfo });
    expect(orderNumber).not.toBe('');
  });

  test('7.3 PayPal fails → retry with Afterpay', async ({ paymentPage, confirmationPage }, testInfo) => {
    test.skip(!process.env.AFTERPAY_SANDBOX_EMAIL, 'AFTERPAY_SANDBOX_EMAIL not set');
    await paymentPage.selectMethod('afterpay');
    await paymentPage.payWithAfterpay(process.env.AFTERPAY_SANDBOX_EMAIL!, process.env.AFTERPAY_SANDBOX_PASSWORD!);
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: FOLDER['7.3'], testInfo });
    expect(orderNumber).not.toBe('');
  });
});
