import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import HomePage from './pages/HomePage'
import ResultPage from './pages/ResultPage'
import DetailPage from './pages/DetailPage'
import ComparePage from './pages/ComparePage'
import LaptopPage from './pages/LaptopPage'
import CatalogPage from './pages/CatalogPage'
import AdminPages from './pages/AdminPages'
import { AppStateProvider } from './lib/appState'
import ErrorBoundary from './components/layout/ErrorBoundary'

export default function App() {
  return (
    <AppStateProvider>
      <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/laptop/:id" element={<LaptopPage />} />
            <Route path="/hasil/:snapshotId" element={<ResultPage />} />
            <Route path="/detail/:snapshotId/:laptopId" element={<DetailPage />} />
            <Route path="/katalog" element={<CatalogPage />} />
            <Route path="/bandingkan" element={<ComparePage />} />
            <Route path="*" element={<p className="p-6">Halaman tidak ditemukan.</p>} />
          </Route>
          <Route path="/admin/*" element={<AdminPages />} />
        </Routes>
      </BrowserRouter>
      </ErrorBoundary>
    </AppStateProvider>
  )
}
