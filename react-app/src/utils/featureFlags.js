// Feature flag checking utility
const NODEJS_SERVER_URL = 'http://localhost:3001';


export async function checkFeatureFlag(featureName) {
  try {
    const userId = localStorage.getItem('userId') || sessionStorage.getItem('userId');
    const endpoint = userId 
      ? `${NODEJS_SERVER_URL}/api/feature-flags/user/${userId}`
      : `${NODEJS_SERVER_URL}/api/feature-flags`;
    
    const response = await fetch(endpoint);
    const data = await response.json();
    
    if (data.success && data.flags[featureName]) {
      return data.flags[featureName];
    }
    
    return { enabled: true, reason: null, scope: null };
  } catch (error) {
    console.error('Error checking feature flag:', error);
    return { enabled: true, reason: null, scope: null };
  }
}

export async function requireFeature(featureName, navigate) {
  const check = await checkFeatureFlag(featureName);
  
  if (!check.enabled) {
    navigate(`/feature-disabled?feature=${featureName}`);
    return false;
  }
  
  return true;
}

export function withFeatureFlag(Component, featureName) {
  return function ProtectedComponent(props) {
    const [isChecking, setIsChecking] = React.useState(true);
    const [isEnabled, setIsEnabled] = React.useState(false);
    const navigate = useNavigate();
    
    React.useEffect(() => {
      checkFeatureFlag(featureName).then(check => {
        setIsEnabled(check.enabled);
        setIsChecking(false);
        
        if (!check.enabled) {
          navigate(`/feature-disabled?feature=${featureName}`);
        }
      });
    }, []);
    
    if (isChecking) {
      return <div>Loading...</div>;
    }
    
    if (!isEnabled) {
      return null;
    }
    
    return <Component {...props} />;
  };
}
