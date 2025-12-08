const auctionService = require('./auctionService');
const pushService = require('./pushService');

class AuctionScheduler {
  constructor(io) {
    this.io = io;
    this.auctionTimers = new Map(); // Map<auctionId, { timer, endTime }>
    this.schedulerInterval = null;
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

    // Initial check
    this.checkScheduledAuctions();
  }

  /**
   * Stop the scheduler
   */
  stop() {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }

    // Clear all auction timers
    for (const [auctionId, data] of this.auctionTimers.entries()) {
      if (data.timer) {
        clearTimeout(data.timer);
      }
    }
    this.auctionTimers.clear();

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
          // Broadcast auction started event
          this.io.emit('auction-started', {
            auctionId: auction.auction_id,
            productId: auction.product_id,
            productName: auction.product_name,
            storeName: auction.store_name,
            startingPrice: auction.starting_price,
            currentPrice: auction.current_price,
            minIncrement: auction.min_increment,
            quantity: auction.quantity,
            startTime: auction.start_time,
          });

          // Schedule initial auto-end (15 seconds from activation)
          this.scheduleAutoEnd(auctionId, 15);
        }
      }
    } catch (error) {
      console.error('[AuctionScheduler] Error checking scheduled auctions:', error);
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

      // End auction and get result
      const result = await auctionService.endAuction(auctionId);

      // Get auction details
      const auction = await auctionService.getAuctionById(auctionId);

      if (!auction) {
        console.error(`[AuctionScheduler] Auction ${auctionId} not found after ending`);
        return;
      }

      // Broadcast auction ended event
      const endedData = {
        auctionId: auction.auction_id,
        productId: auction.product_id,
        productName: auction.product_name,
        storeName: auction.store_name,
        hasWinner: result.hasWinner,
        winnerId: result.winnerId || null,
        winningBid: result.winningBid || null,
        orderId: result.orderId || null,
        endTime: auction.end_time,
      };

      this.io.emit('auction-ended', endedData);

      // Send push notification to winner
      if (result.hasWinner && result.winnerId) {
        pushService.sendAuctionNotification(
          result.winnerId,
          'won',
          {
            auctionId: auction.auction_id,
            productName: auction.product_name,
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
