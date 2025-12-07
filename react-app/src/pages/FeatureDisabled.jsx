import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

function FeatureDisabled() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [featureInfo, setFeatureInfo] = useState({
    feature: '',
    reason: 'This feature is currently disabled',
    scope: 'global'
  });

  useEffect(() => {
    const feature = searchParams.get('feature');
    
    if (!feature) {
      navigate('/');
      return;
    }

    // Fetch feature flag info from Node.js backend (may be wrong api endpoint)
    const fetchFeatureInfo = async () => {
      try {
        const userId = localStorage.getItem('userId') || sessionStorage.getItem('userId');
        const endpoint = userId 
          ? `http://localhost:3001/api/feature-flags/user/${userId}`
          : 'http://localhost:3001/api/feature-flags';
        
        const response = await fetch(endpoint);
        const data = await response.json();
        
        if (data.success && data.flags[feature]) {
          const flagData = data.flags[feature];
          setFeatureInfo({
            feature: feature.replace('_', ' ').toUpperCase(),
            reason: flagData.reason || 'This feature is currently disabled',
            scope: flagData.scope || 'global'
          });
        } else {
          setFeatureInfo({
            feature: feature.replace('_', ' ').toUpperCase(),
            reason: 'This feature is currently disabled',
            scope: 'global'
          });
        }
      } catch (error) {
        console.error('Error fetching feature info:', error);
        setFeatureInfo({
          feature: feature.replace('_', ' ').toUpperCase(),
          reason: 'This feature is temporarily unavailable',
          scope: 'global'
        });
      }
    };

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
        {featureInfo.feature} Disabled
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
        onClick={() => navigate('/')}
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
