import { test, expect } from '../../fixtures';
import { requireGpayMode } from './guard';
import { blockFirstDispatchOrder, captureDispatchBlockedScreenshot } from '../../pages/payment/dispatchOrder';
import { recordCheckoutNetwork, captureNetworkScreenshot, waitForPaymentDeclined } from '../../pages/payment/networkLog';

const TEST_ID = '8.1-gp-dispatch-block-retry';

/**
 * Test Case 8.1 (Google pay tab): the first Dispatch Order call is blocked, so
 * the Google Pay payment is reversed and declined; the buyer retries Google Pay
 * in the same session and the order succeeds. Saves the declined page, the
 * confirmation, and a network-call screenshot for each attempt.
 */
test.describe('GP · Riskified · Dispatch Order failure & retry (with network evidence)', () => {
  test.beforeEach(() => requireGpayMode());

  test('8.1 Blocked dispatch reverses Google Pay; retry with Google Pay succeeds', async ({
    page,
    flow,
    paymentPage,
    confirmationPage,
    browserName,
  }, testInfo) => {
    test.skip(browserName === 'webkit', 'Google Pay is not supported on WebKit');
    const manualMs = Number(process.env.GPAY_MANUAL_TIMEOUT_MS) > 0 ? Number(process.env.GPAY_MANUAL_TIMEOUT_MS) : 180_000;

    const net = recordCheckoutNetwork(page);
    const { waitForReversal } = await blockFirstDispatchOrder(page);
    await flow.arriveAtPayment({ userType: 'guest-existing-email', shipping: 'standard', region: 'AU', payment: 'gpay' });

    // Attempt 1: the buyer pays in Google's sheet, but dispatch is blocked, so the
    // page never confirms. payWithGooglePay would wait out its timeout; the declined
    // message is the real end of this attempt, so wait for that instead.
    const firstAttempt = paymentPage.payWithGooglePay().catch(() => undefined);
    await waitForPaymentDeclined(page, manualMs + 60_000);
    expect((await waitForReversal(30_000)).status(), 'Google Pay payment reversed after the dispatch failure').toBeLessThan(300);
    expect(net.some((r) => /dispatchorder/.test(r.name) && r.status >= 500), 'dispatchorder was blocked').toBe(true);
    await captureDispatchBlockedScreenshot(page, TEST_ID, testInfo);
    await captureNetworkScreenshot(page, [...net], 'Attempt 1: Dispatch Order blocked → payment reversed', TEST_ID, 'network-declined', testInfo);
    const firstCount = net.length;

    // Attempt 2: dispatch is let through; same Google Pay details.
    await paymentPage.selectMethod('gpay');
    await paymentPage.payWithGooglePay();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: TEST_ID, testInfo });
    await captureNetworkScreenshot(page, net.slice(firstCount), `Attempt 2: order ${orderNumber} placed`, TEST_ID, 'network-success', testInfo);
    expect(orderNumber).not.toBe('');
    expect(net.slice(firstCount).some((r) => /dispatchorder/.test(r.name) && r.status < 300), 'dispatchorder succeeded on retry').toBe(true);
    await firstAttempt;
  });
});
