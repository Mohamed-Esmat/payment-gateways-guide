// =============================================================================
// PAYMOB INTEGRATION EXAMPLE (Egypt's Most Popular Payment Gateway)
// =============================================================================
// Paymob Accept is the leading payment gateway in Egypt
// Documentation: https://docs.paymob.com/
// =============================================================================

import React, { useState, useCallback } from 'react';

// =============================================================================
// TYPES
// =============================================================================

interface PaymobConfig {
  apiKey: string;
  integrationId: string; // Card payments integration ID
  iframeId: string;      // Iframe ID for the hosted form
}

interface PaymobOrderData {
  amount: number;         // Amount in cents (e.g., 10000 = 100 EGP)
  currency: string;       // EGP, USD, EUR, etc.
  merchantOrderId: string;
  items: PaymobItem[];
  billingData: PaymobBillingData;
}

interface PaymobItem {
  name: string;
  amount: number;        // Price in cents
  quantity: number;
  description?: string;
}

interface PaymobBillingData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street?: string;
  building?: string;
  floor?: string;
  apartment?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

interface PaymobAuthResponse {
  token: string;
}

interface PaymobOrderResponse {
  id: number;
  amount_cents: number;
  merchant_order_id: string;
}

interface PaymobPaymentKeyResponse {
  token: string;
}

interface UsePaymobReturn {
  isLoading: boolean;
  error: string | null;
  paymentKey: string | null;
  initializePayment: (orderData: PaymobOrderData) => Promise<string | null>;
  clearError: () => void;
}

// =============================================================================
// PAYMOB API HELPERS
// =============================================================================
// NOTE: In production, these should be called from your backend server!
// Never expose your API key in frontend code

/**
 * Step 1: Authenticate with Paymob API
 */
const authenticatePaymob = async (apiKey: string): Promise<string> => {
  const response = await fetch('https://accept.paymob.com/api/auth/tokens', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ api_key: apiKey }),
  });

  if (!response.ok) {
    throw new Error('Failed to authenticate with Paymob');
  }

  const data: PaymobAuthResponse = await response.json();
  return data.token;
};

/**
 * Step 2: Register order with Paymob
 */
const registerOrder = async (
  authToken: string,
  amount: number,
  currency: string,
  merchantOrderId: string,
  items: PaymobItem[]
): Promise<number> => {
  const response = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      auth_token: authToken,
      delivery_needed: false,
      amount_cents: amount,
      currency,
      merchant_order_id: merchantOrderId,
      items: items.map(item => ({
        name: item.name,
        amount_cents: item.amount,
        quantity: item.quantity,
        description: item.description || '',
      })),
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to register order with Paymob');
  }

  const data: PaymobOrderResponse = await response.json();
  return data.id;
};

/**
 * Step 3: Generate payment key
 */
const generatePaymentKey = async (
  authToken: string,
  orderId: number,
  amount: number,
  currency: string,
  integrationId: string,
  billingData: PaymobBillingData
): Promise<string> => {
  const response = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      auth_token: authToken,
      amount_cents: amount,
      expiration: 3600, // Key valid for 1 hour
      order_id: orderId,
      currency,
      integration_id: integrationId,
      billing_data: {
        first_name: billingData.firstName,
        last_name: billingData.lastName,
        email: billingData.email,
        phone_number: billingData.phone,
        street: billingData.street || 'NA',
        building: billingData.building || 'NA',
        floor: billingData.floor || 'NA',
        apartment: billingData.apartment || 'NA',
        city: billingData.city || 'Cairo',
        state: billingData.state || 'Cairo',
        country: billingData.country || 'EG',
        postal_code: billingData.postalCode || '00000',
      },
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to generate payment key');
  }

  const data: PaymobPaymentKeyResponse = await response.json();
  return data.token;
};

// =============================================================================
// CUSTOM HOOK: usePaymob
// =============================================================================

