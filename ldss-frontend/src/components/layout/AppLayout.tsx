import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
export default function AppLayout() {
  return (<><Navbar /><main className="mx-auto max-w-6xl p-3 sm:p-6"><Outlet /></main><Footer /></>)
}
