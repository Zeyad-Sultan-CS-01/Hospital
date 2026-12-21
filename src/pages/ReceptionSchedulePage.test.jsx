import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { todayISO } from '../utils/format.js';
import ReceptionSchedulePage from './ReceptionSchedulePage.jsx';

vi.mock('../services/profilePhotoStore.js', () => ({
  getStoredProfilePhoto: vi.fn(),
}));
vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { list: vi.fn(), cancel: vi.fn() },
  catalogApi: { listDoctors: vi.fn() },
}));
vi.mock('../services/clinicWorkflow.js', () => ({
  clinicWorkflow: {
    getWaitingQueue: vi.fn(),
    checkInAndQueue: vi.fn(),
    enterWaitingQueue: vi.fn(),
    transitionAppointmentStatus: vi.fn(),
    reassignDoctor: vi.fn(),
  },
}));

import { appointmentsApi, catalogApi } from '../services/mockApi.js';
import { clinicWorkflow } from '../services/clinicWorkflow.js';
import { getStoredProfilePhoto } from '../services/profilePhotoStore.js';

const doctorList = [
  { id: 'dr_1', name: 'د. الأول', photoUrl: '/images/doctors/doctor-01.webp' },
  { id: 'dr_2', name: 'د. الثاني', photoUrl: '/images/doctors/doctor-02.webp' },
];
const today = todayISO();
const tomorrow = (() => {
  const date = new Date(`${today}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
})();
const items = [
  {
    id: 'a1',
    patientId: 'pt_1',
    patientName: 'مريض منتظر',
    patientPhone: '01000000000',
    bookingNumber: 'B1',
    doctorId: 'dr_1',
    doctorName: 'د. الأول',
    date: today,
    time: '09:00',
    status: 'pending',
  },
  {
    id: 'a2',
    patientId: 'pt_2',
    patientName: 'مريض مؤكد',
    patientPhone: '01000000001',
    bookingNumber: 'B2',
    doctorId: 'dr_1',
    doctorName: 'د. الأول',
    date: today,
    time: '09:30',
    status: 'confirmed',
  },
  {
    id: 'a3',
    patientId: 'pt_3',
    patientName: 'مريض وصل',
    patientPhone: '01000000002',
    bookingNumber: 'B3',
    doctorId: 'dr_2',
    doctorName: 'د. الثاني',
    date: today,
    time: '10:00',
    status: 'checked_in',
    checkedInAt: new Date().toISOString(),
  },
  {
    id: 'a4',
    patientId: 'pt_4',
    patientName: 'مريض انتظار',
    patientPhone: '01000000003',
    bookingNumber: 'B4',
    doctorId: 'dr_2',
    doctorName: 'د. الثاني',
    date: today,
    time: '10:30',
    status: 'waiting',
    checkedInAt: new Date().toISOString(),
  },
  {
    id: 'a5',
    patientId: 'pt_1',
    patientName: 'مريض مكتمل',
    patientPhone: '01000000000',
    bookingNumber: 'B5',
    doctorId: 'dr_1',
    doctorName: 'د. الأول',
    date: today,
    time: '11:00',
    status: 'completed',
  },
  {
    id: 'a7',
    patientId: 'pt_3',
    patientName: 'مريض ملغي',
    patientPhone: '01000000002',
    bookingNumber: 'B7',
    doctorId: 'dr_2',
    doctorName: 'د. الثاني',
    date: today,
    time: '12:00',
    status: 'cancelled',
  },
  {
    id: 'a6',
    patientId: 'pt_2',
    patientName: 'مريض الغد',
    patientPhone: '01000000001',
    bookingNumber: 'B6',
    doctorId: 'dr_1',
    doctorName: 'د. الأول',
    date: tomorrow,
    time: '09:00',
    status: 'confirmed',
  },
];

function setup() {
  return render(
    <MemoryRouter>
      <ReceptionSchedulePage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getStoredProfilePhoto.mockResolvedValue('');
  appointmentsApi.list.mockResolvedValue(items);
  catalogApi.listDoctors.mockResolvedValue(doctorList);
  clinicWorkflow.getWaitingQueue.mockImplementation(async (doctorId) =>
    doctorId === 'dr_2' ? [items[3]] : [],
  );
  clinicWorkflow.checkInAndQueue.mockResolvedValue({ ...items[0], status: 'waiting' });
  clinicWorkflow.enterWaitingQueue.mockResolvedValue({ ...items[2], status: 'waiting' });
  clinicWorkflow.reassignDoctor.mockResolvedValue({
    ...items[0],
    doctorId: 'dr_2',
    doctorName: 'د. الثاني',
  });
  clinicWorkflow.transitionAppointmentStatus.mockResolvedValue(items[0]);
});
afterEach(cleanup);

describe('ReceptionSchedulePage', () => {
  it('shows data-derived daily statistics and filters appointments to today', async () => {
    setup();
    expect(await screen.findByText('قوائم انتظار الأطباء')).toBeInTheDocument();
    expect(screen.getByText('مريض منتظر')).toBeInTheDocument();
    expect(screen.queryByText('مريض الغد')).not.toBeInTheDocument();

    const statValue = (label) =>
      screen
        .getByText(label, { selector: '.stat__label' })
        .parentElement.querySelector('.stat__value').textContent;
    expect(statValue('إجمالي مواعيد اليوم')).toBe('6');
    expect(statValue('مواعيد مؤكدة')).toBe('1');
    expect(statValue('تم تسجيل الوصول')).toBe('1');
    expect(statValue('في الانتظار')).toBe('1');
    expect(statValue('تم الكشف')).toBe('1');
    expect(screen.getAllByText('مريض انتظار').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('بانتظار التأكيد', { selector: '.badge' })).toBeInTheDocument();
    expect(clinicWorkflow.getWaitingQueue).toHaveBeenCalledWith('dr_1', { date: today });
    expect(clinicWorkflow.getWaitingQueue).toHaveBeenCalledWith('dr_2', { date: today });
  });

  it('renders each reception doctor with the local mapped portrait', async () => {
    setup();

    expect((await screen.findAllByAltText('صورة الطبيب د. الأول'))[0]).toHaveAttribute(
      'src',
      '/images/doctors/doctor-01.webp',
    );
    expect(screen.getAllByAltText('صورة الطبيب د. الثاني')[0]).toHaveAttribute(
      'src',
      '/images/doctors/doctor-02.webp',
    );
  });

  it('updates the reception doctor portrait after the profile-photo event without reload', async () => {
    setup();
    await screen.findByText('قوائم انتظار الأطباء');
    getStoredProfilePhoto.mockImplementation((id) =>
      Promise.resolve(id === 'dr_1' ? 'blob:doctor-upload' : ''),
    );
    window.dispatchEvent(
      new CustomEvent('shifaa:profile-photo-change', { detail: { id: 'dr_1' } }),
    );

    await waitFor(() =>
      expect(screen.getAllByAltText('صورة الطبيب د. الأول')[0]).toHaveAttribute(
        'src',
        'blob:doctor-upload',
      ),
    );
  });

  it('shows only today without week/month range controls and keeps cancelled appointments', async () => {
    setup();
    await screen.findByText('قوائم انتظار الأطباء');
    expect(screen.getByText('أُلغي', { selector: '.badge' })).toBeInTheDocument();
    expect(screen.getByText('مريض منتظر')).toBeInTheDocument();
    expect(screen.queryByText('مريض الغد')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^الأسبوع/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^الشهر/ })).not.toBeInTheDocument();
    expect(clinicWorkflow.getWaitingQueue).toHaveBeenCalledWith('dr_1', { date: today });
    expect(clinicWorkflow.getWaitingQueue).toHaveBeenCalledWith('dr_2', { date: today });
  });

  it('shows an empty message when nothing is booked for today', async () => {
    appointmentsApi.list.mockResolvedValue([items[6]]);
    setup();
    expect(await screen.findByText('لا توجد حجوزات اليوم')).toBeInTheDocument();
  });

  it('checks the patient against the appointment and sends them into the assigned queue', async () => {
    setup();
    const button = (await screen.findAllByRole('button', { name: 'تسجيل الوصول' }))[0];
    fireEvent.click(button);
    await waitFor(() => expect(clinicWorkflow.checkInAndQueue).toHaveBeenCalledWith('a1', 'pt_1'));
  });

  it('reassigns through the workflow', async () => {
    setup();
    const select = await screen.findByLabelText('تغيير طبيب موعد مريض منتظر');
    fireEvent.change(select, { target: { value: 'dr_2' } });
    await waitFor(() => expect(clinicWorkflow.reassignDoctor).toHaveBeenCalledWith('a1', 'dr_2'));
  });

  it('reports a scheduling conflict from the appointment service', async () => {
    clinicWorkflow.reassignDoctor.mockRejectedValueOnce(
      new Error('هذا الموعد محجوز لدى الطبيب الجديد بالفعل.'),
    );
    setup();
    const select = await screen.findByLabelText('تغيير طبيب موعد مريض منتظر');
    fireEvent.change(select, { target: { value: 'dr_2' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('محجوز لدى الطبيب الجديد');
  });

  it('routes status changes through clinicWorkflow transition validation', async () => {
    setup();
    const select = await screen.findByLabelText('تغيير حالة موعد مريض منتظر');
    fireEvent.change(select, { target: { value: 'confirmed' } });
    await waitFor(() =>
      expect(clinicWorkflow.transitionAppointmentStatus).toHaveBeenCalledWith('a1', 'confirmed'),
    );
  });
});
