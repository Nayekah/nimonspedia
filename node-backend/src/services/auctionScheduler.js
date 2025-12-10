const auctionService = require('./auctionService');
const pushService = require('./pushService');

class AuctionScheduler {
  constructor(io) {
    this.io = io;
    this.auctionTimers = new Map(); // Map<auctionId, { timer, endTime }>
    this.schedulerInterval = null;
    this.endingSoonInterval = null;
    this.endingSoonNotified = new Set(); 
  }

  /**
   * Start the scheduler
   */
  start() {
    console.log('[AuctionScheduler] Starting scheduler...');

    // Check for scheduled auctions every 5 seconds
    this.schedulerInterval = setInterval(async () => {
      await this.checkScheduledAuctions();
    }, 5000);

    // Check for ending soon auctions every 2 seconds
    this.endingSoonInterval = setInterval(async () => {
      await this.checkEndingSoonAuctions();
    }, 2000);

    // Initial checks
    this.checkScheduledAuctions();
    this.checkEndingSoonAuctions();
  }

  /**
   * Stop the scheduler
   */
  stop() {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }

    if (this.endingSoonInterval) {
      clearInterval(this.endingSoonInterval);
      this.endingSoonInterval = null;
    }

    // Clear all auction timers
    for (const [auctionId, data] of this.auctionTimers.entries()) {
      if (data.timer) {
        clearTimeout(data.timer);
      }
    }
    this.auctionTimers.clear();

    // Clear ending soon notifications
    this.endingSoonNotified.clear();

