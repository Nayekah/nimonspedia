import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuctionSocket } from '../../hooks/useAuctionSocket';
import { useCountdown } from '../../hooks/useCountdown';
import BidInput from '../../components/auction/BidInput';
import BidHistory from '../../components/auction/BidHistory';
import CountdownTimer from '../../components/auction/CountdownTimer';
import ErrorBoundary from '../../components/common/ErrorBoundary';
import '../../styles/AuctionDetail.css';

const AuctionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const auctionId = parseInt(id);

  const [auction, setAuction] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [latestBid, setLatestBid] = useState(null);
  const [optimisticBid, setOptimisticBid] = useState(null);

  // WebSocket connection
  const { 
    isConnected, 
    placeBid, 
    stopAuction,
    onBidUpdate,
    onAuctionEnded,
    onCountdownUpdate,
    onError: onSocketError 
  } = useAuctionSocket(auctionId);

  // Countdown timer
  const { 
    remainingSeconds, 
    formattedTime, 
    colorScheme, 
    shouldPulse, 
    sync: syncCountdown,
    reset: resetCountdown 
  } = useCountdown(0);

  // Fetch auction detail on mount
  useEffect(() => {
    fetchAuctionDetail();
    fetchCurrentUser();
  }, [auctionId]);

  // Setup WebSocket listeners
  useEffect(() => {
    if (!isConnected) return;

    const cleanups = [];

    // Listen for bid updates
    cleanups.push(onBidUpdate((data) => {
      console.log('Bid update:', data);
      
      setAuction(prev => ({
        ...prev,
        current_price: data.newPrice
      }));
      
      setLatestBid(data);
      
      // Clear optimistic bid if exists
      if (optimisticBid) {
        setOptimisticBid(null);
      }

      // Reset countdown to 15 seconds
      resetCountdown(15);
    }));

    // Listen for auction ended
    cleanups.push(onAuctionEnded((data) => {
      console.log('Auction ended:', data);
      
      setAuction(prev => ({
        ...prev,
        status: 'ended',
        winner_id: data.winner_id,
        winner_username: data.winner_username
      }));
      
      syncCountdown(0);
    }));

    // Listen for countdown updates from server
    cleanups.push(onCountdownUpdate((seconds) => {
      syncCountdown(seconds);
    }));

    // Listen for errors
    cleanups.push(onSocketError((error) => {
      console.error('WebSocket error:', error);
      // Clear optimistic bid on error
      if (optimisticBid) {
        setOptimisticBid(null);
      }
    }));

    return () => {
      cleanups.forEach(cleanup => cleanup());
    };
  }, [isConnected, optimisticBid]);

  // Sync initial countdown when auction data loaded
  useEffect(() => {
    if (auction && auction.remaining_seconds !== undefined) {
      syncCountdown(auction.remaining_seconds);
    }
  }, [auction?.remaining_seconds]);

  const fetchAuctionDetail = async () => {
    try {
      const response = await fetch(`http://localhost:3000/api/node/auctions/${auctionId}`, {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to fetch auction');
      }

      const data = await response.json();
      setAuction(data.auction);
    } catch (err) {
      setError(err.message);
      console.error('Fetch auction error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrentUser = async () => {
    try {
      // Fetch from PHP backend session
      const response = await fetch('http://localhost/api/auth/me', {
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
      }
    } catch (err) {
      console.error('Fetch user error:', err);
    }
  };

  const handlePlaceBid = useCallback(async (amount) => {
    // Optimistic UI update
    const tempBid = {
      bid_id: Date.now(), // Temporary ID
      bid_amount: amount,
      bidder_username: user?.username || 'You',
      bid_time: new Date().toISOString(),
      _optimistic: true
    };
    
    setOptimisticBid(tempBid);
    
    try {
      await placeBid(amount);
      // Success - WebSocket akan kirim update via onBidUpdate
    } catch (error) {
      // Rollback optimistic update
      setOptimisticBid(null);
      throw error; // Re-throw untuk ditangani BidInput
    }
  }, [placeBid, user]);

  const handleStopAuction = async () => {
    if (!confirm('Apakah Anda yakin ingin menghentikan auction ini?')) {
      return;
    }

    try {
      await stopAuction();
      // Success
      setAuction(prev => ({ ...prev, status: 'cancelled' }));
      alert('Auction berhasil dihentikan');
    } catch (error) {
      alert(error.message || 'Gagal menghentikan auction');
    }
  };

  const fetchBids = useCallback(async (page) => {
    try {
      const response = await fetch(
        `http://localhost:3000/api/node/auctions/${auctionId}/bids?page=${page}&limit=20`,
        { credentials: 'include' }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch bids');
      }

      const data = await response.json();
      // Backend returns: { bids, total, totalPages, currentPage }
      return {
        bids: data.bids || [],
        hasMore: data.currentPage < data.totalPages
      };
    } catch (err) {
      console.error('Fetch bids error:', err);
      // Return empty data instead of throwing to prevent UI crash
      return {
        bids: [],
        hasMore: false
      };
    }
  }, [auctionId]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const getStatusBadge = (status) => {
    const badges = {
      scheduled: { text: 'Akan Datang', class: 'status-scheduled' },
      active: { text: 'Berlangsung', class: 'status-active' },
      ended: { text: 'Berakhir', class: 'status-ended' },
      cancelled: { text: 'Dibatalkan', class: 'status-cancelled' }
    };
    
    return badges[status] || { text: status, class: '' };
  };

  if (loading) {
    return (
      <div className="auction-detail-loading">
        <div className="spinner-large"></div>
        <p>Memuat detail auction...</p>
      </div>
    );
  }

  if (error || !auction) {
    return (
      <div className="auction-detail-error">
        <h2>Auction Tidak Ditemukan</h2>
        <p>{error || 'Auction yang Anda cari tidak tersedia'}</p>
        <button onClick={() => navigate('/auctions')}>Kembali ke Daftar Auction</button>
      </div>
    );
  }

  const isSeller = user && auction.seller_username && user.user_id === auction.user_id;
  const canBid = auction.status === 'active' && !isSeller && user;
  const statusBadge = getStatusBadge(auction.status);

  return (
    <div className="auction-detail-page">
      {/* Connection Status Indicator */}
      {!isConnected && auction.status === 'active' && (
        <div className="connection-banner warning">
          ⚠ Koneksi terputus. Mencoba menyambung kembali...
        </div>
      )}

      <div className="auction-detail-container">
        {/* Left Column: Product Info */}
        <div className="auction-left">
          <div className="product-image-container">
            <img 
              src={auction.product_image || '/images/placeholder.png'} 
              alt={auction.product_name}
              className="product-image"
            />
            <div className={`status-badge ${statusBadge.class}`}>
              {statusBadge.text}
            </div>
          </div>

          <div className="product-info">
            <h1>{auction.product_name}</h1>
            <p className="product-description">{auction.product_description}</p>
            
            <div className="seller-info">
              <strong>Seller:</strong>
              <span className="seller-name">{auction.seller_shop_name || auction.seller_username}</span>
            </div>

            <div className="auction-details-grid">
              <div className="detail-item">
                <span className="detail-label">Harga Awal:</span>
                <span className="detail-value">{formatCurrency(auction.starting_price)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Harga Saat Ini:</span>
                <span className="detail-value current-price">{formatCurrency(auction.current_price)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Min. Increment:</span>
                <span className="detail-value">{formatCurrency(auction.min_increment)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Quantity:</span>
                <span className="detail-value">{auction.quantity} unit</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Bidding Interface */}
        <div className="auction-right">
          {/* Countdown Timer */}
          {auction.status === 'active' && (
            <div className="countdown-section">
              <CountdownTimer
                formattedTime={formattedTime}
                remainingSeconds={remainingSeconds}
                shouldPulse={shouldPulse}
                colorScheme={colorScheme}
              />
            </div>
          )}

          {/* Winner Announcement */}
          {auction.status === 'ended' && auction.winner_username && (
            <div className="winner-announcement">
              <h3>🏆 Pemenang Auction</h3>
              <p className="winner-name">{auction.winner_username}</p>
              <p className="winner-price">Harga Akhir: {formatCurrency(auction.current_price)}</p>
            </div>
          )}

          {/* Bid Input (Buyer Only) */}
          {canBid && (
            <BidInput
              currentPrice={auction.current_price}
              minIncrement={auction.min_increment}
              userBalance={user.balance || 0}
              onPlaceBid={handlePlaceBid}
              disabled={auction.status !== 'active'}
            />
          )}

          {/* Seller Actions */}
          {isSeller && auction.status === 'active' && (
            <div className="seller-actions">
              <h3>Aksi Seller</h3>
              <button 
                onClick={handleStopAuction}
                className="btn-stop-auction"
              >
                Hentikan Auction
              </button>
            </div>
          )}

          {/* Login CTA for non-authenticated users */}
          {!user && (
            <div className="login-cta">
              <p>Silakan login untuk mengikuti auction</p>
              <button onClick={() => navigate('/admin/login')}>
                Login
              </button>
            </div>
          )}

          {/* Bid History */}
          <BidHistory
            auctionId={auctionId}
            onFetchBids={fetchBids}
            newBid={optimisticBid || latestBid}
          />
        </div>
      </div>
    </div>
  );
};

// Wrap with ErrorBoundary
const AuctionDetailWithErrorBoundary = () => (
  <ErrorBoundary>
    <AuctionDetail />
  </ErrorBoundary>
);

export default AuctionDetailWithErrorBoundary;
