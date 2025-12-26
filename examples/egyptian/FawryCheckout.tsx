// =============================================================================
// FAWRY INTEGRATION EXAMPLE (Egyptian Cash Payment Gateway)
// =============================================================================
// Fawry is Egypt's leading fintech platform for cash payments
// Customers can pay at 200,000+ retail locations across Egypt
// Documentation: https://developer.fawrystaging.com/
// =============================================================================

import React, { useState, useCallback } from 'react';

// =============================================================================
// TYPES
// =============================================================================

interface FawryConfig {
  merchantCode: string;
  securityKey: string;  // Used for signature generation (backend only!)
  environment: 'staging' | 'production';
}

interface FawryChargeItem {
  itemId: string;
  description: string;
  quantity: number;
  price: number;  // Price per item in EGP
}

interface FawryCustomer {
  merchantRefNum: string;  // Your order reference
  customerProfileId?: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
}

interface FawryPaymentRequest {
  customer: FawryCustomer;
  items: FawryChargeItem[];
  paymentMethod: 'PAYATFAWRY' | 'CARD' | 'MWALLET';
  returnUrl?: string;
  language?: 'ar-eg' | 'en-gb';
  currencyCode?: string;
}

interface FawryPaymentResponse {
  type: string;
  referenceNumber: string;
  merchantRefNumber: string;
  expirationTime: number;
  statusCode: string;
  statusDescription: string;
  paymentAmount: number;
}

interface UseFawryReturn {
  isLoading: boolean;
  error: string | null;
  paymentResponse: FawryPaymentResponse | null;
  initializePayment: (request: FawryPaymentRequest) => Promise<FawryPaymentResponse | null>;
  clearError: () => void;
}

// =============================================================================
// FAWRY API ENDPOINTS
// =============================================================================

const FAWRY_ENDPOINTS = {
  staging: {
    base: 'https://atfawry.fawrystaging.com',
    plugin: 'https://atfawry.fawrystaging.com/atfawry/plugin/assets/payments/js/fawrypay-payments.js',
  },
  production: {
    base: 'https://www.atfawry.com',
    plugin: 'https://www.atfawry.com/atfawry/plugin/assets/payments/js/fawrypay-payments.js',
  },
};

// =============================================================================
// SIGNATURE GENERATION
// =============================================================================
// IMPORTANT: This should be done on the backend, not in frontend code!

/**
 * Generates the signature for Fawry API requests
 * Must be called from your backend server
 */
const generateSignature = async (
  merchantCode: string,
  merchantRefNum: string,
  customerProfileId: string,
  itemIds: string,
  totalPrice: string,
  securityKey: string
): Promise<string> => {
  // In production, call your backend API to generate this
  // The signature is: SHA256(merchantCode + merchantRefNum + customerProfileId + itemIds + totalPrice + securityKey)
  
  const dataToHash = `${merchantCode}${merchantRefNum}${customerProfileId}${itemIds}${totalPrice}${securityKey}`;
  
  // Using Web Crypto API
  const encoder = new TextEncoder();
  const data = encoder.encode(dataToHash);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  return hashHex;
};

// =============================================================================
// CUSTOM HOOK: useFawry
// =============================================================================

