// =============================================================================
// CHECKOUT FORM COMPONENT - Using CardElement
// =============================================================================
// This is a complete checkout form using Stripe's CardElement
// CardElement is a pre-built component that securely collects card details
// =============================================================================

import React, { useState, FormEvent } from 'react';
import {
  CardElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import type { StripeCardElementChangeEvent } from '@stripe/stripe-js';

// =============================================================================
// CARD ELEMENT STYLING OPTIONS
// =============================================================================
// These options customize the appearance of the CardElement

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      // Font styling
      fontSize: '16px',
      fontFamily: '"Helvetica Neue", Helvetica, sans-serif',
      fontSmoothing: 'antialiased',
      fontWeight: '400',
      
      // Colors
      color: '#32325d',
      backgroundColor: 'transparent',
      
      // Placeholder
      '::placeholder': {
        color: '#aab7c4',
      },
      
      // Icons
      iconColor: '#666EE8',
    },
    invalid: {
      // Error state styling
      color: '#fa755a',
      iconColor: '#fa755a',
    },
    complete: {
      // Valid state styling
      color: '#28a745',
      iconColor: '#28a745',
    },
  },
  
  // Hide postal code field (set to false if you need it)
  hidePostalCode: true,
  
  // Disable link (Stripe's 1-click checkout)
  // disableLink: true,
};

// =============================================================================
// COMPONENT PROPS
// =============================================================================

interface CheckoutFormProps {
  // Required: Amount in smallest currency unit (cents for USD)
  amount: number;
  
  // Optional: Currency code (default: 'usd')
  currency?: string;
  
  // Optional: Product description
  description?: string;
  
  // Optional: Customer email for receipt
  customerEmail?: string;
  
  // Callbacks
  onSuccess?: (paymentIntent: unknown) => void;
  onError?: (error: string) => void;
  onProcessing?: () => void;
}

// =============================================================================
// CHECKOUT FORM COMPONENT
// =============================================================================

