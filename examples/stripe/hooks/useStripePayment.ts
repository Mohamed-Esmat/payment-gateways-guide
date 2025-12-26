// =============================================================================
// CUSTOM HOOK: useStripePayment
// =============================================================================
// A reusable hook that encapsulates all Stripe payment logic
// This hook handles:
// - Creating payment intents
// - Processing payments
// - Handling errors
// - Managing loading states
// =============================================================================

import { useState, useCallback } from 'react';
import { useStripe, useElements } from '@stripe/react-stripe-js';
import type {
  PaymentIntent,
} from '@stripe/stripe-js';

// =============================================================================
// TYPES
// =============================================================================

export interface PaymentResult {
  success: boolean;
  paymentIntent?: PaymentIntent;
  error?: string;
}

export interface PaymentIntentResponse {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
  currency: string;
}

export interface UseStripePaymentOptions {
  /**
   * Base URL for your backend API
   * @default '/api'
   */
  apiUrl?: string;
  
  /**
   * Callback when payment succeeds
   */
  onSuccess?: (paymentIntent: PaymentIntent) => void;
  
  /**
   * Callback when payment fails
   */
  onError?: (error: string) => void;
  
  /**
   * Whether to redirect after payment
   * @default false
   */
  shouldRedirect?: boolean;
  
  /**
   * Return URL for redirect-based payment methods
   */
  returnUrl?: string;
}

export interface UseStripePaymentReturn {
  /**
   * Whether a payment is being processed
   */
  isProcessing: boolean;
  
  /**
   * Whether a payment intent is being created
   */
  isCreatingIntent: boolean;
  
  /**
   * Current error message
   */
  error: string | null;
  
  /**
   * Last successful payment intent
   */
  paymentIntent: PaymentIntent | null;
  
  /**
   * Create a new payment intent
   */
  createPaymentIntent: (params: CreatePaymentIntentParams) => Promise<PaymentIntentResponse | null>;
  
  /**
   * Process payment with Card Element
   */
  processCardPayment: (clientSecret: string, billingDetails?: BillingDetails) => Promise<PaymentResult>;
  
  /**
   * Process payment with Payment Element
   */
  processPaymentElement: (clientSecret: string) => Promise<PaymentResult>;
  
  /**
   * Clear current error
   */
  clearError: () => void;
  
  /**
   * Reset all state
   */
  reset: () => void;
}

export interface CreatePaymentIntentParams {
  amount: number;
  currency?: string;
  description?: string;
  receiptEmail?: string;
  metadata?: Record<string, string>;
}

export interface BillingDetails {
  name?: string;
  email?: string;
  phone?: string;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
  };
}

// =============================================================================
// HOOK IMPLEMENTATION
// =============================================================================

