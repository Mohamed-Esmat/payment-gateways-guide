# 🧪 Payment Integration Testing Guide

Complete guide for testing payment integrations in your React application.

## Table of Contents

1. [Stripe Testing](#stripe-testing)
2. [PayPal Testing](#paypal-testing)
3. [Paymob Testing](#paymob-testing)
4. [Fawry Testing](#fawry-testing)
5. [Testing Best Practices](#testing-best-practices)
6. [Unit Testing Payment Components](#unit-testing-payment-components)

---

## Stripe Testing

### Test Card Numbers

| Card Number | Description |
|-------------|-------------|
| `4242 4242 4242 4242` | ✅ Successful payment |
| `4000 0000 0000 0002` | ❌ Card declined |
| `4000 0000 0000 9995` | ❌ Insufficient funds |
| `4000 0025 0000 3155` | 🔐 Requires 3D Secure |
| `4000 0027 6000 3184` | 🔐 3D Secure authentication |
| `4000 0000 0000 0341` | ❌ Attaching fails |
| `4000 0000 0000 9979` | ❌ Charge fails (stolen card) |
| `4100 0000 0000 0019` | ⚠️ Fraud - high risk |

### Test Card Details

For all test cards, use:
- **Expiry Date**: Any future date (e.g., 12/34)
- **CVC**: Any 3 digits (e.g., 123)
- **Postal Code**: Any valid code

### Testing Webhooks Locally

```bash
# 1. Install Stripe CLI
# macOS
brew install stripe/stripe-cli/stripe

# Windows (with Scoop)
scoop bucket add stripe https://github.com/stripe/scoop-stripe-cli.git
scoop install stripe

# Linux
curl -s https://packages.stripe.dev/api/security/keypair/stripe-cli-gpg/public | gpg --dearmor | sudo tee /usr/share/keyrings/stripe.gpg
echo "deb [signed-by=/usr/share/keyrings/stripe.gpg] https://packages.stripe.dev/stripe-cli-debian-local stable main" | sudo tee -a /etc/apt/sources.list.d/stripe.list
sudo apt update
sudo apt install stripe

# 2. Login to Stripe
stripe login

# 3. Forward webhooks to your local server
stripe listen --forward-to localhost:3001/api/webhook

# 4. In another terminal, trigger test events
stripe trigger payment_intent.succeeded
stripe trigger payment_intent.payment_failed
stripe trigger charge.refunded
```

### Test Scenarios

```typescript
// Test successful payment
const testSuccessfulPayment = async () => {
  // Use test card 4242 4242 4242 4242
  // Expected: Payment succeeds
};

// Test declined payment
const testDeclinedPayment = async () => {
  // Use test card 4000 0000 0000 0002
  // Expected: Payment fails with "Card was declined"
};

// Test 3D Secure
const test3DSecure = async () => {
  // Use test card 4000 0025 0000 3155
  // Expected: 3D Secure popup appears
  // Click "Complete" to succeed
  // Click "Fail" to decline
};
```

---

## PayPal Testing

### Sandbox Account Setup

1. Go to [PayPal Developer Dashboard](https://developer.paypal.com/)
2. Log in with your PayPal account
3. Navigate to "Sandbox" → "Accounts"
4. Create sandbox buyer and seller accounts

### Test Credentials

```
Sandbox Buyer Account:
- Email: sb-buyer@personal.example.com
- Password: (set in sandbox)

Sandbox Seller Account:
- Email: sb-seller@business.example.com
- Password: (set in sandbox)
```

### Test Credit Cards for PayPal

| Card Type | Card Number |
|-----------|-------------|
| Visa | 4012 8888 8888 1881 |
| Mastercard | 5555 5555 5555 4444 |
| Amex | 3782 822463 10005 |
| Discover | 6011 1111 1111 1117 |

### Testing Flow

```typescript
// 1. Initialize with sandbox client ID
const PAYPAL_CLIENT_ID = "YOUR_SANDBOX_CLIENT_ID";

// 2. Create test order
const testOrder = {
  purchase_units: [{
    amount: {
      value: "10.00",
      currency_code: "USD",
    },
  }],
};

// 3. Complete payment with sandbox buyer account
// 4. Verify in sandbox dashboard
```

---

## Paymob Testing

### Test Environment

Use the staging environment for testing:
- Base URL: `https://accept.paymobsolutions.com/api`
- Dashboard: `https://accept.paymobsolutions.com/portal`

### Test Card Numbers

| Card Number | Description |
|-------------|-------------|
| `5123 4567 8901 2346` | ✅ Success |
| `5111 1111 1111 1118` | ❌ Declined |
| `4111 1111 1111 1111` | 🔐 3DS Required |

### Test Card Details

- **Expiry**: Any future date
- **CVV**: 123
- **Name**: Test Account

### Testing Steps

```typescript
// 1. Get authentication token
const authToken = await paymob.authenticate(API_KEY);

// 2. Register order
const orderId = await paymob.registerOrder(authToken, {
  amount_cents: 10000, // 100 EGP
  currency: "EGP",
  items: [{ name: "Test Item", quantity: 1 }],
});

// 3. Get payment key
const paymentKey = await paymob.getPaymentKey(authToken, {
  orderId,
  integrationId: CARD_INTEGRATION_ID,
  billingData: { /* ... */ },
});

// 4. Load iframe with payment key
// 5. Use test card to complete payment
```

---

## Fawry Testing

### Test Environment

- Staging Base URL: `https://atfawry.fawrystaging.com`
- Production Base URL: `https://www.atfawry.com`

### Test Credentials

Get test credentials from Fawry developer portal:
- Merchant Code: `(provided by Fawry)`
- Security Key: `(provided by Fawry)`

### Test Scenarios

```typescript
// Test Pay at Fawry
const testPayAtFawry = async () => {
  const response = await initializeFawryPayment({
    paymentMethod: 'PAYATFAWRY',
    // ...
  });
  
  // Response includes reference number
  // In staging, payment auto-completes after a delay
};

// Test Card Payment
const testCardPayment = async () => {
  const response = await initializeFawryPayment({
    paymentMethod: 'CARD',
    // ...
  });
  
  // Redirects to Fawry hosted payment page
};
```

### Simulating Webhook Callbacks

In staging environment, you can trigger callbacks manually:

```bash
curl -X POST https://your-backend.com/api/fawry/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "fawryRefNumber": "TEST123456",
    "merchantRefNumber": "ORDER-123",
    "orderStatus": "PAID",
    "paymentAmount": 100.00,
    "orderAmount": 100.00,
    "paymentMethod": "PAYATFAWRY"
  }'
```

---

## Testing Best Practices

### 1. Always Use Test Mode

```typescript
// Stripe
const stripe = loadStripe(process.env.STRIPE_PUBLISHABLE_KEY_TEST);

// PayPal
const paypalOptions = {
  clientId: process.env.PAYPAL_CLIENT_ID_SANDBOX,
};

// Never use production keys in test/development!
```

### 2. Mock External Services

```typescript
// Mock Stripe for unit tests
jest.mock('@stripe/stripe-js', () => ({
  loadStripe: jest.fn(() => Promise.resolve({
    confirmPayment: jest.fn(),
    elements: jest.fn(),
  })),
}));

// Mock fetch for API calls
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ clientSecret: 'test_secret' }),
  })
);
```

### 3. Test Error Scenarios

```typescript
describe('Payment Error Handling', () => {
  test('should handle declined card', async () => {
    // Use decline test card
    const result = await processPayment('4000000000000002');
    expect(result.error).toBe('Your card was declined.');
  });

  test('should handle network error', async () => {
    // Mock network failure
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Network error'));
    
    const result = await processPayment('4242424242424242');
    expect(result.error).toBe('Network error. Please try again.');
  });

  test('should handle 3D Secure', async () => {
    // Use 3DS test card
    const result = await processPayment('4000002500003155');
    expect(result.requires_action).toBe(true);
  });
});
```

### 4. Test Webhook Handlers

```typescript
describe('Webhook Handlers', () => {
  test('should process successful payment', async () => {
    const event = {
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'pi_test123',
          amount: 1000,
          status: 'succeeded',
        },
      },
    };

    const response = await webhookHandler(event);
    expect(response.status).toBe(200);
    
    // Verify order was updated
    const order = await getOrder('pi_test123');
    expect(order.status).toBe('paid');
  });
});
```

---

## Unit Testing Payment Components

### Testing with React Testing Library

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import CheckoutForm from './CheckoutForm';

// Mock Stripe
const mockStripe = {
  confirmPayment: jest.fn(),
  elements: jest.fn(),
};

jest.mock('@stripe/stripe-js', () => ({
  loadStripe: jest.fn(() => Promise.resolve(mockStripe)),
}));

describe('CheckoutForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders payment form', async () => {
    render(
      <Elements stripe={loadStripe('pk_test_xxx')}>
        <CheckoutForm amount={1000} />
      </Elements>
    );

    expect(screen.getByRole('button', { name: /pay/i })).toBeInTheDocument();
  });

  test('disables button while processing', async () => {
    mockStripe.confirmPayment.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 1000))
    );

    render(
      <Elements stripe={loadStripe('pk_test_xxx')}>
        <CheckoutForm amount={1000} />
      </Elements>
    );

    const button = screen.getByRole('button', { name: /pay/i });
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(screen.getByText(/processing/i)).toBeInTheDocument();
  });

  test('shows error message on failure', async () => {
    mockStripe.confirmPayment.mockResolvedValue({
      error: { message: 'Card was declined' },
    });

    render(
      <Elements stripe={loadStripe('pk_test_xxx')}>
        <CheckoutForm amount={1000} />
      </Elements>
    );

    const button = screen.getByRole('button', { name: /pay/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/card was declined/i)).toBeInTheDocument();
    });
  });
});
```

### E2E Testing with Cypress

```typescript
// cypress/e2e/checkout.cy.ts