    console.log('[AuctionScheduler] Scheduler stopped');
  }

  /**
   * Check and activate scheduled auctions
   */
  async checkScheduledAuctions() {
    try {
      const activatedIds = await auctionService.activateScheduledAuctions();

      for (const auctionId of activatedIds) {
        console.log(`[AuctionScheduler] Activated auction ${auctionId}`);

        // Get auction details
        const auction = await auctionService.getAuctionById(auctionId);

        if (auction) {
          console.log(`[AuctionScheduler] Emitting auction-started for ${auctionId}`);
          // Broadcast auction started event
          this.io.emit('auction-started', {
            auctionId: auction.id,
            startTime: auction.startTime.toISOString(),
            auction: {
              id: auction.id,
              product_id: auction.product_id,
              startingPrice: auction.startingPrice,
              currentPrice: auction.currentPrice,
              minIncrement: auction.minIncrement,
              quantity: auction.quantity,
              startTime: auction.startTime.toISOString(),
              endTime: auction.endTime ? auction.endTime.toISOString() : null,
              status: 'active',
              productName: auction.productName,
              productImage: auction.productImage,
              store_id: auction.store_id,
              storeName: auction.storeName,
              bidderCount: 0, // New active auction has no bids yet
              currentBid: auction.startingPrice
            }
          });

          // Do not schedule auto-end until first bid is placed
        }
      }
    } catch (error) {
      console.error('[AuctionScheduler] Error checking scheduled auctions:', error);
    }
  }

  /**
   * Check for auctions ending soon and send notifications
   */
  async checkEndingSoonAuctions() {
    try {
      // Get all active auctions with timers
      const activeAuctions = [];
      for (const [auctionId, data] of this.auctionTimers.entries()) {
        const remainingSeconds = Math.ceil((data.endTime - Date.now()) / 1000);
        if (remainingSeconds > 0 && remainingSeconds <= 5) {
          activeAuctions.push({ auctionId, remainingSeconds });
        }
      }

      for (const { auctionId, remainingSeconds } of activeAuctions) {
        // Skip if already notified
        if (this.endingSoonNotified.has(auctionId)) {
          continue;
        }

        console.log(`[AuctionScheduler] Auction ${auctionId} ending soon (${remainingSeconds}s remaining)`);

        // Get auction details
        const auction = await auctionService.getAuctionById(auctionId);
        if (!auction) continue;

        // Get unique bidders
        const bidders = await auctionService.getUniqueBidders(auctionId);

        // Send push notifications to all bidders
        for (const bidder of bidders) {
          pushService.sendAuctionNotification(
            bidder.bidder_id,
            'ending_soon',
            {
              auctionId: auction.id,
              productName: auction.productName,
            }
          ).catch(err => console.error(`[AuctionScheduler] Error sending ending soon notification to ${bidder.bidder_id}:`, err));
        }

        // Mark as notified
        this.endingSoonNotified.add(auctionId);
      }
    } catch (error) {
      console.error('[AuctionScheduler] Error checking ending soon auctions:', error);
    }
  }

  /**
   * Schedule auto-end for auction
   * @param {number} auctionId
   * @param {number} seconds - Seconds until auction ends
   */
  scheduleAutoEnd(auctionId, seconds) {
    // Clear existing timer if any
    this.clearAuctionTimer(auctionId);

    const endTime = Date.now() + seconds * 1000;

    const timer = setTimeout(async () => {
      await this.endAuction(auctionId);
    }, seconds * 1000);

    this.auctionTimers.set(auctionId, { timer, endTime });

    console.log(`[AuctionScheduler] Scheduled auto-end for auction ${auctionId} in ${seconds} seconds`);
  }

  /**
   * Reset auction timer (called when new bid is placed)
   * @param {number} auctionId
   */
  resetAuctionTimer(auctionId) {
    // Reset to 15 seconds
    this.scheduleAutoEnd(auctionId, 15);
  }

  /**
   * Clear auction timer
   * @param {number} auctionId
   */
  clearAuctionTimer(auctionId) {
    const data = this.auctionTimers.get(auctionId);
    if (data && data.timer) {
      clearTimeout(data.timer);
      this.auctionTimers.delete(auctionId);
    }
  }

  /**
   * Get remaining time for auction
   * @param {number} auctionId
   * @returns {number} Remaining seconds, or null if no timer
   */
  getRemainingTime(auctionId) {
    const data = this.auctionTimers.get(auctionId);
    if (!data) {
      return null;
    }

    const remaining = Math.max(0, Math.ceil((data.endTime - Date.now()) / 1000));
    return remaining;
  }

  /**
   * End an auction
   * @param {number} auctionId
   */
  async endAuction(auctionId) {
    try {
      console.log(`[AuctionScheduler] Ending auction ${auctionId}`);

      // Clear timer
      this.clearAuctionTimer(auctionId);

      this.endingSoonNotified.delete(auctionId);

      // End auction and get result
      const result = await auctionService.endAuction(auctionId);

      console.log(`[AuctionScheduler] endAuction result for ${auctionId}:`, {
        hasWinner: result.hasWinner,
        winnerId: result.winnerId,
        winningBid: result.winningBid,
        orderId: result.orderId
      });

      console.log(`[AuctionScheduler] endAuction result for ${auctionId}:`, {
        hasWinner: result.hasWinner,
        winnerId: result.winnerId,
        winningBid: result.winningBid,
        orderId: result.orderId
      });

      // Get auction details
      const auction = await auctionService.getAuctionById(auctionId);

      if (!auction) {
        console.error(`[AuctionScheduler] Auction ${auctionId} not found after ending`);
        return;
      }

      // Broadcast auction ended event
      const endedData = {
        auctionId: auction.id,
        productId: auction.product_id,
        productName: auction.productName,
        storeName: auction.storeName,
        hasWinner: result.hasWinner,
        winnerId: result.winnerId || null,
        winningBid: result.winningBid || null,
        orderId: result.orderId || null,
        endTime: auction.endTime,
      };

      console.log(`[AuctionScheduler] Broadcasting auction-ended for ${auctionId}:`, endedData);
      this.io.emit('auction-ended', endedData);

      // Send push notification to winner
      if (result.hasWinner && result.winnerId) {
        pushService.sendAuctionNotification(
          result.winnerId,
          'won',
          {
            auctionId: auction.id,
            productName: auction.productName,
            winningBid: result.winningBid,
          }
        ).catch(err => console.error('[AuctionScheduler] Error sending winner notification:', err));
      }

      console.log(`[AuctionScheduler] Auction ${auctionId} ended. Winner: ${result.hasWinner ? result.winnerId : 'None'}`);
    } catch (error) {
      console.error(`[AuctionScheduler] Error ending auction ${auctionId}:`, error);
    }
  }

  /**
   * Get all active timers (for debugging)
   */
  getActiveTimers() {
    const timers = [];
    for (const [auctionId, data] of this.auctionTimers.entries()) {
      timers.push({
        auctionId,
        remainingSeconds: Math.ceil((data.endTime - Date.now()) / 1000),
      });
    }
    return timers;
  }
}

module.exports = AuctionScheduler;
