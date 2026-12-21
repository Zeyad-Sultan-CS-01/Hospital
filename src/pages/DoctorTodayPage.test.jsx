import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { todayISO } from '../utils/format.js';
import { buildDoctorPatientSummaries } from '../utils/doctorPatients.js';
import DoctorTodayPage, { getDoctorTodayAppointments } from './DoctorTodayPage.jsx';

vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { list: vi.fn() },
  catalogApi: { getDoctorById: vi.fn() },
}));
vi.mock('../services/clinicWorkflow.js', () => ({
  clinicWorkflow: {
    getVisitsByDoctorId: vi.fn(),
    transitionAppointmentStatus: vi.fn(),
  },
}));
vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'dr_1', name: 'د. أحمد الشريف', role: 'doctor' } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  catalogApi.getDoctorById.mockResolvedValue({ id: 'dr_1', name: 'د. أحمد الشريف', photoUrl: '' });
  clinicWorkflow.getVisitsByDoctorId.mockResolvedValue([]);
});
afterEach(cleanup);

const today = '2026-12-20';

function appointment(id, patientId, date, status = 'pending') {
  return {
    id,
    patientId,
    patientName: patientId === 'pt_1' ? 'محمد إبراهيم' : 'زياد',
    patientPhone: '01000000000',
    date,
    time: '09:00',
    status,
  };
}

function visit(id, patientId, visitDate, status = 'completed') {
  return {
    id,
    appointmentId: `appointment-${id}`,
    patientId,
    doctorId: 'dr_1',
    visitDate,
    status,
  };
}

