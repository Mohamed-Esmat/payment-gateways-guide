// =============================================================================
// PAYPAL INTEGRATION EXAMPLE
// =============================================================================
// This demonstrates how to integrate PayPal with React using @paypal/react-paypal-js
// =============================================================================

import React, { useState } from 'react';
import {
  PayPalScriptProvider,
  PayPalButtons,
  usePayPalScriptReducer,
  FUNDING,
} from '@paypal/react-paypal-js';

// =============================================================================
// TYPES
// =============================================================================

interface PayPalProviderProps {
  children: React.ReactNode;
  clientId: string;
  currency?: string;
  intent?: 'capture' | 'authorize';
}

interface PayPalCheckoutProps {
  amount: string;
  currency?: string;
  description?: string;
  onSuccess?: (details: PayPalOrderDetails) => void;
  onError?: (error: unknown) => void;
  onCancel?: () => void;
}

interface PayPalOrderDetails {
  id: string;
  status: string;
  payer: {
    email_address: string;
    name: {
      given_name: string;
      surname: string;
    };
  };
  purchase_units: Array<{
    amount: {
      value: string;
      currency_code: string;
    };
    shipping?: {
      address: {
        address_line_1: string;
        admin_area_2: string;
        admin_area_1: string;
        postal_code: string;
        country_code: string;
      };
    };
  }>;
}

// =============================================================================
// PAYPAL PROVIDER COMPONENT
// =============================================================================
// Wrap your app or checkout page with this provider

export const PayPalProvider: React.FC<PayPalProviderProps> = ({
  children,
  clientId,
  currency = 'USD',
  intent = 'capture',
}) => {
  const initialOptions = {
    clientId,
    currency,
    intent,
    // Enable funding sources (you can customize this)
    'enable-funding': 'venmo,card',
    // Disable specific funding sources
    // 'disable-funding': 'credit',
    // Components to load
    components: 'buttons',
    // For testing, use sandbox
    // For production, omit this or set to 'production'
  };

  return (
    <PayPalScriptProvider options={initialOptions}>
      {children}
    </PayPalScriptProvider>
  );
};

// =============================================================================
// LOADING SPINNER
// =============================================================================
// Shows while PayPal SDK is loading

