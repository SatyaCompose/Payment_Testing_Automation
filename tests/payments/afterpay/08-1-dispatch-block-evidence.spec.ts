import { test, expect } from '../../fixtures';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';
import { TEST_CARDS } from '../../utils/testCards';
import { recordCheckoutNetwork, captureNetworkScreenshot } from '../../pages/payment/networkLog';

const TEST_ID = '8.1-ap-dispatch-block-retry';

/**
 * Test Case 8.1 (Afterpay tab), with evidence: the first Dispatch Order call is
 * blocked, so the Afterpay payment is reversed and declined; the buyer retries Afterpay
 * in the same session and the order succeeds. Saves the declined page, the
 * confirmation, and a network-call screenshot for each attempt.
 */
test.describe('AP · Riskified · Dispatch Order failure & retry (with network evidence)', () => {
  test('8.1 Blocked dispatch reverses Afterpay; retry with Afterpay succeeds', async ({ page, flow, paymentPage, confirmationPage }, testInfo) => {
    test.skip(!process.env.AFTERPAY_SANDBOX_EMAIL, 'AFTERPAY_SANDBOX_EMAIL not set');
    const config: CheckoutFlowConfig = { userType: 'new-user', shipping: 'standard', region: 'AU', payment: 'afterpay', minCartTotalAud: 100 };
    const pay = async () => {
      await paymentPage.payWithAfterpay(process.env.AFTERPAY_SANDBOX_EMAIL!, process.env.AFTERPAY_SANDBOX_PASSWORD!);
    };

    const net = recordCheckoutNetwork(page);
    const { waitForReversal } = await paymentPage.blockFirstDispatchOrder();
    await flow.arriveAtPayment(config);

    // Attempt 1: dispatch is blocked, so the site reverses the payment and declines.
    await pay();
    expect((await waitForReversal()).status(), 'Afterpay payment reversed after the dispatch failure').toBeLessThan(300);
    await paymentPage.expectPaymentDeclined();
    expect(net.some((r) => /dispatchorder/.test(r.name) && r.status >= 500), 'dispatchorder was blocked').toBe(true);
    await paymentPage.captureDispatchBlockedScreenshot(TEST_ID, testInfo);
    await captureNetworkScreenshot(page, [...net], 'Attempt 1: Dispatch Order blocked → payment reversed', TEST_ID, 'network-declined', testInfo);
    const firstCount = net.length;

    // Attempt 2: dispatch is let through; same payment method.
    await paymentPage.selectMethod('afterpay');
    await pay();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: TEST_ID, testInfo });
    await captureNetworkScreenshot(page, net.slice(firstCount), `Attempt 2: order ${orderNumber} placed`, TEST_ID, 'network-success', testInfo);
    expect(orderNumber).not.toBe('');
    expect(net.slice(firstCount).some((r) => /dispatchorder/.test(r.name) && r.status < 300), 'dispatchorder succeeded on retry').toBe(true);
  });
});