describe('buildDoctorPatientSummaries', () => {
  it('keeps only today appointments, excludes cancelled, and sorts by time', () => {
    const result = getDoctorTodayAppointments(
      [
        appointment('tomorrow', 'pt_1', '2026-12-21', 'pending'),
        { ...appointment('late', 'pt_1', today, 'pending'), time: '11:00' },
        { ...appointment('cancelled', 'pt_1', today, 'cancelled'), time: '08:00' },
        { ...appointment('early', 'pt_1', today, 'confirmed'), time: '09:00' },
        appointment('yesterday', 'pt_1', '2026-12-19', 'pending'),
      ],
      today,
    );

    expect(result.map((item) => item.id)).toEqual(['early', 'late']);
  });

  it('shows only today non-cancelled patients for the signed-in doctor', () => {
    const patients = buildDoctorPatientSummaries(
      [
        { ...appointment('today-own', 'pt_today', today, 'confirmed'), doctorId: 'dr_1' },
        { ...appointment('tomorrow', 'pt_tomorrow', '2026-12-21', 'pending'), doctorId: 'dr_1' },
        { ...appointment('yesterday', 'pt_yesterday', '2026-12-19', 'pending'), doctorId: 'dr_1' },
        { ...appointment('cancelled', 'pt_cancelled', today, 'cancelled'), doctorId: 'dr_1' },
        { ...appointment('other-doctor', 'pt_other_doc', today, 'confirmed'), doctorId: 'dr_2' },
      ],
      [],
      today,
      'dr_1',
    );

    expect(patients).toEqual([
      expect.objectContaining({
        id: 'pt_today',
        visits: 0,
        lastVisitDate: '',
        lastVisitId: 'today-own',
      }),
    ]);
  });

  it('selects the newest valid completed visit and counts only valid completed visits', () => {
    const patients = buildDoctorPatientSummaries(
      [{ ...appointment('today-appointment', 'pt_1', today), doctorId: 'dr_1' }],
      [
        visit('old', 'pt_1', '2026-12-10'),
        visit('new', 'pt_1', '2026-12-19'),
        visit('future', 'pt_1', '2026-12-21'),
        visit('draft', 'pt_1', '2026-12-18', 'draft'),
      ],
      today,
      'dr_1',
    );

    expect(patients[0]).toMatchObject({
      id: 'pt_1',
      visits: 2,
      lastVisitDate: '2026-12-19',
      lastVisitId: 'appointment-new',
    });
  });

  it('shows no previous visits when the patient has no completed visit record', () => {
    const patients = buildDoctorPatientSummaries(
      [{ ...appointment('only-appointment', 'pt_1', today, 'confirmed'), doctorId: 'dr_1' }],
      [],
      today,
      'dr_1',
    );

    expect(patients[0]).toMatchObject({
      visits: 0,
      lastVisitDate: '',
      lastVisitId: 'only-appointment',
    });
  });

  it('counts completed appointments without a visit record including today and yesterday', () => {
    const patients = buildDoctorPatientSummaries(
      [
        { ...appointment('yesterday-done', 'pt_1', '2026-12-19', 'completed'), doctorId: 'dr_1' },
        { ...appointment('today-done', 'pt_1', today, 'completed'), doctorId: 'dr_1' },
        { ...appointment('other-doc-done', 'pt_1', '2026-12-18', 'completed'), doctorId: 'dr_2' },
        { ...appointment('future-done', 'pt_1', '2026-12-21', 'completed'), doctorId: 'dr_1' },
      ],
      [],
      today,
      'dr_1',
    );

    expect(patients[0]).toMatchObject({
      id: 'pt_1',
      visits: 2,
      lastVisitDate: today,
      lastVisitId: 'today-done',
    });
  });

  it('does not double count an appointment that also has a completed visit record', () => {
    const patients = buildDoctorPatientSummaries(
      [
        { ...appointment('ap_shared', 'pt_1', today, 'completed'), doctorId: 'dr_1' },
        { ...appointment('ap_only_status', 'pt_1', '2026-12-19', 'completed'), doctorId: 'dr_1' },
      ],
      [
        {
          id: 'visit_1',
          appointmentId: 'ap_shared',
          patientId: 'pt_1',
          doctorId: 'dr_1',
          visitDate: today,
          status: 'completed',
        },
        {
          id: 'visit_other_doc',
          appointmentId: 'ap_other_doc',
          patientId: 'pt_1',
          doctorId: 'dr_2',
          visitDate: '2026-12-18',
          status: 'completed',
        },
      ],
      today,
      'dr_1',
    );

    expect(patients[0]).toMatchObject({
      id: 'pt_1',
      visits: 2,
      lastVisitDate: today,
      lastVisitId: 'ap_shared',
    });
  });

  it('keeps patients with the same phone number separate by patientId', () => {
    const patients = buildDoctorPatientSummaries(
      [
        {
          ...appointment('ap_parent_old', 'pt_parent', '2026-12-19', 'completed'),
          patientName: 'الأب',
          patientPhone: '01012345678',
          doctorId: 'dr_1',
        },
        {
          ...appointment('ap_parent_today', 'pt_parent', today, 'pending'),
          patientName: 'الأب',
          patientPhone: '01012345678',
          doctorId: 'dr_1',
        },
        {
          ...appointment('ap_child_today', 'pt_child', today, 'pending'),
          patientName: 'الابن',
          patientPhone: '01012345678',
          doctorId: 'dr_1',
        },
      ],
      [],
      today,
      'dr_1',
    );

    expect(patients).toHaveLength(2);
    expect(patients.find((item) => item.id === 'pt_parent')).toMatchObject({
      visits: 1,
      lastVisitDate: '2026-12-19',
      lastVisitId: 'ap_parent_old',
    });
    expect(patients.find((item) => item.id === 'pt_child')).toMatchObject({
      visits: 0,
      lastVisitDate: '',
      lastVisitId: 'ap_child_today',
    });
  });

  it('renders yesterday completed appointment in DoctorTodayPage patient list', async () => {
    const currentDay = todayISO();
    const yesterdayDate = new Date(`${currentDay}T00:00:00`);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = `${yesterdayDate.getFullYear()}-${String(
      yesterdayDate.getMonth() + 1,
    ).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

    appointmentsApi.list.mockResolvedValue([
      {
        ...appointment('ap_yesterday', 'pt_1', yesterday, 'completed'),
        doctorId: 'dr_1',
        bookingNumber: 'BK-OLD1',
      },
      {
        ...appointment('ap_today', 'pt_1', currentDay, 'pending'),
        doctorId: 'dr_1',
        bookingNumber: 'BK-NOW1',
      },
    ]);

    render(
      <MemoryRouter>
        <DoctorTodayPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/1 زيارة · آخر زيارة/)).toBeInTheDocument();
  });
});
