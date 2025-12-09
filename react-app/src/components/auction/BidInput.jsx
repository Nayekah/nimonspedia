import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import '../../styles/BidInput.css';

/**
 * BidInput Component
 * Form input untuk place bid dengan validasi dan optimistic UI
 * 
 * Props:
 * - currentPrice: Number harga saat ini
 * - minIncrement: Number minimal increment
 * - userBalance: Number saldo user
 * - onPlaceBid: Function(amount) => Promise
 * - disabled: Boolean (contoh: auction sudah berakhir)
 */
const BidInput = ({ 
  currentPrice, 
  minIncrement, 
  userBalance,
  onPlaceBid,
  disabled = false 
}) => {
  const [bidAmount, setBidAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Suggested bid amount
  const suggestedBid = currentPrice + minIncrement;

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const parseCurrency = (str) => {
    return parseInt(str.replace(/[^0-9]/g, '')) || 0;
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    const numValue = parseCurrency(value);
    
    if (numValue >= 0) {
      setBidAmount(formatCurrency(numValue));
      setError(null);
    }
  };

  const handleUseSuggested = () => {
    setBidAmount(formatCurrency(suggestedBid));
    setError(null);
  };

  const validateBid = (amount) => {
    if (amount <= currentPrice) {
      return `Bid harus lebih tinggi dari harga saat ini (${formatCurrency(currentPrice)})`;
    }
    if (amount < currentPrice + minIncrement) {
      return `Bid minimal ${formatCurrency(currentPrice + minIncrement)}`;
    }
    if (amount > userBalance) {
      return `Saldo tidak mencukupi (${formatCurrency(userBalance)})`;
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const amount = parseCurrency(bidAmount);
    if (!amount) {
      setError('Masukkan jumlah bid');
      return;
    }

    const validationError = validateBid(amount);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onPlaceBid(amount);
      
      // Success state
      setSuccess(true);
      setBidAmount('');
    } catch (err) {
      setError(err.message || 'Gagal menempatkan bid');
      console.error('Place bid error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid = () => {
    const amount = parseCurrency(bidAmount);
    return amount > 0 && !validateBid(amount);
  };

  return (
    <div className="bid-input-container">
      <div className="bid-info">
        <div className="info-item">
          <span className="info-label">Harga Saat Ini:</span>
          <span className="info-value current-price">{formatCurrency(currentPrice)}</span>
        </div>
        <div className="info-item">
          <span className="info-label">Minimal Increment:</span>
          <span className="info-value">{formatCurrency(minIncrement)}</span>
        </div>
        <div className="info-item">
          <span className="info-label">Saldo Anda:</span>
          <span className="info-value balance">{formatCurrency(userBalance)}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bid-form">
        <div className="form-group">
          <label htmlFor="bid-amount">Jumlah Bid</label>
          <div className="input-wrapper">
            <input
              type="text"
              id="bid-amount"
              value={bidAmount}
              onChange={handleInputChange}
              placeholder={formatCurrency(suggestedBid)}
              disabled={disabled || isSubmitting}
              className={error ? 'error' : success ? 'success' : ''}
            />
            <button
              type="button"
              className="btn-suggested"
              onClick={handleUseSuggested}
              disabled={disabled || isSubmitting}
            >
              +{formatCurrency(minIncrement)}
            </button>
          </div>
          {error && <span className="error-message">{error}</span>}
          {success && <span className="success-message">✓ Bid berhasil ditempatkan!</span>}
        </div>

        <button
          type="submit"
          className="btn-submit"
          disabled={disabled || isSubmitting || !isFormValid()}
        >
          {isSubmitting ? (
            <>
              <span className="spinner-small"></span>
              Memproses...
            </>
          ) : (
            'Tempatkan Bid'
          )}
        </button>
      </form>

      {disabled && (
        <div className="bid-disabled-notice">
          Auction sudah berakhir atau belum dimulai
        </div>
      )}
    </div>
  );
};

BidInput.propTypes = {
  currentPrice: PropTypes.number.isRequired,
  minIncrement: PropTypes.number.isRequired,
  userBalance: PropTypes.number.isRequired,
  onPlaceBid: PropTypes.func.isRequired,
  disabled: PropTypes.bool
};

export default BidInput;
