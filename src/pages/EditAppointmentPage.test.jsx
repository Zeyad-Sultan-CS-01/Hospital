import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext.jsx';
import { APPOINTMENTS_STORAGE_KEY, appointmentsApi, catalogApi } from '../services/mockApi.js';
import { todayISO } from '../utils/format.js';
import EditAppointmentPage from './EditAppointmentPage.jsx';

const authState = {
  user: { id: 'pt_1', name: 'محمد إبراهيم', role: 'patient' },
};

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: authState.user }),
}));

function renderEditPage(appointmentId) {
  return render(
    <MemoryRouter initialEntries={[`/appointments/${appointmentId}/edit`]}>
      <ToastProvider>
        <Routes>
          <Route path="/appointments/:appointmentId/edit" element={<EditAppointmentPage />} />
          <Route path="/appointments" element={<p>صفحة مواعيدي</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    APPOINTMENTS_STORAGE_KEY,
    JSON.stringify({ version: 1, appointments: [], walkInPatients: [] }),
  );
  appointmentsApi.refresh();
  authState.user = { id: 'pt_1', name: 'محمد إبراهيم', role: 'patient' };
});

afterEach(cleanup);

describe('appointment ownership enforcement', () => {
  async function findFutureSlot(doctorId = 'dr_1', index = 0) {
    const today = todayISO();
    const slots = (await catalogApi.listDoctorAvailability(doctorId)).filter(
      (slot) => slot.date > today,
    );
    return slots[index];
  }

  it('blocks a patient from viewing, updating, or cancelling another patient appointment', async () => {
    const slot = await findFutureSlot('dr_1', 0);
    const nextSlot = await findFutureSlot('dr_1', 1);
    const otherAppointment = await appointmentsApi.create({
      patientId: 'pt_3',
      patientName: 'عمر السيد',
      patientPhone: '01234567890',
      doctorId: 'dr_1',
      date: slot.date,
      time: slot.startTime,
    });

    await expect(
      appointmentsApi.getById(otherAppointment.id, { actorPatientId: 'pt_1' }),
    ).rejects.toThrow('غير مصرح بالوصول إلى هذا الموعد.');
    await expect(
      appointmentsApi.update(
        otherAppointment.id,
        { date: nextSlot.date, time: nextSlot.startTime },
        { actorPatientId: 'pt_1' },
      ),
    ).rejects.toThrow('غير مصرح بالوصول إلى هذا الموعد.');
    await expect(
      appointmentsApi.cancel(otherAppointment.id, { actorPatientId: 'pt_1' }),
    ).rejects.toThrow('غير مصرح بالوصول إلى هذا الموعد.');

    // Reception/doctor service calls without actorPatientId keep working.
    const staffRead = await appointmentsApi.getById(otherAppointment.id);
    expect(staffRead.patientId).toBe('pt_3');

    renderEditPage(otherAppointment.id);

    expect(await screen.findByRole('alert')).toHaveTextContent('غير مصرح بالوصول إلى هذا الموعد.');
    expect(screen.queryByText(otherAppointment.bookingNumber)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حفظ التعديل' })).not.toBeInTheDocument();
  }, 15000);

  it('allows the owning patient to load and submit an edit for their own pending appointment', async () => {
    const slot = await findFutureSlot('dr_1', 0);
    const ownAppointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'محمد إبراهيم',
      patientPhone: '01012345678',
      doctorId: 'dr_1',
      date: slot.date,
      time: slot.startTime,
    });

    renderEditPage(ownAppointment.id);

    expect(await screen.findByText(ownAppointment.bookingNumber)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ التعديل' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التعديل' }));
    expect(await screen.findByText('يرجى اختيار التاريخ الجديد.')).toBeInTheDocument();
  }, 15000);
});
