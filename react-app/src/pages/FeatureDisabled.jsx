import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

function FeatureDisabled() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [featureInfo, setFeatureInfo] = useState({
    feature: '',
    reason: 'This feature is currently disabled',
    displayName: 'Feature'
  });
  const [userRole, setUserRole] = useState(null);

  const featureDisplayNames = {
    'checkout_enabled': 'Checkout',
    'chat_enabled': 'Chat',
    'auction_enabled': 'Auction'
  };

  useEffect(() => {
    const feature = searchParams.get('feature');
    
    if (!feature) {
      navigate('/admin/login');
      return;
    }

    const displayName = featureDisplayNames[feature] || feature.replace(/_/g, ' ');
    
    const fetchUserInfo = async () => {
      try {
        const response = await fetch('/api/user/me', {
          credentials: 'include'
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.data && data.data.user) {
            setUserRole(data.data.user.role);
          } else {
            // Not logged in, redirect to login
            window.location.href = '/login';
            return;
          }
        } else {
          // Not logged in, redirect to login
          window.location.href = '/login';
          return;
        }
      } catch (error) {
        console.error('Error fetching user info:', error);
        window.location.href = '/login';
        return;
      }
    };

    const fetchFeatureInfo = async () => {
      try {
        const response = await fetch('/api/user/feature-flags', {
          credentials: 'include' 
        });
        
        if (response.ok) {
          const data = await response.json();
          
          if (data.success && data.data && data.data.flags) {
            const flags = data.data.flags;
            const flagData = flags[feature];
            
            // Check if feature disabled
            if (flagData && typeof flagData === 'object') {
              if (flagData.enabled === false) {
                setFeatureInfo({
                  feature: feature,
                  displayName: displayName,
                  reason: flagData.reason || 'This feature is currently disabled for your account'
                });
              } else {
                setFeatureInfo({
                  feature: feature,
                  displayName: displayName,
                  reason: 'This feature is currently unavailable'
                });
              }
            } else {
              setFeatureInfo({
                feature: feature,
                displayName: displayName,
                reason: 'This feature is currently disabled'
              });
            }
          } else {
            setFeatureInfo({
              feature: feature,
              displayName: displayName,
              reason: 'This feature is currently disabled'
            });
          }
        } else {
          setFeatureInfo({
            feature: feature,
            displayName: displayName,
            reason: 'This feature is currently disabled'
          });
        }
      } catch (error) {
        console.error('Error fetching feature info:', error);
        setFeatureInfo({
          feature: feature,
          displayName: displayName,
          reason: 'This feature is temporarily unavailable'
        });
      }
    };

    fetchUserInfo();
    fetchFeatureInfo();
  }, [searchParams, navigate]);

  return (
    <div style={{
      fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      backgroundColor: '#ffffff',
      color: '#000000',
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      margin: 0,
      padding: 0
    }}>
      <div style={{
        fontSize: '120px',
        fontWeight: '300',
        letterSpacing: '-2px',
        marginBottom: '20px'
      }}>
        403
      </div>
      
      <div style={{
        fontSize: '24px',
        fontWeight: '400',
        marginBottom: '10px'
      }}>
        {featureInfo.displayName} Disabled
      </div>
      
      <div style={{
        fontSize: '16px',
        fontWeight: '400',
        marginBottom: '40px',
        color: '#666666'
      }}>
        {featureInfo.reason}
      </div>
      
      <button
        onClick={() => {
          if (userRole === 'SELLER') {
            window.location.href = '/seller-dashboard';
          } else {
            // For buyers and any other role, go to products page (landing page)
            window.location.href = '/products';
          }
        }}
        style={{
          color: '#000000',
          textDecoration: 'none',
          fontSize: '16px',
          borderBottom: '1px solid #000000',
          paddingBottom: '2px',
          background: 'none',
          border: 'none',
          borderBottom: '1px solid #000000',
          cursor: 'pointer',
          transition: 'opacity 0.2s'
        }}
        onMouseEnter={(e) => e.target.style.opacity = '0.6'}
        onMouseLeave={(e) => e.target.style.opacity = '1'}
      >
        Return to home
      </button>
    </div>
  );
}

export default FeatureDisabled;