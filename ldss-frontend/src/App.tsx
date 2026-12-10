import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import HomePage from './pages/HomePage'
import ResultPage from './pages/ResultPage'
import DetailPage from './pages/DetailPage'
import ComparePage from './pages/ComparePage'
import LaptopPage from './pages/LaptopPage'
import AdminPages from './pages/AdminPages'
import { AppStateProvider } from './lib/appState'

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/laptop/:id" element={<LaptopPage />} />
            <Route path="/hasil/:snapshotId" element={<ResultPage />} />
            <Route path="/detail/:snapshotId/:laptopId" element={<DetailPage />} />
            <Route path="/bandingkan" element={<ComparePage />} />
            <Route path="/admin/*" element={<AdminPages />} />
            <Route path="*" element={<p className="p-6">Halaman tidak ditemukan.</p>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppStateProvider>
  )
}