export const useFawry = (config: FawryConfig): UseFawryReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentResponse, setPaymentResponse] = useState<FawryPaymentResponse | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const initializePayment = useCallback(async (
    request: FawryPaymentRequest
  ): Promise<FawryPaymentResponse | null> => {
    setIsLoading(true);
    setError(null);
    setPaymentResponse(null);

    try {
      // Calculate total price
      const totalPrice = request.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      ).toFixed(2);

      // Get item IDs as comma-separated string
      const itemIds = request.items.map(item => item.itemId).join('');

      // Generate signature (should be done on backend!)
      const signature = await generateSignature(
        config.merchantCode,
        request.customer.merchantRefNum,
        request.customer.customerProfileId || '',
        itemIds,
        totalPrice,
        config.securityKey
      );

      // Prepare charge request
      const chargeRequest = {
        merchantCode: config.merchantCode,
        merchantRefNum: request.customer.merchantRefNum,
        customerProfileId: request.customer.customerProfileId,
        customerName: request.customer.customerName,
        customerMobile: request.customer.customerMobile,
        customerEmail: request.customer.customerEmail,
        paymentMethod: request.paymentMethod,
        currencyCode: request.currencyCode || 'EGP',
        language: request.language || 'en-gb',
        chargeItems: request.items.map(item => ({
          itemId: item.itemId,
          description: item.description,
          price: item.price,
          quantity: item.quantity,
        })),
        returnUrl: request.returnUrl || window.location.href,
        signature,
      };

      // Make API call
      const endpoint = FAWRY_ENDPOINTS[config.environment];
      const response = await fetch(`${endpoint.base}/ECommerceWeb/Fawry/payments/charge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chargeRequest),
      });

      if (!response.ok) {
        throw new Error('Failed to initialize Fawry payment');
      }

      const data: FawryPaymentResponse = await response.json();
      
      if (data.statusCode !== '200') {
        throw new Error(data.statusDescription || 'Payment initialization failed');
      }

      setPaymentResponse(data);
      return data;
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
    paymentResponse,
    initializePayment,
    clearError,
  };
};

// =============================================================================
// FAWRY PAY AT FAWRY COMPONENT
// =============================================================================
// For cash payments at Fawry outlets

interface FawryPayAtFawryProps {
  referenceNumber: string;
  amount: number;
  expirationDate: Date;
  currency?: string;
}

export const FawryPayAtFawryInstructions: React.FC<FawryPayAtFawryProps> = ({
  referenceNumber,
  amount,
  expirationDate,
  currency = 'EGP',
}) => {
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(referenceNumber);
      alert('Reference number copied!');
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className="fawry-pay-instructions">
      <div className="fawry-header">
        <img 
          src="https://developer.fawrystaging.com/img/logo.png" 
          alt="Fawry" 
          className="fawry-logo"
        />
        <h2>Pay at Fawry</h2>
      </div>

      <div className="reference-section">
        <h3>Your Payment Reference</h3>
        <div className="reference-number">
          <span>{referenceNumber}</span>
          <button onClick={copyToClipboard} className="copy-btn">
            📋 Copy
          </button>
        </div>
      </div>

      <div className="payment-details">
        <div className="detail-row">
          <span>Amount to Pay:</span>
          <span className="amount">{amount.toFixed(2)} {currency}</span>
        </div>
        <div className="detail-row">
          <span>Valid Until:</span>
          <span className="expiry">{formatDate(expirationDate)}</span>
        </div>
      </div>

      <div className="instructions">
        <h4>How to Pay:</h4>
        <ol>
          <li>Visit any Fawry outlet or use the Fawry app</li>
          <li>Tell the cashier you want to pay for "Fawry Code"</li>
          <li>Provide the reference number: <strong>{referenceNumber}</strong></li>
          <li>Pay the amount: <strong>{amount.toFixed(2)} {currency}</strong></li>
          <li>Keep your receipt as proof of payment</li>
        </ol>
      </div>

      <div className="fawry-locations">
        <h4>Find Nearest Fawry Location:</h4>
        <p>
          <a href="https://fawry.com/storelocator" target="_blank" rel="noopener noreferrer">
            🗺️ View Store Locator
          </a>
        </p>
      </div>

      <div className="warning">
        ⚠️ Please complete payment before {formatDate(expirationDate)} or your order will be cancelled.
      </div>

      <style>{`
        .fawry-pay-instructions {
          max-width: 500px;
          margin: 0 auto;
          padding: 24px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.1);
        }

        .fawry-header {
          text-align: center;
          margin-bottom: 24px;
        }

        .fawry-logo {
          width: 100px;
          margin-bottom: 16px;
        }

        .fawry-header h2 {
          color: #1a1a1a;
          margin: 0;
        }

        .reference-section {
          background: #f0f7ff;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 20px;
          text-align: center;
        }

        .reference-section h3 {
          margin: 0 0 12px;
          color: #333;
          font-size: 14px;
        }

        .reference-number {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }

        .reference-number span {
          font-size: 28px;
          font-weight: bold;
          color: #0066cc;
          letter-spacing: 2px;
          font-family: monospace;
        }

        .copy-btn {
          background: #0066cc;
          color: white;
          border: none;
          padding: 8px 12px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }

        .copy-btn:hover {
          background: #0052a3;
        }

        .payment-details {
          margin-bottom: 24px;
        }

        .detail-row {
          display: flex;
          justify-content: space-between;
          padding: 12px 0;
          border-bottom: 1px solid #e0e0e0;
        }

        .amount {
          font-weight: bold;
          font-size: 18px;
          color: #22c55e;
        }

        .expiry {
          color: #dc3545;
          font-weight: 500;
        }

        .instructions {
          background: #f8f9fa;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 20px;
        }

        .instructions h4 {
          margin: 0 0 12px;
        }

        .instructions ol {
          margin: 0;
          padding-left: 20px;
        }

        .instructions li {
          margin-bottom: 8px;
          color: #555;
        }

        .fawry-locations {
          text-align: center;
          margin-bottom: 20px;
        }

        .fawry-locations h4 {
          margin-bottom: 8px;
        }

        .fawry-locations a {
          color: #0066cc;
          text-decoration: none;
          font-weight: 500;
        }

        .warning {
          background: #fff3cd;
          color: #856404;
          padding: 12px;
          border-radius: 8px;
          text-align: center;
          font-size: 14px;
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// COMPLETE FAWRY CHECKOUT COMPONENT
// =============================================================================

interface FawryCheckoutProps {
  config: FawryConfig;
  items: FawryChargeItem[];
  customerInfo: {
    name: string;
    email: string;
    phone: string;
  };
  onSuccess?: (response: FawryPaymentResponse) => void;
  onError?: (error: string) => void;
}

export const FawryCheckout: React.FC<FawryCheckoutProps> = ({
  config,
  items,
  customerInfo,
  onSuccess,
  onError,
}) => {
  const { isLoading, error, paymentResponse, initializePayment, clearError } = useFawry(config);
  const [selectedMethod, setSelectedMethod] = useState<'PAYATFAWRY' | 'CARD'>('PAYATFAWRY');

  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handlePayment = async () => {
    const merchantRefNum = `ORDER-${Date.now()}`;
    
    const request: FawryPaymentRequest = {
      customer: {
        merchantRefNum,
        customerName: customerInfo.name,
        customerEmail: customerInfo.email,
        customerMobile: customerInfo.phone,
      },
      items,
      paymentMethod: selectedMethod,
      language: 'en-gb',
    };

    const response = await initializePayment(request);
    
    if (response) {
      onSuccess?.(response);
    } else if (error) {
      onError?.(error);
    }
  };

  // If we have a "Pay at Fawry" response, show instructions
  if (paymentResponse && selectedMethod === 'PAYATFAWRY') {
    const expirationDate = new Date(paymentResponse.expirationTime);
    
    return (
      <FawryPayAtFawryInstructions
        referenceNumber={paymentResponse.referenceNumber}
        amount={paymentResponse.paymentAmount}
        expirationDate={expirationDate}
      />
    );
  }

  return (
    <div className="fawry-checkout">
      <h2>Fawry Payment</h2>
      
      {/* Order Summary */}
      <div className="order-summary">
        <h3>Order Summary</h3>
        {items.map((item, index) => (
          <div key={index} className="item-row">
            <span>{item.description} × {item.quantity}</span>
            <span>{(item.price * item.quantity).toFixed(2)} EGP</span>
          </div>
        ))}
        <div className="total-row">
          <span>Total</span>
          <span>{totalAmount.toFixed(2)} EGP</span>
        </div>
      </div>

      {/* Payment Method Selection */}
      <div className="payment-methods">
        <h3>Select Payment Method</h3>
        
        <label className={`method-option ${selectedMethod === 'PAYATFAWRY' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="paymentMethod"
            value="PAYATFAWRY"
            checked={selectedMethod === 'PAYATFAWRY'}
            onChange={() => setSelectedMethod('PAYATFAWRY')}
          />
          <div className="method-info">
            <span className="method-name">💵 Pay at Fawry</span>
            <span className="method-desc">Pay cash at any Fawry outlet</span>
          </div>
        </label>

        <label className={`method-option ${selectedMethod === 'CARD' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="paymentMethod"
            value="CARD"
            checked={selectedMethod === 'CARD'}
            onChange={() => setSelectedMethod('CARD')}
          />
          <div className="method-info">
            <span className="method-name">💳 Credit/Debit Card</span>
            <span className="method-desc">Pay online with your card</span>
          </div>
        </label>
      </div>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={clearError}>Dismiss</button>
        </div>
      )}

      <button 
        onClick={handlePayment}
        disabled={isLoading}
        className="pay-button"
      >
        {isLoading ? 'Processing...' : `Pay ${totalAmount.toFixed(2)} EGP`}
      </button>

      <p className="security-note">
        🔒 Secured by Fawry
      </p>

      <style>{`
        .fawry-checkout {
          max-width: 500px;
          margin: 0 auto;
          padding: 24px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }

        .fawry-checkout h2 {
          text-align: center;
          margin-bottom: 24px;
        }

        .order-summary {
          background: #f8f9fa;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 24px;
        }

        .order-summary h3 {
          margin: 0 0 16px;
        }

        .item-row {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #e0e0e0;
        }

        .total-row {
          display: flex;
          justify-content: space-between;
          padding-top: 12px;
          margin-top: 8px;
          border-top: 2px solid #333;
          font-weight: bold;
          font-size: 18px;
        }

        .payment-methods {
          margin-bottom: 24px;
        }

        .payment-methods h3 {
          margin-bottom: 16px;
        }

        .method-option {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 16px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          margin-bottom: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .method-option:hover {
          border-color: #0066cc;
        }

        .method-option.selected {
          border-color: #0066cc;
          background: #f0f7ff;
        }

        .method-option input {
          width: 20px;
          height: 20px;
        }

        .method-info {
          display: flex;
          flex-direction: column;
        }

        .method-name {
          font-weight: 500;
          font-size: 16px;
        }

        .method-desc {
          font-size: 14px;
          color: #666;
        }

        .error-message {
          background: #fff5f5;
          color: #dc3545;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .error-message button {
          background: none;
          border: none;
          color: #dc3545;
          cursor: pointer;
          font-weight: bold;
        }

        .pay-button {
          width: 100%;
          padding: 16px;
          background: #0066cc;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 18px;
          font-weight: bold;
          cursor: pointer;
          transition: background 0.2s;
        }

        .pay-button:hover {
          background: #0052a3;
        }

        .pay-button:disabled {
          background: #ccc;
          cursor: not-allowed;
        }

        .security-note {
          text-align: center;
          color: #666;
          font-size: 14px;
          margin-top: 16px;
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// EXAMPLE USAGE PAGE
// =============================================================================

const FawryCheckoutPage: React.FC = () => {
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [paymentRef, setPaymentRef] = useState<string | null>(null);

  // Fawry configuration
  // In production, get these from environment variables
  // IMPORTANT: securityKey should only be used on the backend!
  const fawryConfig: FawryConfig = {
    merchantCode: 'YOUR_MERCHANT_CODE',
    securityKey: 'YOUR_SECURITY_KEY',  // Don't expose in production frontend!
    environment: 'staging',  // Use 'production' for live
  };

  const items: FawryChargeItem[] = [
    {
      itemId: 'SKU001',
      description: 'Book: The Great Gatsby',
      quantity: 1,
      price: 150.00,
    },
    {
      itemId: 'SKU002',
      description: 'Book: 1984',
      quantity: 2,
      price: 120.00,
    },
  ];

  const customerInfo = {
    name: 'Ahmed Mohamed',
    email: 'ahmed@example.com',
    phone: '01234567890',
  };

  const handleSuccess = (response: FawryPaymentResponse) => {
    console.log('Payment initialized:', response);
    setPaymentRef(response.referenceNumber);
    setPaymentComplete(true);
  };

  if (paymentComplete) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <h2>✅ Payment Reference Created!</h2>
        <p>Reference: <strong>{paymentRef}</strong></p>
        <p>Please complete your payment at any Fawry outlet.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px' }}>
      <FawryCheckout
        config={fawryConfig}
        items={items}
        customerInfo={customerInfo}
        onSuccess={handleSuccess}
        onError={(error) => console.error('Payment error:', error)}
      />
    </div>
  );
};

export default FawryCheckoutPage;

// =============================================================================
// BACKEND WEBHOOK HANDLER
// =============================================================================
/*

Fawry sends payment notifications via webhook. Here's how to handle them:

```javascript
// Node.js Express example
const crypto = require('crypto');

app.post('/api/fawry/webhook', (req, res) => {
  const {
    requestId,
    fawryRefNumber,
    merchantRefNumber,
    customerProfileId,
    paymentAmount,
    orderAmount,
    orderStatus,
    paymentMethod,
    paymentTime,
    statusCode,
    statusDescription,
    messageSignature,
  } = req.body;

  // Verify signature
  const dataToHash = [
    fawryRefNumber,
    merchantRefNumber,
    paymentAmount,
    orderAmount,
    orderStatus,
    paymentMethod,
    process.env.FAWRY_SECURITY_KEY,
  ].join('');

  const calculatedSignature = crypto
    .createHash('sha256')
    .update(dataToHash)
    .digest('hex');

  if (messageSignature !== calculatedSignature) {
    console.error('Invalid webhook signature');
    return res.status(400).send('Invalid signature');
  }

  // Handle different statuses
  switch (orderStatus) {
    case 'PAID':
      // Update order as paid
      await updateOrderStatus(merchantRefNumber, 'paid');
      break;
    case 'CANCELED':
      // Cancel the order
      await updateOrderStatus(merchantRefNumber, 'cancelled');
      break;
    case 'REFUNDED':
      // Process refund
      await processRefund(merchantRefNumber);
      break;
    case 'EXPIRED':
      // Handle expired payment
      await updateOrderStatus(merchantRefNumber, 'expired');
      break;
  }

  res.status(200).send('OK');
});
```

*/
