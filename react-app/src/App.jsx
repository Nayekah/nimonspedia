import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import AuctionList from './pages/AuctionList';
import AuctionDetail from './pages/AuctionDetail';
import FeatureDisabled from './pages/FeatureDisabled';
import './App.css';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<AuctionList />} />
        <Route path="/auctions" element={<AuctionList />} />
        <Route path="/auction/:id" element={<AuctionDetail />} />
        <Route path="/feature-disabled" element={<FeatureDisabled />} />
        {/* Add more routes here for Chat, Admin Dashboard, etc. */}
      </Routes>
    </Router>
  );
}

export default App;
