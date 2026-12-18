import { test, expect } from '../../fixtures';
import type { CheckoutFlowConfig } from '../../flows/CheckoutFlow';
import { TEST_CARDS } from '../../utils/testCards';
import { recordCheckoutNetwork, captureNetworkScreenshot } from '../../pages/payment/networkLog';

const TEST_ID = '8.1-cc-dispatch-block-retry';

/**
 * Test Case 8.1 (Credit Card tab), with evidence: the first Dispatch Order call is
 * blocked, so the Credit Card payment is reversed and declined; the buyer retries Credit Card
 * in the same session and the order succeeds. Saves the declined page, the
 * confirmation, and a network-call screenshot for each attempt.
 */
test.describe('CC · Riskified · Dispatch Order failure & retry (with network evidence)', () => {
  test('8.1 Blocked dispatch reverses Credit Card; retry with Credit Card succeeds', async ({ page, flow, paymentPage, confirmationPage }, testInfo) => {

    const config: CheckoutFlowConfig = { userType: 'guest-existing-email', shipping: 'standard', region: 'AU', payment: 'credit-card' };
    const pay = async () => {
      await paymentPage.fillCreditCard({ number: TEST_CARDS.visa_approved.number, expiryMonth: '12', expiryYear: '2030', cvv: TEST_CARDS.visa_approved.cvv });
      await paymentPage.submitCreditCard();
    };

    const net = recordCheckoutNetwork(page);
    const { waitForReversal } = await paymentPage.blockFirstDispatchOrder();
    await flow.arriveAtPayment(config);

    // Attempt 1: dispatch is blocked, so the site reverses the payment and declines.
    await pay();
    expect((await waitForReversal()).status(), 'Credit Card payment reversed after the dispatch failure').toBeLessThan(300);
    await paymentPage.expectPaymentDeclined();
    expect(net.some((r) => /dispatchorder/.test(r.name) && r.status >= 500), 'dispatchorder was blocked').toBe(true);
    await paymentPage.captureDispatchBlockedScreenshot(TEST_ID, testInfo);
    await captureNetworkScreenshot(page, [...net], 'Attempt 1: Dispatch Order blocked → payment reversed', TEST_ID, 'network-declined', testInfo);
    const firstCount = net.length;

    // Attempt 2: dispatch is let through; same card again.
    // The tile stays open after the decline (clicking it would close the form), and
    // submitCreditCard's own second click often places the retry by itself.
    const retried = await page.getByText(/thank you for your order/i).waitFor({ timeout: 30_000 }).then(() => true, () => false);
    if (!retried) await pay();
    const orderNumber = await confirmationPage.expectSuccess();
    await confirmationPage.captureScreenshot({ testId: TEST_ID, testInfo });
    await captureNetworkScreenshot(page, net.slice(firstCount), `Attempt 2: order ${orderNumber} placed`, TEST_ID, 'network-success', testInfo);
    expect(orderNumber).not.toBe('');
    expect(net.slice(firstCount).some((r) => /dispatchorder/.test(r.name) && r.status < 300), 'dispatchorder succeeded on retry').toBe(true);
  });
});
