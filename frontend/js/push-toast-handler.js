
const PushToastHandler = {
  
  init() {
    if (!('serviceWorker' in navigator)) {
      console.log('[Push Toast] Service workers not supported');
      return;
    }

    // Listen for messages from service worker
    navigator.serviceWorker.addEventListener('message', (event) => {
      console.log('[Push Toast] Message from service worker:', event.data);
      
      if (event.data && event.data.type === 'PUSH_RECEIVED') {
        this.showToast(event.data.notification);
      }
    });

    console.log('[Push Toast] Handler initialized');
  },

  /**
   * Show a toast notification on the page
   */
  showToast(notification) {
    const toast = document.createElement('div');
    toast.className = 'push-toast-notification show';
    
    toast.innerHTML = `
      <div class="push-toast-content">
        <div class="push-toast-title">${this.escapeHtml(notification.title)}</div>
        <div class="push-toast-body">${this.escapeHtml(notification.body)}</div>
      </div>
      <button class="push-toast-close" aria-label="Close">&times;</button>
    `;
    
    document.body.appendChild(toast);

    const closeBtn = toast.querySelector('.push-toast-close');
    closeBtn.addEventListener('click', () => {
      this.hideToast(toast);
    });

    // Handle click on toast (navigate to URL if provided)
    toast.addEventListener('click', (e) => {
      if (!e.target.classList.contains('push-toast-close')) {
        if (notification.url) {
          window.location.href = notification.url;
        }
        this.hideToast(toast);
      }
    });

    // Auto-hide after 5 seconds
    setTimeout(() => {
      this.hideToast(toast);
    }, 5000);
  },


  hideToast(toast) {
    toast.classList.remove('show');
    toast.classList.add('hide');
    
    setTimeout(() => {
      if (document.body.contains(toast)) {
        document.body.removeChild(toast);
      }
    }, 300);
  },

  
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    PushToastHandler.init();
  });
} else {
  PushToastHandler.init();
}
