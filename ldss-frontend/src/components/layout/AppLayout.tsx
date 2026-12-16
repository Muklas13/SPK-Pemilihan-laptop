import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import CompareBar from './CompareBar'
export default function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-7xl p-3 sm:p-6 pb-28"><Outlet /></main>
      <Footer />
      <CompareBar />
    </div>
  )
}