const PayPalLoadingSpinner: React.FC = () => {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();

  if (isPending) {
    return (
      <div style={{ textAlign: 'center', padding: '20px' }}>
        <div className="paypal-spinner"></div>
        <p>Loading PayPal...</p>
        <style>{`
          .paypal-spinner {
            width: 40px;
            height: 40px;
            border: 3px solid #f3f3f3;
            border-top: 3px solid #0070ba;
            border-radius: 50%;
            animation: paypal-spin 1s linear infinite;
            margin: 0 auto 10px;
          }
          @keyframes paypal-spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (isRejected) {
    return (
      <div style={{ 
        color: '#dc3545', 
        padding: '20px', 
        textAlign: 'center',
        background: '#fff5f5',
        borderRadius: '8px'
      }}>
        <p>⚠️ Failed to load PayPal SDK</p>
        <p style={{ fontSize: '14px', color: '#666' }}>
          Please check your internet connection and try again.
        </p>
      </div>
    );
  }

  return null;
};

// =============================================================================
// PAYPAL CHECKOUT BUTTONS COMPONENT
// =============================================================================

export const PayPalCheckout: React.FC<PayPalCheckoutProps> = ({
  amount,
  currency = 'USD',
  description = 'Purchase',
  onSuccess,
  onError,
  onCancel,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);

  // Create order handler
  // This is called when the buyer clicks the PayPal button
  const createOrder = async () => {
    // For simple client-side integration, create order directly
    // For production, you should create the order on your server
    return await createOrderOnClient(amount, currency, description);
  };

  // Simple client-side order creation
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const createOrderOnClient = async (_amount: string, _currency: string, _description: string): Promise<string> => {
    // The PayPal SDK will handle this automatically when using PayPalButtons
    // with the createOrder callback
    
    // Return order data for PayPal to process
    // This is handled by the actions.order.create() in the actual implementation
    return 'order_id'; // Placeholder - actual implementation below
  };

  // Approve order handler
  // This is called after the buyer approves the payment
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onApprove = async (data: any, actions: any) => {
    setIsProcessing(true);
    
    try {
      // Capture the order
      const details = await actions.order.capture();
      
      console.log('PayPal payment successful:', details);
      
      // Call success callback
      onSuccess?.(details as PayPalOrderDetails);
      
      return details;
    } catch (error) {
      console.error('PayPal capture error:', error);
      onError?.(error);
      throw error;
    } finally {
      setIsProcessing(false);
    }
  };

  // Error handler
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleError = (err: any) => {
    console.error('PayPal error:', err);
    onError?.(err);
  };

  // Cancel handler
  const handleCancel = () => {
    console.log('PayPal payment cancelled');
    onCancel?.();
  };

  return (
    <div className="paypal-checkout">
      <PayPalLoadingSpinner />
      
      {isProcessing && (
        <div style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          right: 0, 
          bottom: 0,
          background: 'rgba(255,255,255,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10
        }}>
          Processing payment...
        </div>
      )}
      
      <PayPalButtons
        style={{
          layout: 'vertical',
          color: 'blue',
          shape: 'rect',
          label: 'paypal',
          height: 45,
        }}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        createOrder={(_data: any, actions: any) => {
          return actions.order.create({
            purchase_units: [
              {
                description,
                amount: {
                  currency_code: currency,
                  value: amount,
                },
              },
            ],
            // Enable shipping address collection
            application_context: {
              shipping_preference: 'GET_FROM_FILE',
            },
          });
        }}
        onApprove={onApprove}
        onError={handleError}
        onCancel={handleCancel}
        disabled={isProcessing}
      />

      {/* Optional: Show additional funding sources */}
      <PayPalButtons
        fundingSource={FUNDING.CARD}
        style={{
          layout: 'horizontal',
          color: 'black',
          shape: 'rect',
          label: 'pay',
          height: 45,
        }}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        createOrder={(_data: any, actions: any) => {
          return actions.order.create({
            purchase_units: [
              {
                description,
                amount: {
                  currency_code: currency,
                  value: amount,
                },
              },
            ],
          });
        }}
        onApprove={onApprove}
        onError={handleError}
        onCancel={handleCancel}
        disabled={isProcessing}
      />
    </div>
  );
};

// =============================================================================
// SERVER-SIDE ORDER CREATION (RECOMMENDED FOR PRODUCTION)
// =============================================================================

interface CreateOrderServerParams {
  amount: string;
  currency: string;
  items: Array<{
    name: string;
    quantity: number;
    price: string;
  }>;
}

/**
 * Creates a PayPal order via your backend server
 * This is the recommended approach for production
 */
export const createPayPalOrderOnServer = async (
  params: CreateOrderServerParams
): Promise<string> => {
  const response = await fetch('/api/paypal/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error('Failed to create PayPal order');
  }

  const data = await response.json();
  return data.orderId;
};

/**
 * Captures a PayPal order via your backend server
 */
export const capturePayPalOrderOnServer = async (
  orderId: string
): Promise<PayPalOrderDetails> => {
  const response = await fetch(`/api/paypal/capture-order/${orderId}`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error('Failed to capture PayPal order');
  }

  return response.json();
};

// =============================================================================
// ADVANCED: PAYPAL CHECKOUT WITH SERVER-SIDE INTEGRATION
// =============================================================================

interface PayPalServerCheckoutProps {
  items: Array<{
    name: string;
    quantity: number;
    price: string;
  }>;
  amount: string;
  currency?: string;
  onSuccess?: (details: PayPalOrderDetails) => void;
  onError?: (error: unknown) => void;
}

export const PayPalServerCheckout: React.FC<PayPalServerCheckoutProps> = ({
  items,
  amount,
  currency = 'USD',
  onSuccess,
  onError,
}) => {
  return (
    <div className="paypal-server-checkout">
      <PayPalLoadingSpinner />
      
      <PayPalButtons
        style={{
          layout: 'vertical',
          color: 'gold',
          shape: 'rect',
          label: 'checkout',
        }}
        createOrder={async () => {
          try {
            // Create order on your server
            const orderId = await createPayPalOrderOnServer({
              amount,
              currency,
              items,
            });
            return orderId;
          } catch (error) {
            console.error('Error creating order:', error);
            onError?.(error);
            throw error;
          }
        }}
        onApprove={async (data) => {
          try {
            // Capture order on your server
            const details = await capturePayPalOrderOnServer(data.orderID);
            onSuccess?.(details);
          } catch (error) {
            console.error('Error capturing order:', error);
            onError?.(error);
          }
        }}
        onError={(err) => {
          console.error('PayPal error:', err);
          onError?.(err);
        }}
      />
    </div>
  );
};

// =============================================================================
// COMPLETE EXAMPLE: PAYPAL CHECKOUT PAGE
// =============================================================================

const PayPalCheckoutPage: React.FC = () => {
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [orderDetails, setOrderDetails] = useState<PayPalOrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Get PayPal Client ID from environment variable
  // For Vite: import.meta.env.VITE_PAYPAL_CLIENT_ID
  // For Create React App: process.env.REACT_APP_PAYPAL_CLIENT_ID
  const clientId = 'YOUR_PAYPAL_CLIENT_ID'; // Replace with your actual client ID

  const handleSuccess = (details: PayPalOrderDetails) => {
    console.log('Payment successful!', details);
    setOrderDetails(details);
    setPaymentComplete(true);
  };

  const handleError = (err: unknown) => {
    console.error('Payment error:', err);
    setError('Payment failed. Please try again.');
  };

  if (paymentComplete && orderDetails) {
    return (
      <div style={styles.successContainer}>
        <div style={styles.successIcon}>✓</div>
        <h2>Payment Successful!</h2>
        <p>Thank you, {orderDetails.payer.name.given_name}!</p>
        <p style={styles.orderId}>Order ID: {orderDetails.id}</p>
        <p>
          A confirmation has been sent to {orderDetails.payer.email_address}
        </p>
        <button 
          style={styles.button}
          onClick={() => window.location.reload()}
        >
          Make Another Payment
        </button>
      </div>
    );
  }

  return (
    <PayPalProvider clientId={clientId}>
      <div style={styles.container}>
        <h1 style={styles.title}>PayPal Checkout Example</h1>
        
        {/* Order Summary */}
        <div style={styles.orderSummary}>
          <h3>Order Summary</h3>
          <div style={styles.summaryRow}>
            <span>Product</span>
            <span>$99.99</span>
          </div>
          <div style={styles.summaryRow}>
            <span>Shipping</span>
            <span>$5.00</span>
          </div>
          <div style={{ ...styles.summaryRow, ...styles.total }}>
            <span>Total</span>
            <span>$104.99</span>
          </div>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
            <button 
              style={styles.dismissButton}
              onClick={() => setError(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* PayPal Buttons */}
        <div style={styles.paypalContainer}>
          <PayPalCheckout
            amount="104.99"
            currency="USD"
            description="Product Purchase"
            onSuccess={handleSuccess}
            onError={handleError}
            onCancel={() => console.log('Payment cancelled')}
          />
        </div>

        {/* Security Badge */}
        <div style={styles.securityBadge}>
          🔒 Payments are secure and encrypted
        </div>
      </div>
    </PayPalProvider>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    maxWidth: '500px',
    margin: '40px auto',
    padding: '30px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  title: {
    textAlign: 'center',
    marginBottom: '30px',
    color: '#333',
  },
  orderSummary: {
    background: '#f8f9fa',
    padding: '20px',
    borderRadius: '8px',
    marginBottom: '30px',
  },
  summaryRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '10px 0',
    borderBottom: '1px solid #e0e0e0',
  },
  total: {
    fontWeight: 'bold',
    fontSize: '18px',
    borderBottom: 'none',
    borderTop: '2px solid #333',
    marginTop: '10px',
    paddingTop: '15px',
  },
  paypalContainer: {
    position: 'relative',
    minHeight: '200px',
  },
  error: {
    background: '#fff5f5',
    color: '#dc3545',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dismissButton: {
    background: 'none',
    border: 'none',
    color: '#dc3545',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
  securityBadge: {
    textAlign: 'center',
    color: '#666',
    marginTop: '20px',
    fontSize: '14px',
  },
  successContainer: {
    maxWidth: '500px',
    margin: '40px auto',
    padding: '40px',
    textAlign: 'center',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  successIcon: {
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
  },
  orderId: {
    color: '#666',
    fontFamily: 'monospace',
    background: '#f8f9fa',
    padding: '10px',
    borderRadius: '4px',
    margin: '15px 0',
  },
  button: {
    background: '#0070ba',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    fontSize: '16px',
    cursor: 'pointer',
    marginTop: '20px',
  },
};

export default PayPalCheckoutPage;

// =============================================================================
// INSTALLATION & SETUP
// =============================================================================
/*

1. Install the PayPal React SDK:
   npm install @paypal/react-paypal-js

2. Get your PayPal Client ID:
   - Go to https://developer.paypal.com/
   - Log in or create an account
   - Go to "My Apps & Credentials"
   - Create a new app or use an existing one
   - Copy the Client ID

3. For Sandbox (Testing):
   - Use sandbox credentials
   - Use test buyer accounts to test payments

4. For Production:
   - Switch to live credentials
   - Complete PayPal's verification process

5. Backend Integration (Recommended):
   - Create orders on your server
   - Capture payments on your server
   - This ensures payment integrity

*/