export function useStripePayment(options: UseStripePaymentOptions = {}): UseStripePaymentReturn {
  const {
    apiUrl = '/api',
    onSuccess,
    onError,
    // Note: shouldRedirect option is available for future implementation
    // shouldRedirect = false,
    returnUrl = typeof window !== 'undefined' ? `${window.location.origin}/payment/complete` : '',
  } = options;
  
  // Get Stripe instances from context
  const stripe = useStripe();
  const elements = useElements();
  
  // State
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCreatingIntent, setIsCreatingIntent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentIntent, setPaymentIntent] = useState<PaymentIntent | null>(null);
  
  // ==========================================================================
  // ERROR HANDLING
  // ==========================================================================
  
  const handleError = useCallback((errorMessage: string) => {
    setError(errorMessage);
    onError?.(errorMessage);
  }, [onError]);
  
  const clearError = useCallback(() => {
    setError(null);
  }, []);
  
  const reset = useCallback(() => {
    setIsProcessing(false);
    setIsCreatingIntent(false);
    setError(null);
    setPaymentIntent(null);
  }, []);
  
  // ==========================================================================
  // CREATE PAYMENT INTENT
  // ==========================================================================
  
  const createPaymentIntent = useCallback(async (
    params: CreatePaymentIntentParams
  ): Promise<PaymentIntentResponse | null> => {
    setIsCreatingIntent(true);
    clearError();
    
    try {
      const response = await fetch(`${apiUrl}/create-payment-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: params.amount,
          currency: params.currency || 'usd',
          description: params.description,
          receipt_email: params.receiptEmail,
          metadata: params.metadata,
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create payment intent');
      }
      
      const data: PaymentIntentResponse = await response.json();
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create payment intent';
      handleError(message);
      return null;
    } finally {
      setIsCreatingIntent(false);
    }
  }, [apiUrl, clearError, handleError]);
  
  // ==========================================================================
  // PROCESS PAYMENT WITH CARD ELEMENT
  // ==========================================================================
  
  const processCardPayment = useCallback(async (
    clientSecret: string,
    billingDetails?: BillingDetails
  ): Promise<PaymentResult> => {
    // Validate prerequisites
    if (!stripe) {
      const errorMsg = 'Stripe has not loaded yet';
      handleError(errorMsg);
      return { success: false, error: errorMsg };
    }
    
    if (!elements) {
      const errorMsg = 'Elements has not loaded yet';
      handleError(errorMsg);
      return { success: false, error: errorMsg };
    }
    
    setIsProcessing(true);
    clearError();
    
    try {
      // Get the card element
      const cardElement = elements.getElement('card');
      
      if (!cardElement) {
        throw new Error('Card element not found');
      }
      
      // Confirm the payment
      const { error: stripeError, paymentIntent: result } = await stripe.confirmCardPayment(
        clientSecret,
        {
          payment_method: {
            card: cardElement,
            billing_details: billingDetails,
          },
        }
      );
      
      if (stripeError) {
        throw new Error(stripeError.message || 'Payment failed');
      }
      
      if (!result) {
        throw new Error('No payment intent returned');
      }
      
      // Handle different payment states
      switch (result.status) {
        case 'succeeded':
          setPaymentIntent(result);
          onSuccess?.(result);
          return { success: true, paymentIntent: result };
          
        case 'processing':
          return { success: true, paymentIntent: result };
          
        case 'requires_action':
          // 3D Secure authentication is handled automatically
          return { success: true, paymentIntent: result };
          
        case 'requires_payment_method':
          throw new Error('Payment failed. Please try another payment method.');
          
        default:
          throw new Error(`Unexpected payment status: ${result.status}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment failed';
      handleError(message);
      return { success: false, error: message };
    } finally {
      setIsProcessing(false);
    }
  }, [stripe, elements, clearError, handleError, onSuccess]);
  
  // ==========================================================================
  // PROCESS PAYMENT WITH PAYMENT ELEMENT
  // ==========================================================================
  
  const processPaymentElement = useCallback(async (
    clientSecret: string
  ): Promise<PaymentResult> => {
    // Validate prerequisites
    if (!stripe) {
      const errorMsg = 'Stripe has not loaded yet';
      handleError(errorMsg);
      return { success: false, error: errorMsg };
    }
    
    if (!elements) {
      const errorMsg = 'Elements has not loaded yet';
      handleError(errorMsg);
      return { success: false, error: errorMsg };
    }
    
    setIsProcessing(true);
    clearError();
    
    try {
      // Submit the elements first
      const { error: submitError } = await elements.submit();
      
      if (submitError) {
        throw new Error(submitError.message || 'Form validation failed');
      }
      
      // Confirm the payment - using the simpler overload
      const paymentResult = await stripe.confirmPayment({
        elements,
        clientSecret,
        confirmParams: {
          return_url: returnUrl,
        },
        redirect: 'if_required',
      });
      
      if (paymentResult.error) {
        throw new Error(paymentResult.error.message || 'Payment confirmation failed');
      }
      
      const result = paymentResult.paymentIntent;
      
      if (!result) {
        // This happens when redirect is required
        return { success: true };
      }
      
      // Handle success
      setPaymentIntent(result);
      onSuccess?.(result);
      return { success: true, paymentIntent: result };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment failed';
      handleError(message);
      return { success: false, error: message };
    } finally {
      setIsProcessing(false);
    }
  }, [stripe, elements, returnUrl, clearError, handleError, onSuccess]);
  
  // ==========================================================================
  // RETURN
  // ==========================================================================
  
  return {
    isProcessing,
    isCreatingIntent,
    error,
    paymentIntent,
    createPaymentIntent,
    processCardPayment,
    processPaymentElement,
    clearError,
    reset,
  };
}

// =============================================================================
// USAGE EXAMPLE
// =============================================================================
/*
import { useStripePayment } from './useStripePayment';

function CheckoutComponent() {
  const {
    isProcessing,
    isCreatingIntent,
    error,
    createPaymentIntent,
    processCardPayment,
    clearError,
  } = useStripePayment({
    apiUrl: '/api',
    onSuccess: (paymentIntent) => {
      console.log('Payment succeeded!', paymentIntent);
      // Navigate to success page
    },
    onError: (error) => {
      console.error('Payment failed:', error);
    },
  });
  
  const handlePayment = async () => {
    // 1. Create payment intent
    const intent = await createPaymentIntent({
      amount: 2999, // $29.99
      description: 'Product purchase',
    });
    
    if (!intent) return;
    
    // 2. Process the payment
    const result = await processCardPayment(intent.clientSecret, {
      name: 'John Doe',
      email: 'john@example.com',
    });
    
    if (result.success) {
      // Handle success
    }
  };
  
  return (
    <div>
      {error && <div className="error">{error}</div>}
      <CardElement />
      <button 
        onClick={handlePayment}
        disabled={isProcessing || isCreatingIntent}
      >
        {isProcessing ? 'Processing...' : 'Pay $29.99'}
      </button>
    </div>
  );
}
*/

export default useStripePayment;
