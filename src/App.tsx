import { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { initNative } from './lib/native'
import Backup from './pages/Backup'
import Dashboard from './pages/Dashboard'
import FundDetail from './pages/FundDetail'
import NewFund from './pages/NewFund'
import RunAuction from './pages/RunAuction'

export default function App() {
  useEffect(() => {
    void initNative()
  }, [])

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="new" element={<NewFund />} />
          <Route path="fund/:id" element={<FundDetail />} />
          <Route path="fund/:id/auction/:month" element={<RunAuction />} />
          <Route path="backup" element={<Backup />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
