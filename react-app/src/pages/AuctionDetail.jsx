import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import '../styles/AuctionDetail.css';

const AuctionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [auction, setAuction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState('');
  const [bidHistory, setBidHistory] = useState([]);
  const [socket, setSocket] = useState(null);
  const [timeLeft, setTimeLeft] = useState('');

  // WebSocket connection
  useEffect(() => {
    const newSocket = io(import.meta.env.VITE_WS_URL || 'http://localhost:3001');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('WebSocket connected');
      newSocket.emit('join-auction', { auctionId: id });
    });

    newSocket.on('new-bid', (data) => {
      if (data.auctionId === id) {
        setAuction(prev => ({
          ...prev,
          currentBid: data.amount,
          bidderCount: data.bidderCount
        }));
        setBidHistory(prev => [data, ...prev]);
      }
    });

    newSocket.on('auction-ended', (data) => {
      if (data.auctionId === id) {
        setAuction(prev => ({ ...prev, status: 'ended' }));
      }
    });

    return () => {
      newSocket.emit('leave-auction', { auctionId: id });
      newSocket.disconnect();
    };
  }, [id]);

  useEffect(() => {
    const fetchAuction = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api/auctions/${id}`,
          { credentials: 'include' }
        );
        
        if (!response.ok) throw new Error('Failed to fetch auction');
        
        const data = await response.json();
        setAuction(data.auction);
        setBidHistory(data.bidHistory || []);
      } catch (error) {
        console.error('Error fetching auction:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAuction();
  }, [id]);

  useEffect(() => {
    if (!auction || auction.status !== 'active') return;

    const timer = setInterval(() => {
      const now = new Date();
      const end = new Date(auction.endTime);
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft('Berakhir');
        clearInterval(timer);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff / 1000 / 60) % 60);
      const seconds = Math.floor((diff / 1000) % 60);

      setTimeLeft(`${hours}j ${minutes}m ${seconds}d`);
    }, 1000);

    return () => clearInterval(timer);
  }, [auction]);

  const handlePlaceBid = async () => {
    if (!bidAmount || isNaN(bidAmount)) return;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auctions/${id}/bid`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: parseFloat(bidAmount) })
        }
      );

      if (!response.ok) throw new Error('Failed to place bid');

      setBidAmount('');
    } catch (error) {
      console.error('Error placing bid:', error);
      alert(error.message);
    }
  };

  if (loading) {
    return <div className="auction-detail-loading">Loading...</div>;
  }

  if (!auction) {
    return <div className="auction-detail-error">Auction not found</div>;
  }

  const formatPrice = (price) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(price);
  };

  return (
    <div className="auction-detail-page">
      <div className="container">
        <button className="back-btn" onClick={() => navigate('/auctions')}>
          ← Kembali ke Daftar Lelang
        </button>

        <div className="auction-detail-content">
          <div className="auction-image-section">
            <img src={auction.productImage || '/placeholder.jpg'} alt={auction.productName} />
          </div>

          <div className="auction-info-section">
            <h1>{auction.productName}</h1>
            <div className="store-info">Toko: {auction.storeName}</div>

            {auction.status === 'active' && (
              <div className="countdown-section">
                <div className="countdown-label">Waktu Tersisa</div>
                <div className="countdown-value">{timeLeft}</div>
              </div>
            )}

            <div className="current-bid-section">
              <div className="bid-label">Bid Saat Ini</div>
              <div className="bid-value">{formatPrice(auction.currentBid || auction.startingPrice)}</div>
              <div className="bidder-count">{auction.bidderCount || 0} bidder</div>
            </div>

            {auction.status === 'active' && (
              <div className="place-bid-section">
                <input
                  type="number"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  placeholder="Masukkan jumlah bid"
                  min={auction.currentBid ? auction.currentBid + 1000 : auction.startingPrice}
                />
                <button className="btn-primary" onClick={handlePlaceBid}>
                  Place Bid
                </button>
              </div>
            )}

            <div className="product-description">
              <h3>Deskripsi Produk</h3>
              <p>{auction.description}</p>
            </div>
          </div>
        </div>

        <div className="bid-history-section">
          <h2>Riwayat Bid</h2>
          <div className="bid-history-list">
            {bidHistory.length === 0 ? (
              <div className="no-bids">Belum ada bid</div>
            ) : (
              bidHistory.map((bid, index) => (
                <div key={index} className="bid-item">
                  <div className="bid-user">{bid.username}</div>
                  <div className="bid-amount">{formatPrice(bid.amount)}</div>
                  <div className="bid-time">{new Date(bid.timestamp).toLocaleString('id-ID')}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuctionDetail;