const CheckoutForm: React.FC<CheckoutFormProps> = ({
  amount,
  currency = 'usd',
  description,
  customerEmail,
  onSuccess,
  onError,
  onProcessing,
}) => {
  // ==========================================================================
  // STRIPE HOOKS
  // ==========================================================================
  // useStripe() returns the Stripe.js instance
  // useElements() returns the Elements instance
  // Both will be null until Stripe.js has loaded
  
  const stripe = useStripe();
  const elements = useElements();

  // ==========================================================================
  // COMPONENT STATE
  // ==========================================================================
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCardComplete, setIsCardComplete] = useState(false);
  const [cardBrand, setCardBrand] = useState<string | null>(null);

  // ==========================================================================
  // HANDLE CARD ELEMENT CHANGES
  // ==========================================================================
  // This fires whenever the user types in the card field
  
  const handleCardChange = (event: StripeCardElementChangeEvent) => {
    // Update completion status
    setIsCardComplete(event.complete);
    
    // Update card brand (visa, mastercard, etc.)
    setCardBrand(event.brand || null);
    
    // Handle errors
    if (event.error) {
      setErrorMessage(event.error.message);
    } else {
      setErrorMessage(null);
    }
  };

  // ==========================================================================
  // HANDLE FORM SUBMISSION
  // ==========================================================================
  
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    // Prevent default form submission
    event.preventDefault();

    // ========================================================================
    // VALIDATION
    // ========================================================================
    
    // Check if Stripe has loaded
    if (!stripe || !elements) {
      setErrorMessage('Payment system is still loading. Please wait...');
      return;
    }

    // Get the CardElement
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setErrorMessage('Card element not found. Please refresh the page.');
      return;
    }

    // Check if card is complete
    if (!isCardComplete) {
      setErrorMessage('Please complete your card details.');
      return;
    }

    // ========================================================================
    // START PROCESSING
    // ========================================================================
    
    setIsProcessing(true);
    setErrorMessage(null);
    onProcessing?.();

    try {
      // ======================================================================
      // STEP 1: CREATE PAYMENT INTENT ON YOUR SERVER
      // ======================================================================
      // Your server should create a PaymentIntent and return the client_secret
      
      console.log('Creating payment intent...');
      
      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          currency,
          description,
          receipt_email: customerEmail,
          metadata: {
            // Add any custom metadata you want to track
            source: 'website',
            timestamp: new Date().toISOString(),
          },
        }),
      });

      // Handle server errors
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create payment');
      }

      const { clientSecret, paymentIntentId } = await response.json();
      
      console.log('Payment intent created:', paymentIntentId);

      // ======================================================================
      // STEP 2: CONFIRM THE PAYMENT WITH STRIPE
      // ======================================================================
      // This sends the card details directly to Stripe (not your server!)
      
      console.log('Confirming payment with Stripe...');
      
      const { error, paymentIntent } = await stripe.confirmCardPayment(
        clientSecret,
        {
          payment_method: {
            card: cardElement,
            billing_details: {
              // Add billing details if you have them
              // name: customerName,
              email: customerEmail,
            },
          },
        }
      );

      // ======================================================================
      // STEP 3: HANDLE THE RESULT
      // ======================================================================
      
      if (error) {
        // Payment failed
        console.error('Payment failed:', error);
        
        // Map error codes to user-friendly messages
        const errorMessages: Record<string, string> = {
          card_declined: 'Your card was declined. Please try a different card.',
          expired_card: 'Your card has expired. Please use a valid card.',
          incorrect_cvc: 'The security code is incorrect. Please check and try again.',
          processing_error: 'An error occurred while processing. Please try again.',
          incorrect_number: 'The card number is incorrect. Please check and try again.',
        };
        
        const message = errorMessages[error.code || ''] || 
                       error.message || 
                       'Payment failed. Please try again.';
        
        setErrorMessage(message);
        onError?.(message);
      } else if (paymentIntent) {
        // Check payment status
        console.log('Payment status:', paymentIntent.status);
        
        switch (paymentIntent.status) {
          case 'succeeded':
            // Payment successful!
            console.log('Payment succeeded!');
            onSuccess?.(paymentIntent);
            break;
            
          case 'processing':
            // Payment is being processed
            setErrorMessage('Payment is being processed. Please wait...');
            break;
            
          case 'requires_action':
            // 3D Secure or other authentication required
            // Stripe.js handles this automatically
            setErrorMessage('Additional authentication required...');
            break;
            
          case 'requires_payment_method':
            // Payment failed, need new payment method
            setErrorMessage('Payment failed. Please try a different card.');
            onError?.('Payment requires a different payment method');
            break;
            
          default:
            setErrorMessage(`Unexpected status: ${paymentIntent.status}`);
        }
      }
    } catch (error) {
      // Handle network or other errors
      console.error('Error:', error);
      const message = error instanceof Error ? error.message : 'An error occurred';
      setErrorMessage(message);
      onError?.(message);
    } finally {
      setIsProcessing(false);
    }
  };

  // ==========================================================================
  // UTILITY FUNCTIONS
  // ==========================================================================
  
  // Format amount for display
  const formatAmount = (amount: number, currency: string): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amount / 100);
  };

  // Get card brand icon
  const getCardBrandIcon = (brand: string | null): string => {
    const icons: Record<string, string> = {
      visa: '💳 Visa',
      mastercard: '💳 Mastercard',
      amex: '💳 Amex',
      discover: '💳 Discover',
      diners: '💳 Diners',
      jcb: '💳 JCB',
      unionpay: '💳 UnionPay',
    };
    return icons[brand || ''] || '💳';
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================
  
  return (
    <form onSubmit={handleSubmit} className="checkout-form">
      {/* ================================================================== */}
      {/* AMOUNT DISPLAY */}
      {/* ================================================================== */}
      <div className="amount-section">
        <span className="amount-label">Total Amount</span>
        <span className="amount-value">{formatAmount(amount, currency)}</span>
      </div>

      {/* ================================================================== */}
      {/* CARD INPUT SECTION */}
      {/* ================================================================== */}
      <div className="card-section">
        <label htmlFor="card-element" className="card-label">
          Card Details
          {cardBrand && (
            <span className="card-brand">{getCardBrandIcon(cardBrand)}</span>
          )}
        </label>
        
        <div className="card-element-wrapper">
          <CardElement
            id="card-element"
            options={CARD_ELEMENT_OPTIONS}
            onChange={handleCardChange}
          />
        </div>
        
        <p className="card-hint">
          Enter your card number, expiration date, and CVC
        </p>
      </div>

      {/* ================================================================== */}
      {/* ERROR MESSAGE */}
      {/* ================================================================== */}
      {errorMessage && (
        <div className="error-message" role="alert">
          <span className="error-icon">⚠️</span>
          <span className="error-text">{errorMessage}</span>
        </div>
      )}

      {/* ================================================================== */}
      {/* SUBMIT BUTTON */}
      {/* ================================================================== */}
      <button
        type="submit"
        disabled={!stripe || isProcessing || !isCardComplete}
        className={`submit-button ${isProcessing ? 'processing' : ''}`}
      >
        {isProcessing ? (
          <>
            <span className="spinner" aria-hidden="true"></span>
            <span>Processing...</span>
          </>
        ) : (
          <>
            <span className="lock-icon">🔒</span>
            <span>Pay {formatAmount(amount, currency)}</span>
          </>
        )}
      </button>

      {/* ================================================================== */}
      {/* SECURITY NOTICE */}
      {/* ================================================================== */}
      <div className="security-notice">
        <span className="security-icon">🔐</span>
        <span className="security-text">
          Your payment is secured with 256-bit SSL encryption
        </span>
      </div>

      {/* ================================================================== */}
      {/* TEST MODE NOTICE */}
      {/* ================================================================== */}
      {import.meta.env.DEV && (
        <div className="test-mode-notice">
          <strong>🧪 Test Mode</strong>
          <p>Use card: 4242 4242 4242 4242</p>
          <p>Any future expiry, any 3-digit CVC</p>
        </div>
      )}
    </form>
  );
};

