import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ROLES } from './models/enums.js';
import AppLayout from './components/layout/AppLayout.jsx';
import ErrorBoundary from './components/errors/ErrorBoundary.jsx';
import RoleRoute from './components/routing/RoleRoute.jsx';

// Route-level code splitting: each screen ships in its own chunk.
const CatalogPage = lazy(() => import('./pages/CatalogPage.jsx'));
const SpecialtyPage = lazy(() => import('./pages/SpecialtyPage.jsx'));
const DoctorPage = lazy(() => import('./pages/DoctorPage.jsx'));
const BookingPage = lazy(() => import('./pages/BookingPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const MyAppointmentsPage = lazy(() => import('./pages/MyAppointmentsPage.jsx'));
const EditAppointmentPage = lazy(() => import('./pages/EditAppointmentPage.jsx'));
const MedicalRecordPage = lazy(() => import('./pages/MedicalRecordPage.jsx'));
const ReceptionSchedulePage = lazy(() => import('./pages/ReceptionSchedulePage.jsx'));
const ReceptionArchivePage = lazy(() => import('./pages/ReceptionArchivePage.jsx'));
const ReceptionBookingPage = lazy(() => import('./pages/ReceptionBookingPage.jsx'));
const ReceptionAppointmentScannerPage = lazy(
  () => import('./pages/ReceptionAppointmentScannerPage.jsx'),
);
const DoctorTodayPage = lazy(() => import('./pages/DoctorTodayPage.jsx'));
const VisitDetailsPage = lazy(() => import('./pages/VisitDetailsPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

/** Wrap an element so only the listed roles can access it. */
const forRoles = (roles, element) => <RoleRoute roles={roles}>{element}</RoleRoute>;

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Routes>
          <Route element={<AppLayout />}>
            {/* Public */}
            <Route index element={<CatalogPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="specialties/:specialtyId" element={<SpecialtyPage />} />
            <Route path="doctors/:doctorId" element={<DoctorPage />} />

            {/* Patient */}
            <Route path="dashboard" element={forRoles([ROLES.PATIENT], <DashboardPage />)} />
            <Route
              path="doctors/:doctorId/book"
              element={forRoles([ROLES.PATIENT], <BookingPage />)}
            />
            <Route
              path="appointments"
              element={forRoles([ROLES.PATIENT], <MyAppointmentsPage />)}
            />
            <Route
              path="appointments/:appointmentId/edit"
              element={forRoles([ROLES.PATIENT], <EditAppointmentPage />)}
            />
            <Route path="record" element={forRoles([ROLES.PATIENT], <MedicalRecordPage />)} />

            {/* Reception */}
            <Route
              path="reception"
              element={forRoles([ROLES.RECEPTION], <ReceptionSchedulePage />)}
            />
            <Route
              path="reception/archive"
              element={forRoles([ROLES.RECEPTION], <ReceptionArchivePage />)}
            />
            <Route
              path="reception/book"
              element={forRoles([ROLES.RECEPTION], <ReceptionBookingPage />)}
            />
            <Route
              path="reception/scan"
              element={forRoles([ROLES.RECEPTION], <ReceptionAppointmentScannerPage />)}
            />
            {/* Doctor */}
            <Route path="doctor" element={forRoles([ROLES.DOCTOR], <DoctorTodayPage />)} />
            <Route
              path="doctor/visits/:appointmentId"
              element={forRoles([ROLES.DOCTOR], <VisitDetailsPage />)}
            />

            {/* Fallback */}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
