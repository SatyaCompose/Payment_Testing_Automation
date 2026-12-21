import { Page, TestInfo, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import type { PaymentMethod } from '../fixtures/testData';
import { applyPromoCode, applyGiftCard } from './payment/promoAndGiftCard';
import { selectMethod, expectPaymentError } from './payment/methodSelector';
import { fillCreditCard, submitCreditCard, CardDetails } from './payment/cybersourceCard';
import { payWithPayPal, payWithAfterpay, payWithGooglePay } from './payment/alternatePayments';
import { blockFirstDispatchOrder, expectPaymentDeclined, captureDispatchBlockedScreenshot } from './payment/dispatchOrder';

export type { CardDetails };

/**
 * KWH payment step. Cybersource CC fields live inside an iframe.
 * Promo code + gift card entry live above the method selector.
 *
 * The class is a thin facade over focused helpers in `./payment/`.
 * Public API is preserved — spec files and CheckoutFlow call these methods
 * directly.
 */
export class PaymentPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  private logMsg = (message: string): void => this.log(message);

  // ---------- Promo / gift card ----------
  async applyPromoCode(code: string): Promise<void> {
    await applyPromoCode(this.page, code);
  }

  async applyGiftCard(cardNumber: string, pin?: string): Promise<void> {
    await applyGiftCard(this.page, cardNumber, pin);
  }

  /**
   * Success reads "Gift card ending in XXXX applied: Remaining balance…". The
   * frozen applyGiftCard check also accepts "Giftcard balance is $0.0" (an empty
   * card), which let a test pay the whole cart with another method.
   */
  async expectGiftCardApplied(): Promise<void> {
    await expect(this.page.getByText(/gift\s*card\s*ending\s*in\s*\w+\s*applied/i)).toBeVisible({ timeout: 12_000 });
  }

  // ---------- Method selector ----------
  async selectMethod(method: PaymentMethod): Promise<void> {
    await selectMethod(this.page, this.logMsg, method);
  }

  // ---------- Cybersource (iframe) ----------
  async fillCreditCard(card: CardDetails): Promise<void> {
    await fillCreditCard(this.page, this.logMsg, card);
  }

  async submitCreditCard(): Promise<void> {
    await submitCreditCard(this.page, this.logMsg);
  }

  /** Clicks Pay once, with no retry click, so a blocked dispatch makes exactly one payment attempt. */
  async submitCreditCardOnce(): Promise<void> {
    await submitCreditCard(this.page, this.logMsg, { once: true });
  }

  // ---------- PayPal (popup) ----------
  async payWithPayPal(email: string, password: string): Promise<void> {
    await payWithPayPal(this.page, email, password);
  }

  // ---------- Afterpay (redirect) ----------
  async payWithAfterpay(email: string, password: string): Promise<void> {
    await payWithAfterpay(this.page, email, password);
  }

  // ---------- Google Pay (iframe from pay.google.com) ----------
  async payWithGooglePay(): Promise<void> {
    await payWithGooglePay(this.page);
  }

  // ---------- Dispatch Order failure (site reverses the payment) ----------
  async blockFirstDispatchOrder(): ReturnType<typeof blockFirstDispatchOrder> {
    return blockFirstDispatchOrder(this.page);
  }

  async expectPaymentDeclined(): Promise<void> {
    await expectPaymentDeclined(this.page);
  }

  async captureDispatchBlockedScreenshot(testId: string, testInfo: TestInfo): Promise<string> {
    return captureDispatchBlockedScreenshot(this.page, testId, testInfo);
  }

  // ---------- Errors ----------
  async expectPaymentError(text: string | RegExp = /declined|failed|unable|invalid/i): Promise<void> {
    await expectPaymentError(this.page, text);
  }
}
