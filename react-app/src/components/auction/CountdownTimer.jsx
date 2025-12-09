import PropTypes from 'prop-types';
import '../../styles/CountdownTimer.css';

/**
 * CountdownTimer Component
 * Display countdown dengan styling yang berubah based on remaining time
 * 
 * Props:
 * - formattedTime: String waktu format MM:SS
 * - remainingSeconds: Number detik remaining
 * - shouldPulse: Boolean untuk animasi pulse
 * - colorScheme: String ('green'|'yellow'|'red')
 */
const CountdownTimer = ({ 
  formattedTime, 
  remainingSeconds,
  shouldPulse = false,
  colorScheme = 'green',
  label = 'Berakhir dalam'
}) => {
  // Determine CSS class based on color scheme
  const getColorClass = () => {
    if (remainingSeconds === 0) return 'expired';
    return colorScheme;
  };

  return (
    <div className={`countdown-timer ${getColorClass()} ${shouldPulse ? 'pulse' : ''}`}>
      <div className="countdown-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
      </div>
      <div className="countdown-content">
        {remainingSeconds > 0 ? (
          <>
            <span className="countdown-label">{label}:</span>
            <span className="countdown-time">{formattedTime}</span>
          </>
        ) : (
          <span className="countdown-expired">BERAKHIR</span>
        )}
      </div>
    </div>
  );
};

CountdownTimer.propTypes = {
  formattedTime: PropTypes.string.isRequired,
  remainingSeconds: PropTypes.number.isRequired,
  shouldPulse: PropTypes.bool,
  colorScheme: PropTypes.oneOf(['green', 'yellow', 'red']),
  label: PropTypes.string
};

export default CountdownTimer;
