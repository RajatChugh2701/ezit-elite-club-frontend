// PE route tree, shared by the web portal (App.tsx) and the native PE app (pe-main.tsx).
import { Route } from 'react-router-dom'
import { Button, EmptyState } from '../../components/ui'
import { PELayout, PELogin, PERoot } from './PEApp'
import { PEDashboard, PEPending, PESchedule } from './PEDashboard'
import { PEBookingDetail, PEBookings, PEHistory, PEOtp } from './PEBookings'
import { PEHelp, PEMemberDetail, PEMembers, PENotifications, PEPayments, PEProfilePage } from './PEOther'

export const peRoutes = (
  <Route path="/pe" element={<PERoot />}>
    <Route path="login" element={<PELogin />} />
    <Route element={<PELayout />}>
      <Route index element={<PEDashboard />} />
      <Route path="schedule" element={<PESchedule />} />
      <Route path="pending" element={<PEPending />} />
      <Route path="bookings" element={<PEBookings />} />
      <Route path="bookings/:id" element={<PEBookingDetail />} />
      <Route path="bookings/:id/otp" element={<PEOtp />} />
      <Route path="history" element={<PEHistory />} />
      <Route path="members" element={<PEMembers />} />
      <Route path="members/:id" element={<PEMemberDetail />} />
      <Route path="payments" element={<PEPayments />} />
      <Route path="notifications" element={<PENotifications />} />
      <Route path="profile" element={<PEProfilePage />} />
      <Route path="help" element={<PEHelp />} />
      <Route path="*" element={<EmptyState className="my-16" title="This page doesn’t exist" body="The link may be out of date." action={<Button to="/pe">Back to dashboard</Button>} />} />
    </Route>
  </Route>
)