describe('Checkout Flow', () => {
  beforeEach(() => {
    cy.visit('/checkout');
  });

  it('completes payment successfully', () => {
    // Fill shipping info
    cy.get('[data-testid="name"]').type('John Doe');
    cy.get('[data-testid="email"]').type('john@example.com');
    cy.get('[data-testid="continue-btn"]').click();

    // Wait for Stripe to load
    cy.get('iframe[name^="__privateStripeFrame"]').should('exist');

    // Fill card details using Stripe test card
    cy.getStripeElement('cardNumber').type('4242424242424242');
    cy.getStripeElement('cardExpiry').type('1234');
    cy.getStripeElement('cardCvc').type('123');

    // Submit payment
    cy.get('[data-testid="pay-btn"]').click();

    // Verify success
    cy.url().should('include', '/success');
    cy.contains('Payment successful').should('be.visible');
  });

  it('handles declined card', () => {
    // ... shipping info ...

    cy.getStripeElement('cardNumber').type('4000000000000002');
    cy.getStripeElement('cardExpiry').type('1234');
    cy.getStripeElement('cardCvc').type('123');

    cy.get('[data-testid="pay-btn"]').click();

    cy.contains('Your card was declined').should('be.visible');
  });
});

// Custom command for Stripe elements
Cypress.Commands.add('getStripeElement', (fieldName) => {
  return cy
    .get(`iframe[name^="__privateStripeFrame"]`)
    .its('0.contentDocument.body')
    .should('not.be.empty')
    .then(cy.wrap)
    .find(`input[name="${fieldName}"]`);
});
```

---

## Quick Testing Checklist

### Before Going Live

- [ ] Tested with success cards
- [ ] Tested with decline cards
- [ ] Tested 3D Secure flow
- [ ] Tested webhook handling
- [ ] Tested error messages display correctly
- [ ] Tested loading states
- [ ] Tested timeout scenarios
- [ ] Tested mobile responsive
- [ ] Tested accessibility (keyboard navigation, screen readers)
- [ ] Verified PCI compliance
- [ ] Checked SSL certificate
- [ ] Tested in multiple browsers
- [ ] Tested currency formatting
- [ ] Tested idempotency (duplicate submissions)
- [ ] Verified refund process
- [ ] Checked email receipts

---

**Happy Testing! 🧪**