export const usePaymob = (config: PaymobConfig): UsePaymobReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentKey, setPaymentKey] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const initializePayment = useCallback(async (
    orderData: PaymobOrderData
  ): Promise<string | null> => {
    setIsLoading(true);
    setError(null);
    setPaymentKey(null);

    try {
      // Step 1: Authenticate
      const authToken = await authenticatePaymob(config.apiKey);

      // Step 2: Register order
      const orderId = await registerOrder(
        authToken,
        orderData.amount,
        orderData.currency,
        orderData.merchantOrderId,
        orderData.items
      );

      // Step 3: Generate payment key
      const key = await generatePaymentKey(
        authToken,
        orderId,
        orderData.amount,
        orderData.currency,
        config.integrationId,
        orderData.billingData
      );

      setPaymentKey(key);
      return key;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Payment initialization failed';
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [config]);

  return {
    isLoading,
    error,
    paymentKey,
    initializePayment,
    clearError,
  };
};

// =============================================================================
// PAYMOB IFRAME COMPONENT
// =============================================================================
// The secure payment form is hosted by Paymob in an iframe

interface PaymobIframeProps {
  paymentKey: string;
  iframeId: string;
  onComplete?: () => void;
}

export const PaymobIframe: React.FC<PaymobIframeProps> = ({
  paymentKey,
  iframeId,
  onComplete,
}) => {
  // Construct the iframe URL
  const iframeUrl = `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${paymentKey}`;

  // Listen for payment completion (via postMessage or callback URL)
  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Verify origin is from Paymob
      if (event.origin !== 'https://accept.paymob.com') return;

      // Handle payment completion
      if (event.data?.type === 'PAYMENT_COMPLETE') {
        onComplete?.();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onComplete]);

  return (
    <div className="paymob-iframe-container">
      <iframe
        src={iframeUrl}
        title="Paymob Payment"
        width="100%"
        height="500"
        frameBorder="0"
        style={{
          border: 'none',
          borderRadius: '8px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
        }}
      />
      <style>{`
        .paymob-iframe-container {
          max-width: 500px;
          margin: 0 auto;
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// COMPLETE PAYMOB CHECKOUT COMPONENT
// =============================================================================

interface PaymobCheckoutProps {
  config: PaymobConfig;
  amount: number;         // Amount in cents (e.g., 10000 = 100 EGP)
  currency?: string;
  customerInfo: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  items: Array<{
    name: string;
    price: number;
    quantity: number;
  }>;
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

export const PaymobCheckout: React.FC<PaymobCheckoutProps> = ({
  config,
  amount,
  currency = 'EGP',
  customerInfo,
  items,
  onSuccess,
  onError,
}) => {
  const { isLoading, error, paymentKey, initializePayment } = usePaymob(config);

  // Initialize payment when component mounts
  React.useEffect(() => {
    const initialize = async () => {
      const orderData: PaymobOrderData = {
        amount,
        currency,
        merchantOrderId: `ORDER-${Date.now()}`,
        items: items.map(item => ({
          name: item.name,
          amount: item.price,
          quantity: item.quantity,
        })),
        billingData: {
          firstName: customerInfo.firstName,
          lastName: customerInfo.lastName,
          email: customerInfo.email,
          phone: customerInfo.phone,
        },
      };

      const key = await initializePayment(orderData);
      if (!key && error) {
        onError?.(error);
      }
    };

    initialize();
  }, []);

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <div className="paymob-spinner"></div>
        <p>Initializing payment...</p>
        <style>{`
          .paymob-spinner {
            width: 40px;
            height: 40px;
            border: 3px solid #e0e0e0;
            border-top-color: #1a365d;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin: 0 auto 16px;
          }
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '40px',
        color: '#dc3545',
      }}>
        <p>⚠️ {error}</p>
        <button
          onClick={() => window.location.reload()}
          style={{
            marginTop: '16px',
            padding: '10px 20px',
            background: '#1a365d',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!paymentKey) {
    return null;
  }

  return (
    <div className="paymob-checkout">
      {/* Order Summary */}
      <div style={{
        background: '#f8f9fa',
        padding: '20px',
        borderRadius: '8px',
        marginBottom: '20px',
      }}>
        <h3 style={{ marginBottom: '16px' }}>Order Summary</h3>
        {items.map((item, index) => (
          <div key={index} style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '8px 0',
            borderBottom: '1px solid #e0e0e0',
          }}>
            <span>{item.name} × {item.quantity}</span>
            <span>{(item.price * item.quantity / 100).toFixed(2)} {currency}</span>
          </div>
        ))}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          padding: '16px 0 0',
          fontWeight: 'bold',
          fontSize: '18px',
        }}>
          <span>Total</span>
          <span>{(amount / 100).toFixed(2)} {currency}</span>
        </div>
      </div>

      {/* Paymob Iframe */}
      <PaymobIframe
        paymentKey={paymentKey}
        iframeId={config.iframeId}
        onComplete={onSuccess}
      />

      {/* Security Notice */}
      <p style={{
        textAlign: 'center',
        color: '#666',
        fontSize: '14px',
        marginTop: '16px',
      }}>
        🔒 Secured by Paymob Accept
      </p>
    </div>
  );
};

