import { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import '../../styles/BidHistory.css';

/**
 * BidHistory Component
 * Display daftar bid dengan real-time updates + infinite scroll
 * 
 * Props:
 * - auctionId: ID auction
 * - onFetchBids: Function(page) => Promise<{bids, hasMore}>
 * - newBid: Object bid baru dari WebSocket untuk prepend
 */
const BidHistory = ({ auctionId, onFetchBids, newBid = null }) => {
  const [bids, setBids] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const observerTarget = useRef(null);
  const newBidRef = useRef(newBid);

  // Load initial bids
  useEffect(() => {
    loadBids(1, true);
  }, [auctionId]);

  // Prepend new bid dari WebSocket
  useEffect(() => {
    if (newBid && newBid !== newBidRef.current) {
      newBidRef.current = newBid;
      setBids(prev => {
        // Check duplikat by bid_id
        if (prev.some(b => b.bid_id === newBid.bid_id)) {
          return prev;
        }
        return [newBid, ...prev];
      });
    }
  }, [newBid]);

  // Infinite scroll observer
  useEffect(() => {
    const target = observerTarget.current;
    if (!target || !hasMore || loading) return;

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) {
          loadBids(page + 1, false);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [page, hasMore, loading]);

  const loadBids = useCallback(async (pageNum, reset) => {
    if (loading) return;
    
    setLoading(true);
    setError(null);

    try {
      const { bids: newBids, hasMore: more } = await onFetchBids(pageNum);
      
      setBids(prev => reset ? newBids : [...prev, ...newBids]);
      setPage(pageNum);
      setHasMore(more);
    } catch (err) {
      setError(err.message || 'Gagal memuat riwayat bid');
      console.error('Load bids error:', err);
    } finally {
      setLoading(false);
    }
  }, [onFetchBids, loading]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const formatTime = (bidTime) => {
    const date = new Date(bidTime);
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);

    if (diffSec < 60) return 'Baru saja';
    if (diffMin < 60) return `${diffMin} menit lalu`;
    if (diffHour < 24) return `${diffHour} jam lalu`;
    
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (error && bids.length === 0) {
    return (
      <div className="bid-history-error">
        <p>{error}</p>
        <button onClick={() => loadBids(1, true)}>Coba Lagi</button>
      </div>
    );
  }

  return (
    <div className="bid-history">
      <div className="bid-history-header">
        <h3>Riwayat Bid</h3>
        <span className="bid-count">{bids.length} bid</span>
      </div>

      {bids.length === 0 && !loading ? (
        <div className="bid-history-empty">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            <line x1="9" y1="10" x2="15" y2="10"/>
            <line x1="12" y1="7" x2="12" y2="13"/>
          </svg>
          <p>Belum ada bid</p>
          <span>Jadilah yang pertama memberi bid!</span>
        </div>
      ) : (
        <div className="bid-list">
          {bids.map((bid, index) => (
            <div 
              key={bid.bid_id || `bid-${index}`} 
              className={`bid-item ${index === 0 ? 'highest-bid' : ''}`}
            >
              <div className="bid-avatar">
                {bid.bidder_username?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="bid-content">
                <div className="bid-top">
                  <span className="bid-username">
                    {bid.bidder_username || 'Anonymous'}
                    {index === 0 && <span className="badge-highest">Tertinggi</span>}
                  </span>
                  <span className="bid-time">{formatTime(bid.bid_time)}</span>
                </div>
                <div className="bid-amount">{formatCurrency(bid.bid_amount)}</div>
              </div>
            </div>
          ))}

          {/* Infinite scroll trigger */}
          {hasMore && (
            <div ref={observerTarget} className="bid-loader">
              {loading && <div className="spinner"></div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

BidHistory.propTypes = {
  auctionId: PropTypes.number.isRequired,
  onFetchBids: PropTypes.func.isRequired,
  newBid: PropTypes.shape({
    bid_id: PropTypes.number,
    bid_amount: PropTypes.number,
    bidder_username: PropTypes.string,
    bid_time: PropTypes.string
  })
};

export default BidHistory;
