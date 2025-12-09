import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import './styles/fonts.css'

// Admin Pages
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'

// Auction Pages
import AuctionList from './pages/Auction/AuctionList'
import AuctionDetail from './pages/Auction/AuctionDetail'

// Feature Disabled Page
import FeatureDisabled from './pages/FeatureDisabled'

// Placeholder pages for Chat (to be implemented later)
const ChatPage = () => (
  <div className="p-8">
    <h1 className="text-3xl font-bold">Chat Page</h1>
    <p className="mt-4">Chat functionality akan diimplementasikan di sini</p>
  </div>
)

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Admin Routes */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboard />} />

        {/* Feature Disabled Route */}
        <Route path="/feature-disabled" element={<FeatureDisabled />} />

        {/* Chat Routes (Placeholder) */}
        <Route path="/chat" element={<ChatPage />} />

        {/* Auction Routes */}
        <Route path="/auction" element={<AuctionList />} />
        <Route path="/auctions" element={<AuctionList />} />
        <Route path="/auction/:auctionId" element={<AuctionDetail />} />

        {/* Default redirect */}
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