// =============================================================================
// EXAMPLE USAGE PAGE
// =============================================================================

const PaymobCheckoutPage: React.FC = () => {
  const [paymentComplete, setPaymentComplete] = useState(false);

  // Paymob configuration
  // In production, get these from environment variables
  const paymobConfig: PaymobConfig = {
    apiKey: 'YOUR_PAYMOB_API_KEY',                // Replace with your API key
    integrationId: 'YOUR_CARD_INTEGRATION_ID',    // Replace with your integration ID
    iframeId: 'YOUR_IFRAME_ID',                   // Replace with your iframe ID
  };

  // Customer information
  const customerInfo = {
    firstName: 'Ahmed',
    lastName: 'Mohamed',
    email: 'ahmed@example.com',
    phone: '+201234567890',
  };

  // Order items
  const items = [
    { name: 'Product 1', price: 5000, quantity: 1 },  // 50 EGP
    { name: 'Product 2', price: 3000, quantity: 2 },  // 60 EGP
  ];

  // Total amount in cents
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (paymentComplete) {
    return (
      <div style={{
        maxWidth: '500px',
        margin: '40px auto',
        textAlign: 'center',
        padding: '40px',
      }}>
        <div style={{
          width: '80px',
          height: '80px',
          background: '#22c55e',
          color: 'white',
          fontSize: '40px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 20px',
        }}>
          ✓
        </div>
        <h2>Payment Successful!</h2>
        <p>Thank you for your purchase.</p>
        <p style={{ color: '#666' }}>
          A confirmation has been sent to your email.
        </p>
      </div>
    );
  }

  return (
    <div style={{
      maxWidth: '600px',
      margin: '40px auto',
      padding: '20px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    }}>
      <h1 style={{ textAlign: 'center', marginBottom: '30px' }}>
        Checkout
      </h1>

      <PaymobCheckout
        config={paymobConfig}
        amount={totalAmount}
        currency="EGP"
        customerInfo={customerInfo}
        items={items}
        onSuccess={() => setPaymentComplete(true)}
        onError={(error) => console.error('Payment error:', error)}
      />
    </div>
  );
};

export default PaymobCheckoutPage;

// =============================================================================
// BACKEND INTEGRATION GUIDE FOR PAYMOB
// =============================================================================
/*

For production use, create these backend endpoints:

1. POST /api/paymob/initialize
   - Authenticates with Paymob
   - Registers the order
   - Generates payment key
   - Returns payment key to frontend

2. POST /api/paymob/webhook
   - Receives transaction notifications from Paymob
   - Verifies HMAC signature
   - Updates order status
   - Important: Always verify payments via webhook!

Example Node.js backend:

```javascript
const crypto = require('crypto');

// Webhook verification
app.post('/api/paymob/webhook', async (req, res) => {
  const hmacSecret = process.env.PAYMOB_HMAC_SECRET;
  
  // Extract HMAC from request
  const receivedHmac = req.query.hmac;
  
  // Build string to hash
  const data = req.body.obj;
  const concatenatedString = [
    data.amount_cents,
    data.created_at,
    data.currency,
    data.error_occured,
    data.has_parent_transaction,
    data.id,
    data.integration_id,
    data.is_3d_secure,
    data.is_auth,
    data.is_capture,
    data.is_refunded,
    data.is_standalone_payment,
    data.is_voided,
    data.order.id,
    data.owner,
    data.pending,
    data.source_data.pan,
    data.source_data.sub_type,
    data.source_data.type,
    data.success,
  ].join('');
  
  // Calculate HMAC
  const calculatedHmac = crypto
    .createHmac('sha512', hmacSecret)
    .update(concatenatedString)
    .digest('hex');
  
  // Verify
  if (receivedHmac !== calculatedHmac) {
    return res.status(400).send('Invalid HMAC');
  }
  
  // Process the transaction
  if (data.success) {
    // Update order status to paid
    await updateOrderStatus(data.order.id, 'paid');
  } else {
    // Handle failed payment
    await updateOrderStatus(data.order.id, 'failed');
  }
  
  res.status(200).send('OK');
});
```

IMPORTANT NOTES:
- Always verify payments via webhooks
- Never trust client-side success callbacks alone
- Keep your HMAC secret secure
- Log all transactions for debugging

*/
