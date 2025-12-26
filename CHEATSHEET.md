# 📋 Payment Integration Cheat Sheet

Quick reference for payment gateway integration in React.

---

## 🔷 Stripe

### Installation
```bash
npm install @stripe/stripe-js @stripe/react-stripe-js
```

### Quick Setup
```tsx
// 1. Initialize Stripe
import { loadStripe } from '@stripe/stripe-js';
const stripePromise = loadStripe('pk_test_xxx');

// 2. Wrap with Provider
import { Elements } from '@stripe/react-stripe-js';
<Elements stripe={stripePromise}>
  <CheckoutForm />
</Elements>

// 3. Create Payment Form
import { PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';

const CheckoutForm = () => {
  const stripe = useStripe();
  const elements = useElements();
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: 'https://yoursite.com/success' },
    });
  };
  
  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement />
      <button>Pay</button>
    </form>
  );
};
```

### Test Cards
| Card | Result |
|------|--------|
| `4242 4242 4242 4242` | ✅ Success |
| `4000 0000 0000 0002` | ❌ Decline |
| `4000 0025 0000 3155` | 🔐 3DS |

### Backend (Node.js)
```javascript
const stripe = require('stripe')('sk_test_xxx');

// Create Payment Intent
app.post('/create-payment-intent', async (req, res) => {
  const paymentIntent = await stripe.paymentIntents.create({
    amount: 1000, // $10.00
    currency: 'usd',
  });
  res.json({ clientSecret: paymentIntent.client_secret });
});
```

---

## 🔵 PayPal

### Installation
```bash
npm install @paypal/react-paypal-js
```

### Quick Setup
```tsx
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js';

<PayPalScriptProvider options={{ clientId: "YOUR_CLIENT_ID" }}>
  <PayPalButtons
    createOrder={(data, actions) => {
      return actions.order.create({
        purchase_units: [{ amount: { value: "10.00" } }],
      });
    }}
    onApprove={(data, actions) => {
      return actions.order.capture().then((details) => {
        console.log('Payment completed!', details);
      });
    }}
  />
</PayPalScriptProvider>
```

### Button Styles
```tsx
<PayPalButtons
  style={{
    layout: 'vertical',     // or 'horizontal'
    color: 'gold',          // gold, blue, silver, white, black
    shape: 'rect',          // or 'pill'
    label: 'paypal',        // paypal, checkout, buynow, pay
    height: 45,
  }}
/>
```

---

## 🇪🇬 Paymob (Egypt)

### Integration Flow
```
1. Authenticate → Get Token
2. Register Order → Get Order ID
3. Get Payment Key → Token for iframe
4. Load Iframe with Payment Key
5. Handle Webhook Callback
```

### Quick Setup
```tsx
// 1. Get payment key from your backend
const response = await fetch('/api/paymob/init', {
  method: 'POST',
  body: JSON.stringify({ amount: 10000 }) // 100 EGP
});
const { paymentKey, iframeId } = await response.json();

// 2. Render iframe
<iframe
  src={`https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${paymentKey}`}
  width="100%"
  height="500"
/>
```

### Test Cards
| Card | Result |
|------|--------|
| `5123 4567 8901 2346` | ✅ Success |
| `5111 1111 1111 1118` | ❌ Decline |

---

## 🇪🇬 Fawry (Egypt)

### Payment Methods
- **PAYATFAWRY**: Cash at Fawry outlets
- **CARD**: Credit/Debit cards
- **MWALLET**: Mobile wallets

### Quick Setup
```tsx
// Initialize payment
const response = await fetch('/api/fawry/charge', {
  method: 'POST',
  body: JSON.stringify({
    merchantRefNum: `ORDER-${Date.now()}`,
    customerName: 'Ahmed',
    customerMobile: '01234567890',
    customerEmail: 'ahmed@example.com',
    paymentMethod: 'PAYATFAWRY',
    amount: 100.00,
    items: [{ itemId: 'SKU001', description: 'Product', quantity: 1, price: 100 }],
  }),
});

const { referenceNumber, expirationTime } = await response.json();
// Show reference number to customer for payment at Fawry
```

---

## 🔐 Security Checklist

- [ ] Never expose secret keys in frontend
- [ ] Use HTTPS everywhere
- [ ] Verify webhooks with signatures
- [ ] Implement idempotency keys
- [ ] Validate amounts on backend
- [ ] Use hosted payment forms (PCI compliance)
- [ ] Implement CSRF protection
- [ ] Rate limit payment endpoints
- [ ] Log all transactions
- [ ] Handle sensitive data per PCI DSS

---

## 💡 Common Patterns

### Error Handling
```tsx
try {
  const { error, paymentIntent } = await stripe.confirmPayment({...});
  if (error) {
    setErrorMessage(error.message);
  } else if (paymentIntent.status === 'succeeded') {
    // Success!
  }
} catch (e) {
  setErrorMessage('Something went wrong');
}
```

### Loading States
```tsx
const [isLoading, setIsLoading] = useState(false);

const handlePayment = async () => {
  setIsLoading(true);
  try {
    // Process payment
  } finally {
    setIsLoading(false);
  }
};

<button disabled={isLoading}>
  {isLoading ? 'Processing...' : 'Pay Now'}
</button>
```

### Webhook Handler Pattern
```javascript
app.post('/webhook', async (req, res) => {
  const event = verifySignature(req);
  
  switch (event.type) {
    case 'payment_intent.succeeded':
      await fulfillOrder(event.data.object);
      break;
    case 'payment_intent.failed':
      await handleFailedPayment(event.data.object);
      break;
  }
  
  res.json({ received: true });
});
```

---

## 📚 Resources

| Provider | Documentation |
|----------|---------------|
| Stripe | [stripe.com/docs](https://stripe.com/docs) |
| PayPal | [developer.paypal.com](https://developer.paypal.com) |
| Paymob | [docs.paymob.com](https://docs.paymob.com) |
| Fawry | [developer.fawrystaging.com](https://developer.fawrystaging.com) |

---

## 🚀 Quick Start Template

```bash
# Clone starter template
npx create-react-app my-app --template typescript
cd my-app

# Install payment packages
npm install @stripe/stripe-js @stripe/react-stripe-js @paypal/react-paypal-js

# Create .env file
echo "VITE_STRIPE_PUBLISHABLE_KEY=pk_test_xxx" >> .env
echo "VITE_PAYPAL_CLIENT_ID=xxx" >> .env

# Start development
npm run dev
```

---

**💡 Pro Tips:**
1. Always create payment intents on the backend
2. Use webhooks for order fulfillment (don't rely on client)
3. Test all error scenarios before going live
4. Implement proper logging for debugging
5. Consider mobile experience (test on real devices)

---

*Keep this cheat sheet handy during development! 📌*
