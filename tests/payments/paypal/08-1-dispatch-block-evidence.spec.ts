import { test, expect } from '../../fixtures';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';
import { TEST_CARDS } from '../../utils/testCards';
import { recordCheckoutNetwork, captureNetworkScreenshot } from '../../pages/payment/networkLog';

const TEST_ID = '8.1-pp-dispatch-block-retry';

/**
 * Test Case 8.1 (PayPal tab), with evidence: the first Dispatch Order call is
 * blocked, so the PayPal payment is reversed and declined; the buyer retries PayPal
 * in the same session and the order succeeds. Saves the declined page, the
 * confirmation, and a network-call screenshot for each attempt.
 */
test.describe('PP · Riskified · Dispatch Order failure & retry (with network evidence)', () => {
  test('8.1 Blocked dispatch reverses PayPal; retry with PayPal succeeds', async ({ page, flow, paymentPage, confirmationPage }, testInfo) => {
    test.skip(!process.env.PAYPAL_SANDBOX_EMAIL, 'PAYPAL_SANDBOX_EMAIL not set');
    const config: CheckoutFlowConfig = { userType: 'new-user', shipping: 'standard', region: 'AU', payment: 'paypal' };
    const pay = async () => {
      await paymentPage.payWithPayPal(process.env.PAYPAL_SANDBOX_EMAIL!, process.env.PAYPAL_SANDBOX_PASSWORD!);
    };

    const net = recordCheckoutNetwork(page);
    const { waitForReversal } = await paymentPage.blockFirstDispatchOrder();
    await flow.arriveAtPayment(config);

    // Attempt 1: dispatch is blocked, so the site reverses the payment and declines.
    await pay();
    // Screenshots before the checks: a failed PayPal reversal still leaves evidence for the developers.
    const reversal = await waitForReversal().catch(() => null);
    await paymentPage.captureDispatchBlockedScreenshot(TEST_ID, testInfo);
    const title = reversal ? 'Attempt 1: Dispatch Order blocked → payment reversed' : 'Attempt 1: Dispatch Order blocked → NO successful reversal within 180 s';
    await captureNetworkScreenshot(page, [...net], title, TEST_ID, 'network-declined', testInfo);
    expect(reversal?.status(), 'PayPal payment reversed after the dispatch failure').toBeLessThan(300);
    await paymentPage.expectPaymentDeclined();
    expect(net.some((r) => /dispatchorder/.test(r.name) && r.status >= 500), 'dispatchorder was blocked').toBe(true);
    const firstCount = net.length;

    // Attempt 2: dispatch is let through; same payment method.
    // Signed out of PayPal again, so the retry gets the login screen the PayPal step expects.
    await page.context().clearCookies({ domain: /paypal\.com$/ });
    await paymentPage.selectMethod('paypal');
    await pay();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: TEST_ID, testInfo });
    await captureNetworkScreenshot(page, net.slice(firstCount), `Attempt 2: order ${orderNumber} placed`, TEST_ID, 'network-success', testInfo);
    expect(orderNumber).not.toBe('');
    expect(net.slice(firstCount).some((r) => /dispatchorder/.test(r.name) && r.status < 300), 'dispatchorder succeeded on retry').toBe(true);
  });
});
