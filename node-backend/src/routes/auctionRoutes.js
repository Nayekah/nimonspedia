const express = require('express');
const router = express.Router();
const AuctionController = require('../controllers/AuctionController');

// Routing REST API untuk Auction
// Base path: /api/node/auctions

// GET /api/node/auctions/active - Ambil daftar auction yang sedang aktif
router.get('/active', AuctionController.getActiveAuctions);

// GET /api/node/auctions/:id - Ambil detail auction berdasarkan ID
router.get('/:id', AuctionController.getAuctionDetail);

// GET /api/node/auctions/:id/bids - Ambil riwayat penawaran (bid) dengan pagination
router.get('/:id/bids', AuctionController.getAuctionBids);

// POST /api/node/auctions/:id/stop - Menghentikan auction secara manual (hanya seller)
router.post('/:id/stop', AuctionController.stopAuction);

module.exports = router;
