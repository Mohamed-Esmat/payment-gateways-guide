// =============================================================================
// STRIPE BACKEND SERVER - Complete Implementation
// =============================================================================
// This file contains all the backend endpoints needed for Stripe integration
// Run this with: node server.js
// =============================================================================

// Load environment variables from .env file
require('dotenv').config();

const express = require('express');
const cors = require('cors');

// =============================================================================
// INITIALIZE STRIPE
// =============================================================================
// The secret key is used ONLY on the server, NEVER in frontend code

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

if (!process.env.STRIPE_SECRET_KEY) {
  console.error('⚠️ STRIPE_SECRET_KEY is not set in environment variables');
  process.exit(1);
}

// =============================================================================
// EXPRESS APP SETUP
// =============================================================================

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// Parse JSON for most routes
app.use(express.json());

// =============================================================================
// ROUTE: Create Payment Intent
// =============================================================================
// POST /api/create-payment-intent
// 
// This creates a PaymentIntent, which represents a payment "session"
// The client_secret is sent to the frontend to complete the payment

app.post('/api/create-payment-intent', async (req, res) => {
  try {
    const {
      amount,           // Required: Amount in cents (e.g., 2999 = $29.99)
      currency = 'usd', // Optional: Currency code
      description,      // Optional: Description of the payment
      receipt_email,    // Optional: Email for receipt
      metadata = {},    // Optional: Custom data to store with payment
    } = req.body;

    // Validate amount
    if (!amount || typeof amount !== 'number') {
      return res.status(400).json({
        error: 'Amount is required and must be a number',
      });
    }

    // Minimum amount check (50 cents for most currencies)
    if (amount < 50) {
      return res.status(400).json({
        error: 'Amount must be at least 50 cents',
      });
    }

    // Create PaymentIntent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      description,
      receipt_email,
      metadata: {
        ...metadata,
        created_at: new Date().toISOString(),
      },
      
      // Enable automatic payment methods (cards, Apple Pay, Google Pay, etc.)
      automatic_payment_methods: {
        enabled: true,
      },
      
      // Optional: Add statement descriptor (appears on customer's statement)
      // statement_descriptor: 'YOUR COMPANY',
    });

    console.log(`✅ PaymentIntent created: ${paymentIntent.id}`);

    // Return client_secret to frontend
    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
    });
  } catch (error) {
    console.error('❌ Error creating payment intent:', error);
    
    // Handle specific Stripe errors
    if (error.type === 'StripeCardError') {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({
      error: 'Failed to create payment intent',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

// =============================================================================
// ROUTE: Create Setup Intent (for saving cards)
// =============================================================================
// POST /api/create-setup-intent
//
// Use this to save a customer's card for future payments (subscriptions, etc.)

app.post('/api/create-setup-intent', async (req, res) => {
  try {
    const { customerId, metadata = {} } = req.body;

    // Create customer if not provided
    let customer;
    if (customerId) {
      customer = await stripe.customers.retrieve(customerId);
    } else {
      customer = await stripe.customers.create({
        metadata,
      });
    }

    // Create SetupIntent
    const setupIntent = await stripe.setupIntents.create({
      customer: customer.id,
      payment_method_types: ['card'],
      metadata,
    });

    console.log(`✅ SetupIntent created: ${setupIntent.id}`);

    res.json({
      clientSecret: setupIntent.client_secret,
      setupIntentId: setupIntent.id,
      customerId: customer.id,
    });
  } catch (error) {
    console.error('❌ Error creating setup intent:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============================================================================
// ROUTE: Get Payment Status
// =============================================================================
// GET /api/payment-status/:paymentIntentId
//
// Check the status of a payment

app.get('/api/payment-status/:paymentIntentId', async (req, res) => {
  try {
    const { paymentIntentId } = req.params;

    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    res.json({
      id: paymentIntent.id,
      status: paymentIntent.status,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      created: paymentIntent.created,
      metadata: paymentIntent.metadata,
    });
  } catch (error) {
    console.error('❌ Error retrieving payment:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============================================================================
// ROUTE: Process Refund
// =============================================================================
// POST /api/refund
//
// Issue a refund for a payment

app.post('/api/refund', async (req, res) => {
  try {
    const {
      paymentIntentId,
      amount,      // Optional: partial refund amount in cents
      reason,      // Optional: 'duplicate', 'fraudulent', 'requested_by_customer'
    } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({ error: 'paymentIntentId is required' });
    }

    const refundParams = {
      payment_intent: paymentIntentId,
    };

    if (amount) {
      refundParams.amount = amount;
    }

    if (reason) {
      refundParams.reason = reason;
    }

    const refund = await stripe.refunds.create(refundParams);

    console.log(`✅ Refund created: ${refund.id}`);

    res.json({
      refundId: refund.id,
      status: refund.status,
      amount: refund.amount,
    });
  } catch (error) {
    console.error('❌ Error creating refund:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============================================================================
// ROUTE: List Customer Payment Methods
// =============================================================================
// GET /api/payment-methods/:customerId
//
// Get saved payment methods for a customer

app.get('/api/payment-methods/:customerId', async (req, res) => {
  try {
    const { customerId } = req.params;

    const paymentMethods = await stripe.paymentMethods.list({
      customer: customerId,
      type: 'card',
    });

    res.json({
      paymentMethods: paymentMethods.data.map(pm => ({
        id: pm.id,
        brand: pm.card.brand,
        last4: pm.card.last4,
        expMonth: pm.card.exp_month,
        expYear: pm.card.exp_year,
      })),
    });
  } catch (error) {
    console.error('❌ Error listing payment methods:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============================================================================
// ROUTE: Webhook Handler
// =============================================================================
// POST /api/webhook
//
// Stripe sends events to this endpoint (payment succeeded, failed, etc.)
// IMPORTANT: This route must use raw body parser, not JSON

app.post(
  '/api/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.error('⚠️ Webhook secret not configured');
      return res.status(500).send('Webhook secret not configured');
    }

    let event;

    try {
      // Verify the webhook signature
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.error('❌ Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    console.log(`📩 Received webhook: ${event.type}`);

    // Handle the event
    try {
      switch (event.type) {
        // ================================================================
        // PAYMENT EVENTS
        // ================================================================
        case 'payment_intent.succeeded': {
          const paymentIntent = event.data.object;
          console.log(`✅ Payment succeeded: ${paymentIntent.id}`);
          
          // TODO: Fulfill the order
          // - Update order status in your database
          // - Send confirmation email
          // - Trigger shipping/delivery
          
          break;
        }

        case 'payment_intent.payment_failed': {
          const failedPayment = event.data.object;
          console.log(`❌ Payment failed: ${failedPayment.id}`);
          
          // TODO: Handle failed payment
          // - Notify customer
          // - Update order status
          
          break;
        }

        case 'payment_intent.processing': {
          const processingPayment = event.data.object;
          console.log(`⏳ Payment processing: ${processingPayment.id}`);
          break;
        }

        // ================================================================
        // REFUND EVENTS
        // ================================================================
        case 'charge.refunded': {
          const refund = event.data.object;
          console.log(`💰 Refund processed: ${refund.id}`);
          
          // TODO: Handle refund
          // - Update order status
          // - Notify customer
          
          break;
        }

        // ================================================================
        // DISPUTE EVENTS
        // ================================================================
        case 'charge.dispute.created': {
          const dispute = event.data.object;
          console.log(`⚠️ Dispute created: ${dispute.id}`);
          
          // TODO: Handle dispute
          // - Review the dispute
          // - Prepare evidence
          
          break;
        }

        // ================================================================
        // CUSTOMER EVENTS
        // ================================================================
        case 'customer.created': {
          const customer = event.data.object;
          console.log(`👤 Customer created: ${customer.id}`);
          break;
        }

        // ================================================================
        // DEFAULT
        // ================================================================
        default:
          console.log(`ℹ️ Unhandled event type: ${event.type}`);
      }
    } catch (error) {
      console.error('Error processing webhook:', error);
      return res.status(500).send('Webhook handler error');
    }

    // Return 200 to acknowledge receipt
    res.json({ received: true });
  }
);

// =============================================================================
// HEALTH CHECK ROUTE
// =============================================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    stripe: !!process.env.STRIPE_SECRET_KEY,
  });
});

// =============================================================================
// START SERVER
// =============================================================================

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                 Stripe Backend Server                       ║
╠════════════════════════════════════════════════════════════╣
║  🚀 Server running on port ${PORT}                           ║
║  📍 API URL: http://localhost:${PORT}/api                     ║
║                                                             ║
║  Available endpoints:                                       ║
║  • POST /api/create-payment-intent                          ║
║  • POST /api/create-setup-intent                            ║
║  • GET  /api/payment-status/:id                             ║
║  • POST /api/refund                                         ║
║  • GET  /api/payment-methods/:customerId                    ║
║  • POST /api/webhook                                        ║
║  • GET  /api/health                                         ║
╚════════════════════════════════════════════════════════════╝

  💡 For local webhook testing, run:
     stripe listen --forward-to localhost:${PORT}/api/webhook
  `);
});

// =============================================================================
// GRACEFUL SHUTDOWN
// =============================================================================

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  process.exit(0);
});
