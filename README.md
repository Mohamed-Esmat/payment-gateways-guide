# 💳 The Complete Payment Gateway Guide for React Engineers

> **The Ultimate Resource for Payment Integration in React Applications**
> 
> This comprehensive guide covers everything you need to know about payment gateways, from fundamental concepts to advanced implementations. Whether you're a beginner or an experienced developer, this guide will serve as your complete reference.

---

## 📚 Table of Contents

1. [Introduction to Payment Gateways](#1-introduction-to-payment-gateways)
2. [How Online Payments Work](#2-how-online-payments-work)
3. [Security Fundamentals](#3-security-fundamentals)
4. [Payment Gateway Providers Overview](#4-payment-gateway-providers-overview)
5. [Stripe Complete Integration Guide](#5-stripe-complete-integration-guide)
6. [PayPal Integration](#6-paypal-integration)
7. [Egyptian Payment Gateways](#7-egyptian-payment-gateways)
8. [Testing Payments](#8-testing-payments)
9. [Error Handling](#9-error-handling)
10. [Best Practices](#10-best-practices)
11. [Troubleshooting](#11-troubleshooting)
12. [Glossary](#12-glossary)

---

# 1. Introduction to Payment Gateways

## What is a Payment Gateway?

A **payment gateway** is a technology that acts as an intermediary between your website/app and the financial institutions (banks, card networks) that process payments. Think of it as a digital cashier that securely handles customer payment information.

```
┌─────────────┐     ┌─────────────────┐     ┌──────────────┐     ┌──────────┐
│  Customer   │────▶│  Your Website   │────▶│   Payment    │────▶│   Bank   │
│  (Browser)  │     │    (React)      │     │   Gateway    │     │ Network  │
└─────────────┘     └─────────────────┘     └──────────────┘     └──────────┘
                            │                       │
                            │    Tokenized Data     │
                            │◀─────────────────────▶│
```

## Why Do You Need a Payment Gateway?

1. **Security**: Handles sensitive card data so you don't have to
2. **Compliance**: Meets PCI DSS requirements
3. **Trust**: Customers trust recognized payment providers
4. **Fraud Prevention**: Built-in fraud detection systems
5. **Multiple Payment Methods**: Cards, wallets, bank transfers, etc.

## Types of Payment Gateway Integrations

### 1. Redirect Integration
Customer is redirected to the payment provider's page.
```
Your Site → Payment Page → Your Site (callback)
```
**Pros**: Simple, secure, PCI compliant by default
**Cons**: User leaves your site, less control over UX

### 2. Embedded/Iframe Integration
Payment form is embedded in your site via iframe.
```
Your Site [Payment Iframe inside] → Process → Callback
```
**Pros**: User stays on your site, still secure
**Cons**: Limited styling options

### 3. Direct API Integration
You collect card data and send to gateway API.
```
Your Form → Your Server → Gateway API
```
**Pros**: Full control over UX
**Cons**: Requires PCI compliance, more complex

### 4. Hosted Fields/Elements (Recommended ⭐)
Individual form fields hosted by gateway, embedded in your form.
```
Your Form [Gateway-hosted fields] → Token → Your Server → Gateway API
```
**Pros**: Best UX + Security combination
**Cons**: Slightly more setup than iframe

---

# 2. How Online Payments Work

## The Payment Flow (Step by Step)

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        PAYMENT FLOW DIAGRAM                               │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   STEP 1: Customer enters card details                                   │
│   ┌─────────────┐                                                        │
│   │ Card: 4242  │                                                        │
│   │ Exp: 12/25  │                                                        │
│   │ CVV: 123    │                                                        │
│   └──────┬──────┘                                                        │
│          │                                                               │
│          ▼                                                               │
│   STEP 2: Card data sent to Payment Gateway (NOT your server)           │
│   ┌─────────────────────────────────────────────────────────┐           │
│   │              PAYMENT GATEWAY (e.g., Stripe)              │           │
│   │  ┌─────────────────────────────────────────────────┐    │           │
│   │  │  Tokenization: Card → tok_1234567890abcdef      │    │           │
│   │  └─────────────────────────────────────────────────┘    │           │
│   └──────────────────────────┬──────────────────────────────┘           │
│                              │                                           │
│                              ▼                                           │
│   STEP 3: Token sent to YOUR server                                     │
│   ┌─────────────────────────────────────────────────────────┐           │
│   │                    YOUR BACKEND                          │           │
│   │  - Receives token (NOT card data)                        │           │
│   │  - Creates payment request with token                    │           │
│   │  - Uses SECRET KEY to authorize                          │           │
│   └──────────────────────────┬──────────────────────────────┘           │
│                              │                                           │
│                              ▼                                           │
│   STEP 4: Backend requests payment from Gateway                         │
│   ┌─────────────────────────────────────────────────────────┐           │
│   │              PAYMENT GATEWAY                             │           │
│   │  - Validates request                                     │           │
│   │  - Contacts card network (Visa, MC, etc.)               │           │
│   │  - Contacts issuing bank                                 │           │
│   └──────────────────────────┬──────────────────────────────┘           │
│                              │                                           │
│                              ▼                                           │
│   STEP 5: Card Network & Bank Processing                                │
│   ┌───────────────┐    ┌───────────────┐    ┌───────────────┐           │
│   │ Card Network  │───▶│ Issuing Bank  │───▶│  Authorization│           │
│   │ (Visa/MC)     │    │ (Customer's)  │    │   Response    │           │
│   └───────────────┘    └───────────────┘    └───────┬───────┘           │
│                                                      │                   │
│                              ┌───────────────────────┘                   │
│                              ▼                                           │
│   STEP 6: Response flows back                                           │
│   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐                 │
│   │   Gateway   │───▶│  Your Server│───▶│  Frontend   │                 │
│   │  Response   │    │   Response  │    │  Shows UI   │                 │
│   └─────────────┘    └─────────────┘    └─────────────┘                 │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

## Key Concepts Explained

### Tokenization
Converting sensitive card data into a non-sensitive token.
```
Card Number: 4242 4242 4242 4242
     ↓ Tokenization
Token: tok_1MqLnF2eZvKYlo2C5T5E6 (can't be reversed to card number)
```

### Authorization vs Capture

| Phase | Description | Money Moved? |
|-------|-------------|--------------|
| **Authorization** | Verify card is valid, funds available | No (funds reserved) |
| **Capture** | Actually charge the card | Yes |

Most payments do both instantly (`authorize and capture`), but some businesses separate them (hotels, car rentals).

### Payment Intent
A Stripe concept representing the entire payment lifecycle:
```
Created → Requires Payment Method → Requires Confirmation → Processing → Succeeded/Failed
```

---

# 3. Security Fundamentals

## 🔴 CRITICAL: What You Must NEVER Do

```javascript
// ❌ NEVER DO THIS - Storing card numbers
const cardData = {
  number: "4242424242424242",  // NEVER!
  cvv: "123",                   // NEVER!
  expiry: "12/25"              // NEVER!
};

// ❌ NEVER DO THIS - Sending card data to your server
fetch('/api/payment', {
  body: JSON.stringify({
    cardNumber: cardInput.value,  // NEVER!
  })
});

// ❌ NEVER DO THIS - Using secret key in frontend
const stripe = Stripe('sk_test_...');  // NEVER! This is SECRET key

// ❌ NEVER DO THIS - Logging sensitive data
console.log('Card:', cardNumber);  // NEVER!
```

## ✅ What You SHOULD Do

```javascript
// ✅ Use PUBLISHABLE key in frontend
const stripe = Stripe('pk_test_...');  // ✅ Publishable key is safe

// ✅ Let payment gateway handle card data
const { token } = await stripe.createToken(cardElement);

// ✅ Only send tokens to your server
fetch('/api/payment', {
  body: JSON.stringify({
    token: token.id,  // ✅ Token is safe
    amount: 1000
  })
});

// ✅ Use secret key ONLY on backend
// server.js (Node.js backend)
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
```

## PCI DSS Compliance Levels

| Level | Transactions/Year | Requirements |
|-------|-------------------|--------------|
| Level 4 | < 20,000 | SAQ (Self-Assessment) |
| Level 3 | 20,000 - 1M | SAQ |
| Level 2 | 1M - 6M | SAQ + Quarterly Scan |
| Level 1 | > 6M | Annual Audit |

**Good News**: Using Stripe Elements/PayPal buttons makes you SAQ-A eligible (simplest compliance).

## API Key Types

| Key Type | Prefix | Use In | Purpose |
|----------|--------|--------|---------|
| Publishable | `pk_test_` / `pk_live_` | Frontend | Identify your account |
| Secret | `sk_test_` / `sk_live_` | Backend ONLY | Authorize charges |
| Restricted | `rk_test_` / `rk_live_` | Backend | Limited permissions |

---

# 4. Payment Gateway Providers Overview

## Global Payment Gateways

### Stripe ⭐ (Recommended for Learning)
- **Website**: https://stripe.com
- **Best For**: Developers, startups, global businesses
- **Pros**: Excellent documentation, great React SDK, instant setup
- **Cons**: Not available in all countries
- **Fees**: ~2.9% + 30¢ per transaction

### PayPal
- **Website**: https://paypal.com
- **Best For**: International customers, buyer protection
- **Pros**: Trusted brand, wide acceptance
- **Cons**: Higher fees, account freezes possible
- **Fees**: ~3.49% + 49¢ per transaction

### Square
- **Website**: https://squareup.com
- **Best For**: Businesses with physical + online presence
- **Pros**: Good POS integration
- **Cons**: Limited international support

### Braintree (PayPal owned)
- **Website**: https://braintreepayments.com
- **Best For**: Large businesses needing PayPal + cards
- **Pros**: PayPal integration, good for enterprise
- **Cons**: More complex setup

## Egyptian Payment Gateways 🇪🇬

### Paymob (Most Popular in Egypt) ⭐
- **Website**: https://paymob.com
- **Payment Methods**:
  - 💳 Credit/Debit Cards (Visa, Mastercard, Meeza)
  - 📱 Mobile Wallets (Vodafone Cash, Orange Money, Etisalat Cash, WE Pay)
  - 🏪 Kiosk (Aman, Masary)
  - 💰 Installments (ValU, Sympl)
- **Fees**: ~2.5% for cards
- **Best For**: Egyptian e-commerce

### Fawry
- **Website**: https://fawry.com
- **Payment Methods**:
  - 💵 Cash at 30,000+ outlets
  - 💳 Cards
  - 📱 Fawry Pay app
- **Best For**: Cash payments (very important in Egypt!)
- **How It Works**: Customer gets reference number → pays at outlet

### PayTabs
- **Website**: https://paytabs.com
- **Best For**: MENA region expansion (Egypt, Saudi, UAE)
- **Payment Methods**: Cards, Apple Pay, MADA

### Kashier
- **Website**: https://kashier.io
- **Best For**: Egyptian startups
- **Fees**: Competitive rates

## Comparison Table

| Feature | Stripe | PayPal | Paymob | Fawry |
|---------|--------|--------|--------|-------|
| Card Payments | ✅ | ✅ | ✅ | ✅ |
| Mobile Wallets | ❌ | ❌ | ✅ | ✅ |
| Cash/Kiosk | ❌ | ❌ | ✅ | ✅ |
| Egypt Support | ❌ | Limited | ✅✅✅ | ✅✅✅ |
| React SDK | Official | Official | Manual | Manual |
| Documentation | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐ |
| Setup Time | Minutes | Minutes | Hours | Hours |

---

# 5. Stripe Complete Integration Guide

## Overview

This section provides a complete, step-by-step guide to integrating Stripe with React. We'll cover:

1. Account Setup
2. Installation
3. Basic Integration
4. Advanced Features
5. Complete Code Examples

## Step 1: Create a Stripe Account

### 1.1 Sign Up
1. Go to https://dashboard.stripe.com/register
2. Enter your email and create a password
3. Verify your email

### 1.2 Get Your API Keys
1. Go to https://dashboard.stripe.com/test/apikeys
2. You'll see two keys:
   - **Publishable key**: `pk_test_51ABC...` (use in React)
   - **Secret key**: `sk_test_51ABC...` (use in backend ONLY)

```
┌─────────────────────────────────────────────────────────────────┐
│                    STRIPE DASHBOARD                              │
├─────────────────────────────────────────────────────────────────┤
│  Developers → API Keys                                          │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Standard Keys                                           │   │
│  │                                                          │   │
│  │  Publishable key                                         │   │
│  │  pk_test_51ABC123...XYZ  [Copy]                         │   │
│  │  ⚠️ Safe to use in frontend                              │   │
│  │                                                          │   │
│  │  Secret key                                              │   │
│  │  sk_test_51ABC123...XYZ  [Reveal] [Copy]                │   │
│  │  🔒 Only use on server, never expose!                    │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  ⚠️ Toggle "View test data" to see test keys                   │
└─────────────────────────────────────────────────────────────────┘
```

### 1.3 Important: Test Mode vs Live Mode

| Mode | Key Prefix | Real Money? | Use For |
|------|------------|-------------|---------|
| Test | `pk_test_`, `sk_test_` | No | Development |
| Live | `pk_live_`, `sk_live_` | Yes | Production |

**Always use test mode during development!**

## Step 2: Project Setup

### 2.1 Install Dependencies

```bash
# For React frontend
npm install @stripe/stripe-js @stripe/react-stripe-js

# For Node.js backend
npm install stripe express cors dotenv
```

### 2.2 Environment Variables

Create `.env` file in your React project root:

```env
# .env (React - Vite)
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_51ABC123...

# .env (React - Create React App)
REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_51ABC123...
```

Create `.env` file in your backend project:

```env
# .env (Backend)
STRIPE_SECRET_KEY=sk_test_51ABC123...
PORT=3001
```

**⚠️ IMPORTANT**: Add `.env` to `.gitignore`!

```gitignore
# .gitignore
.env
.env.local
.env.*.local
```

## Step 3: Basic Stripe Integration

### 3.1 Project Structure

```
your-project/
├── frontend/                 # React App
│   ├── src/
│   │   ├── components/
│   │   │   └── payment/
│   │   │       ├── StripeProvider.tsx
│   │   │       ├── CheckoutForm.tsx
│   │   │       ├── PaymentStatus.tsx
│   │   │       └── CardInput.tsx
│   │   ├── hooks/
│   │   │   └── usePayment.ts
│   │   ├── services/
│   │   │   └── paymentService.ts
│   │   └── App.tsx
│   ├── .env
│   └── package.json
│
└── backend/                  # Node.js Server
    ├── routes/
    │   └── payment.js
    ├── server.js
    ├── .env
    └── package.json
```

### 3.2 Initialize Stripe (Frontend)

```typescript
// src/lib/stripe.ts
import { loadStripe } from '@stripe/stripe-js';

// Load Stripe outside of component to avoid recreating on every render
const stripePromise = loadStripe(
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
);

export default stripePromise;
```

### 3.3 Create Stripe Provider Component

```tsx
// src/components/payment/StripeProvider.tsx
import React from 'react';
import { Elements } from '@stripe/react-stripe-js';
import stripePromise from '../../lib/stripe';

interface StripeProviderProps {
  children: React.ReactNode;
  options?: {
    clientSecret?: string;
    appearance?: {
      theme: 'stripe' | 'night' | 'flat';
      variables?: {
        colorPrimary?: string;
        colorBackground?: string;
        colorText?: string;
        fontFamily?: string;
        borderRadius?: string;
      };
    };
  };
}

const StripeProvider: React.FC<StripeProviderProps> = ({ 
  children, 
  options 
}) => {
  const defaultOptions = {
    appearance: {
      theme: 'stripe' as const,
      variables: {
        colorPrimary: '#0066cc',
        colorBackground: '#ffffff',
        colorText: '#333333',
        fontFamily: 'system-ui, sans-serif',
        borderRadius: '8px',
      },
    },
    ...options,
  };

  return (
    <Elements stripe={stripePromise} options={defaultOptions}>
      {children}
    </Elements>
  );
};

export default StripeProvider;
```

### 3.4 Create the Checkout Form

```tsx
// src/components/payment/CheckoutForm.tsx
import React, { useState } from 'react';
import {
  CardElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

// Card Element styling options
const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      color: '#32325d',
      fontFamily: '"Helvetica Neue", Helvetica, sans-serif',
      fontSmoothing: 'antialiased',
      fontSize: '16px',
      '::placeholder': {
        color: '#aab7c4',
      },
    },
    invalid: {
      color: '#fa755a',
      iconColor: '#fa755a',
    },
  },
  hidePostalCode: true, // Set to false if you need postal code
};

interface CheckoutFormProps {
  amount: number; // Amount in smallest currency unit (cents)
  currency?: string;
  onSuccess?: (paymentIntent: any) => void;
  onError?: (error: string) => void;
}

const CheckoutForm: React.FC<CheckoutFormProps> = ({
  amount,
  currency = 'usd',
  onSuccess,
  onError,
}) => {
  // Stripe hooks
  const stripe = useStripe();
  const elements = useElements();

  // Component state
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCardComplete, setIsCardComplete] = useState(false);

  // Handle form submission
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    // Validate stripe is loaded
    if (!stripe || !elements) {
      setErrorMessage('Stripe has not loaded yet. Please try again.');
      return;
    }

    // Get card element
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setErrorMessage('Card element not found.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      // Step 1: Create PaymentIntent on your server
      const response = await fetch('http://localhost:3001/api/create-payment-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          currency,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create payment intent');
      }

      const { clientSecret } = await response.json();

      // Step 2: Confirm the payment with Stripe
      const { error, paymentIntent } = await stripe.confirmCardPayment(
        clientSecret,
        {
          payment_method: {
            card: cardElement,
            billing_details: {
              // Add customer details if you have them
              // name: 'Customer Name',
              // email: 'customer@email.com',
            },
          },
        }
      );

      if (error) {
        // Payment failed
        setErrorMessage(error.message || 'Payment failed');
        onError?.(error.message || 'Payment failed');
      } else if (paymentIntent.status === 'succeeded') {
        // Payment successful
        onSuccess?.(paymentIntent);
      } else if (paymentIntent.status === 'requires_action') {
        // 3D Secure authentication required
        // Stripe.js will handle this automatically
        setErrorMessage('Additional authentication required');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'An error occurred';
      setErrorMessage(message);
      onError?.(message);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle card input changes
  const handleCardChange = (event: any) => {
    setIsCardComplete(event.complete);
    if (event.error) {
      setErrorMessage(event.error.message);
    } else {
      setErrorMessage(null);
    }
  };

  // Format amount for display
  const formatAmount = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  };

  return (
    <form onSubmit={handleSubmit} className="checkout-form">
      {/* Amount Display */}
      <div className="amount-display">
        <span>Total:</span>
        <span className="amount">{formatAmount(amount, currency)}</span>
      </div>

      {/* Card Element */}
      <div className="card-element-container">
        <label htmlFor="card-element">Card Details</label>
        <CardElement
          id="card-element"
          options={CARD_ELEMENT_OPTIONS}
          onChange={handleCardChange}
        />
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="error-message" role="alert">
          <span className="error-icon">⚠️</span>
          {errorMessage}
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={!stripe || isProcessing || !isCardComplete}
        className="submit-button"
      >
        {isProcessing ? (
          <>
            <span className="spinner"></span>
            Processing...
          </>
        ) : (
          `Pay ${formatAmount(amount, currency)}`
        )}
      </button>

      {/* Security Badge */}
      <div className="security-badge">
        <span className="lock-icon">🔒</span>
        <span>Secured by Stripe</span>
      </div>
    </form>
  );
};

export default CheckoutForm;
```

### 3.5 Create Backend Server

```javascript
// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Create Payment Intent endpoint
app.post('/api/create-payment-intent', async (req, res) => {
  try {
    const { amount, currency = 'usd', metadata = {} } = req.body;

    // Validate amount
    if (!amount || amount < 50) {
      return res.status(400).json({
        error: 'Amount must be at least 50 cents',
      });
    }

    // Create PaymentIntent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      metadata,
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Send client secret to frontend
    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({
      error: error.message,
    });
  }
});

// Webhook endpoint for Stripe events
app.post('/api/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      console.log('Payment succeeded:', paymentIntent.id);
      // TODO: Update your database, send confirmation email, etc.
      break;

    case 'payment_intent.payment_failed':
      const failedPayment = event.data.object;
      console.log('Payment failed:', failedPayment.id);
      // TODO: Handle failed payment
      break;

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  res.json({ received: true });
});

// Get payment status
app.get('/api/payment-status/:paymentIntentId', async (req, res) => {
  try {
    const { paymentIntentId } = req.params;
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    res.json({
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

### 3.6 Using the Components

```tsx
// src/App.tsx or your payment page
import React, { useState } from 'react';
import StripeProvider from './components/payment/StripeProvider';
import CheckoutForm from './components/payment/CheckoutForm';

const PaymentPage: React.FC = () => {
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleSuccess = (paymentIntent: any) => {
    console.log('Payment successful:', paymentIntent);
    setPaymentStatus('success');
    // Redirect to success page or update UI
  };

  const handleError = (error: string) => {
    console.error('Payment error:', error);
    setPaymentStatus('error');
  };

  if (paymentStatus === 'success') {
    return (
      <div className="success-container">
        <div className="success-icon">✓</div>
        <h2>Payment Successful!</h2>
        <p>Thank you for your purchase.</p>
      </div>
    );
  }

  return (
    <div className="payment-page">
      <h1>Complete Your Purchase</h1>
      
      <StripeProvider>
        <CheckoutForm
          amount={2999} // $29.99 in cents
          currency="usd"
          onSuccess={handleSuccess}
          onError={handleError}
        />
      </StripeProvider>
    </div>
  );
};

export default PaymentPage;
```

## Step 4: Advanced Stripe Features

### 4.1 Using Payment Element (Recommended for Production)

The Payment Element automatically handles multiple payment methods:

```tsx
// src/components/payment/PaymentElementForm.tsx
import React, { useState } from 'react';
import {
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

interface PaymentElementFormProps {
  clientSecret: string;
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

const PaymentElementForm: React.FC<PaymentElementFormProps> = ({
  clientSecret,
  onSuccess,
  onError,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/payment/success`,
      },
    });

    if (error) {
      setMessage(error.message || 'An error occurred');
      onError?.(error.message || 'Payment failed');
    } else {
      onSuccess?.();
    }

    setIsProcessing(false);
  };

  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement />
      
      {message && <div className="error-message">{message}</div>}
      
      <button disabled={isProcessing || !stripe || !elements}>
        {isProcessing ? 'Processing...' : 'Pay Now'}
      </button>
    </form>
  );
};

export default PaymentElementForm;
```

### 4.2 Saving Cards for Future Use

```typescript
// Backend: Create SetupIntent for saving cards
app.post('/api/create-setup-intent', async (req, res) => {
  try {
    const { customerId } = req.body;

    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      payment_method_types: ['card'],
    });

    res.json({
      clientSecret: setupIntent.client_secret,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Frontend: Save card
const handleSaveCard = async () => {
  const { error, setupIntent } = await stripe.confirmCardSetup(
    clientSecret,
    {
      payment_method: {
        card: cardElement,
        billing_details: { name: 'Customer Name' },
      },
    }
  );

  if (error) {
    console.error('Error saving card:', error);
  } else {
    console.log('Card saved:', setupIntent.payment_method);
  }
};
```

### 4.3 Handling 3D Secure Authentication

3D Secure (3DS) adds an extra authentication step. Stripe handles this automatically, but you should be aware of it:

```tsx
const handlePayment = async () => {
  const { error, paymentIntent } = await stripe.confirmCardPayment(
    clientSecret,
    {
      payment_method: {
        card: cardElement,
      },
    }
  );

  if (error) {
    // Handle error
  } else {
    switch (paymentIntent.status) {
      case 'succeeded':
        // Payment complete
        break;
      case 'requires_action':
        // 3DS required - Stripe.js handles the popup automatically
        break;
      case 'requires_payment_method':
        // Payment failed, ask for new payment method
        break;
    }
  }
};
```

### 4.4 Subscriptions

```javascript
// Backend: Create subscription
app.post('/api/create-subscription', async (req, res) => {
  try {
    const { customerId, priceId } = req.body;

    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
    });

    res.json({
      subscriptionId: subscription.id,
      clientSecret: subscription.latest_invoice.payment_intent.client_secret,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

---

# 6. PayPal Integration

## Quick Setup

### 6.1 Install SDK

```bash
npm install @paypal/react-paypal-js
```

### 6.2 Basic Implementation

```tsx
// src/components/payment/PayPalPayment.tsx
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js';

const PayPalPayment: React.FC<{ amount: string }> = ({ amount }) => {
  return (
    <PayPalScriptProvider options={{ 
      clientId: import.meta.env.VITE_PAYPAL_CLIENT_ID,
      currency: 'USD',
    }}>
      <PayPalButtons
        createOrder={(data, actions) => {
          return actions.order.create({
            intent: 'CAPTURE',
            purchase_units: [{
              amount: { value: amount },
            }],
          });
        }}
        onApprove={async (data, actions) => {
          const details = await actions.order?.capture();
          console.log('Payment completed:', details);
        }}
        onError={(err) => {
          console.error('PayPal error:', err);
        }}
      />
    </PayPalScriptProvider>
  );
};

export default PayPalPayment;
```

---

# 7. Egyptian Payment Gateways

## Paymob Integration

See the full implementation in the `examples/paymob/` directory.

### Key Flow:
1. Get authentication token (backend)
2. Create order (backend)
3. Get payment key (backend)
4. Display iframe or process wallet (frontend)

## Fawry Integration

### Pay at Fawry Flow:
1. Create payment request with reference number
2. Display reference number to customer
3. Customer pays at any Fawry outlet
4. Receive webhook when payment is made

---

# 8. Testing Payments

## Stripe Test Cards

| Scenario | Card Number | CVV | Expiry |
|----------|-------------|-----|--------|
| ✅ Successful payment | 4242 4242 4242 4242 | Any 3 digits | Any future date |
| ❌ Card declined | 4000 0000 0000 0002 | Any 3 digits | Any future date |
| ❌ Insufficient funds | 4000 0000 0000 9995 | Any 3 digits | Any future date |
| 🔐 3D Secure required | 4000 0025 0000 3155 | Any 3 digits | Any future date |
| ⚠️ Incorrect CVC | 4000 0000 0000 0127 | Any 3 digits | Any future date |
| ⚠️ Expired card | 4000 0000 0000 0069 | Any 3 digits | Any future date |
| 🔄 Processing error | 4000 0000 0000 0119 | Any 3 digits | Any future date |

## Testing Checklist

- [ ] Successful payment
- [ ] Failed payment (declined card)
- [ ] 3D Secure authentication
- [ ] Form validation errors
- [ ] Network errors
- [ ] Webhook delivery
- [ ] Refund processing

---

# 9. Error Handling

## Common Error Types

```typescript
// src/utils/paymentErrors.ts
export const PAYMENT_ERRORS = {
  // Card errors
  card_declined: {
    message: 'Your card was declined.',
    userMessage: 'Your card was declined. Please try a different card.',
  },
  insufficient_funds: {
    message: 'Insufficient funds.',
    userMessage: 'Your card has insufficient funds. Please try a different card.',
  },
  expired_card: {
    message: 'Card has expired.',
    userMessage: 'Your card has expired. Please use a valid card.',
  },
  incorrect_cvc: {
    message: 'Incorrect CVC.',
    userMessage: 'The security code is incorrect. Please check and try again.',
  },
  
  // Processing errors
  processing_error: {
    message: 'Processing error.',
    userMessage: 'An error occurred while processing. Please try again.',
  },
  
  // Network errors
  network_error: {
    message: 'Network error.',
    userMessage: 'Unable to connect. Please check your internet and try again.',
  },
};

export const getErrorMessage = (errorCode: string): string => {
  return PAYMENT_ERRORS[errorCode]?.userMessage || 
    'An unexpected error occurred. Please try again.';
};
```

## Error Handling Component

```tsx
// src/components/payment/PaymentError.tsx
import React from 'react';

interface PaymentErrorProps {
  error: string;
  onRetry?: () => void;
}

const PaymentError: React.FC<PaymentErrorProps> = ({ error, onRetry }) => {
  return (
    <div className="payment-error">
      <div className="error-icon">❌</div>
      <h3>Payment Failed</h3>
      <p>{error}</p>
      {onRetry && (
        <button onClick={onRetry}>Try Again</button>
      )}
    </div>
  );
};

export default PaymentError;
```

---

# 10. Best Practices

## Frontend Best Practices

1. **Always use Elements/hosted fields** - Never collect raw card data
2. **Show loading states** - Users need feedback during processing
3. **Handle all error cases** - Display clear error messages
4. **Disable submit button** - Prevent double submissions
5. **Test thoroughly** - Use all test card scenarios

## Backend Best Practices

1. **Verify webhook signatures** - Prevent spoofed requests
2. **Use idempotency keys** - Prevent duplicate charges
3. **Log transactions** - Keep records for debugging
4. **Handle webhook retries** - Stripe retries failed webhooks
5. **Secure your secret keys** - Use environment variables

## Security Best Practices

1. **Use HTTPS everywhere**
2. **Implement CSP headers**
3. **Validate amounts server-side**
4. **Don't trust client-side data**
5. **Keep dependencies updated**

---

# 11. Troubleshooting

## Common Issues

### "Stripe has not loaded"
```typescript
// Make sure to check if stripe is loaded
if (!stripe || !elements) {
  return <div>Loading...</div>;
}
```

### CORS Errors
```javascript
// Backend: Enable CORS properly
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));
```

### "Invalid API Key"
- Check you're using the correct key type (publishable vs secret)
- Verify the key matches your environment (test vs live)

### Webhooks Not Working
1. Check webhook endpoint URL is correct
2. Verify webhook secret is correct
3. Use Stripe CLI for local testing:
```bash
stripe listen --forward-to localhost:3001/api/webhook
```

---

# 12. Glossary

| Term | Definition |
|------|------------|
| **Payment Gateway** | Service that processes credit card payments |
| **Payment Intent** | Stripe object representing a payment lifecycle |
| **Client Secret** | Temporary key used to complete payment on frontend |
| **Tokenization** | Converting card data to a secure token |
| **PCI DSS** | Security standard for handling card data |
| **3D Secure** | Additional authentication layer for cards |
| **Webhook** | HTTP callback for server-to-server notifications |
| **Idempotency** | Ensuring operation happens only once |
| **Settlement** | Actual transfer of funds to merchant |
| **Chargeback** | Customer disputes a charge with their bank |

---

## 📚 Additional Resources

- [Stripe Documentation](https://stripe.com/docs)
- [Stripe React SDK](https://stripe.com/docs/stripe-js/react)
- [PayPal Developer](https://developer.paypal.com)
- [Paymob Documentation](https://docs.paymob.com)
- [PCI DSS Overview](https://www.pcisecuritystandards.org)

---

## 🤝 Contributing

Found an error or want to add something? Feel free to contribute!

---

**Last Updated**: December 2024

**Author**: React Payment Guide Team

---

> 💡 **Remember**: Always test thoroughly before going live with real payments!
