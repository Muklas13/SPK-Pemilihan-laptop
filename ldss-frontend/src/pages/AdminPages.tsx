import { Route, Routes } from 'react-router-dom'
import AdminLayout from '../components/layout/AdminLayout'
import AdminLoginForm from '../components/admin/AdminLoginForm'
import DashboardCards from '../components/admin/DashboardCards'
import LaptopManager from '../components/admin/LaptopManager'
import CriteriaManager from '../components/admin/CriteriaManager'
import AhpMatrixForm from '../components/admin/AhpMatrixForm'
import SimulationWorkspace from '../components/admin/SimulationWorkspace'

// Rute UI-06 s.d. UI-10 + Simulasi SAW Admin (dimount di /admin/*)
export default function AdminPages() {
  return (
    <Routes>
      <Route path="login" element={<div className="min-h-screen grid place-items-center p-4"><AdminLoginForm /></div>} />
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardCards />} />
        <Route path="laptop" element={<LaptopManager />} />
        <Route path="kriteria" element={<CriteriaManager />} />
        <Route path="profil" element={<AhpMatrixForm />} />
        <Route path="simulasi" element={<SimulationWorkspace />} />
      </Route>
    </Routes>
  )
}