export default CheckoutForm;

// =============================================================================
// CSS STYLES (Add to your stylesheet)
// =============================================================================
/*
.checkout-form {
  max-width: 400px;
  margin: 0 auto;
  padding: 24px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.1);
}

.amount-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
  margin-bottom: 24px;
}

.amount-label {
  font-size: 14px;
  color: #666;
}

.amount-value {
  font-size: 24px;
  font-weight: 700;
  color: #333;
}

.card-section {
  margin-bottom: 24px;
}

.card-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 8px;
}

.card-element-wrapper {
  padding: 12px 16px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background: #fff;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.card-element-wrapper:focus-within {
  border-color: #0066cc;
  box-shadow: 0 0 0 3px rgba(0, 102, 204, 0.1);
}

.card-hint {
  font-size: 12px;
  color: #888;
  margin-top: 8px;
}

.error-message {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: #fff5f5;
  border: 1px solid #ffcdd2;
  border-radius: 8px;
  margin-bottom: 16px;
  color: #c62828;
}

.submit-button {
  width: 100%;
  padding: 16px 24px;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #0066cc, #0052a3);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.submit-button:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 102, 204, 0.4);
}

.submit-button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.submit-button.processing {
  background: #666;
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.security-notice {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 16px;
  font-size: 12px;
  color: #666;
}

.test-mode-notice {
  margin-top: 16px;
  padding: 12px;
  background: #fff3e0;
  border: 1px solid #ffe0b2;
  border-radius: 8px;
  font-size: 12px;
  text-align: center;
}

.test-mode-notice p {
  margin: 4px 0 0 0;
  color: #666;
}
*/
