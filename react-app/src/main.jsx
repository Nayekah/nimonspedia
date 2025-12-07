import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'

// Admin Pages
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'

// Placeholder pages for Chat & Auction (to be implemented later)
const ChatPage = () => (
  <div className="p-8">
    <h1 className="text-3xl font-bold">Chat Page</h1>
    <p className="mt-4">Chat functionality akan diimplementasikan di sini</p>
  </div>
)

const AuctionPage = () => (
  <div className="p-8">
    <h1 className="text-3xl font-bold">Auction Page</h1>
    <p className="mt-4">Auction functionality akan diimplementasikan di sini</p>
  </div>
)

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Admin Routes */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboard />} />

        {/* Chat Routes (Placeholder) */}
        <Route path="/chat" element={<ChatPage />} />

        {/* Auction Routes (Placeholder) */}
        <Route path="/auction" element={<AuctionPage />} />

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
