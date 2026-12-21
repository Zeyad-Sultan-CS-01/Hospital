import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { todayISO } from '../utils/format.js';
import ReceptionArchivePage from './ReceptionArchivePage.jsx';

vi.mock('../services/profilePhotoStore.js', () => ({
  getStoredProfilePhoto: vi.fn(),
}));
vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { list: vi.fn(), cancel: vi.fn() },
  catalogApi: { listDoctors: vi.fn() },
}));
vi.mock('../services/clinicWorkflow.js', () => ({
  clinicWorkflow: {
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
  { id: 'dr_1', name: 'د. الأول', photoUrl: '' },
  { id: 'dr_2', name: 'د. الثاني', photoUrl: '' },
];

const today = todayISO();
const shiftDay = (offset) => {
  const date = new Date(`${today}T00:00:00`);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
};
const yesterday = shiftDay(-1);
const threeDaysAgo = shiftDay(-3);
const tomorrow = shiftDay(1);
const threeDaysAhead = shiftDay(3);

const base = {
  patientId: 'pt_1',
  doctorId: 'dr_1',
  doctorName: 'د. الأول',
  status: 'confirmed',
};
const items = [
  {
    ...base,
    id: 'p1',
    patientName: 'مريض سابق أول',
    patientPhone: '01111111111',
    bookingNumber: 'PB1',
    date: yesterday,
    time: '09:00',
  },
  {
    ...base,
    id: 'p2',
    patientName: 'مريض سابق ثاني',
    patientPhone: '01222222222',
    bookingNumber: 'PB2',
    date: yesterday,
    time: '11:00',
  },
  {
    ...base,
    id: 'p3',
    patientName: 'مريض أقدم',
    patientPhone: '01333333333',
    bookingNumber: 'PB3',
    date: threeDaysAgo,
    time: '10:00',
  },
  {
    ...base,
    id: 't1',
    patientName: 'مريض اليوم',
    patientPhone: '01000000000',
    bookingNumber: 'TB1',
    date: today,
    time: '10:00',
    status: 'pending',
  },
  {
    ...base,
    id: 'u1',
    patientName: 'مريض قادم قريب',
    patientPhone: '01444444444',
    bookingNumber: 'UB1',
    date: tomorrow,
    time: '08:00',
    status: 'pending',
  },
  {
    ...base,
    id: 'u2',
    patientName: 'مريض قادم بعيد',
    patientPhone: '01555555555',
    bookingNumber: 'UB2',
    date: threeDaysAhead,
    time: '09:00',
  },
];

function setup() {
  return render(
    <MemoryRouter>
      <ReceptionArchivePage />
    </MemoryRouter>,
  );
}

const visibleNames = (container) =>
  [...container.querySelectorAll('.cell-strong')].map((node) => node.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  getStoredProfilePhoto.mockResolvedValue('');
  appointmentsApi.list.mockResolvedValue(items);
  catalogApi.listDoctors.mockResolvedValue(doctorList);
  clinicWorkflow.transitionAppointmentStatus.mockResolvedValue(items[0]);
});
afterEach(cleanup);

describe('ReceptionArchivePage', () => {
  it('separates today from past and upcoming, showing only the past tab by default', async () => {
    setup();
    expect(await screen.findByText('المواعيد السابقة')).toBeInTheDocument();
    expect(screen.getByText('مريض سابق أول')).toBeInTheDocument();
    expect(screen.getByText('مريض أقدم')).toBeInTheDocument();
    expect(screen.queryByText('مريض اليوم')).not.toBeInTheDocument();
    expect(screen.queryByText('مريض قادم قريب')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /السابقة/ })).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: /القادمة/ })).toHaveTextContent('2');
  });

  it('lists past appointments newest first and renders them read-only', async () => {
    const { container } = setup();
    await screen.findByText('المواعيد السابقة');
    expect(visibleNames(container)).toEqual(['مريض سابق ثاني', 'مريض سابق أول', 'مريض أقدم']);
    expect(screen.queryByRole('button', { name: 'تسجيل الوصول' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('تغيير حالة موعد مريض سابق ثاني')).not.toBeInTheDocument();
    expect(screen.queryByText('تغيير الحالة')).not.toBeInTheDocument();
  });

  it('lists upcoming appointments nearest first and keeps the dashboard actions', async () => {
    const { container } = setup();
    await screen.findByText('المواعيد السابقة');
    fireEvent.click(screen.getByRole('button', { name: /القادمة/ }));
    expect(await screen.findByText('المواعيد القادمة')).toBeInTheDocument();
    expect(visibleNames(container)).toEqual(['مريض قادم قريب', 'مريض قادم بعيد']);
    expect(screen.queryByText('مريض اليوم')).not.toBeInTheDocument();

    const select = screen.getByLabelText('تغيير حالة موعد مريض قادم قريب');
    fireEvent.change(select, { target: { value: 'checked_in' } });
    await waitFor(() =>
      expect(clinicWorkflow.transitionAppointmentStatus).toHaveBeenCalledWith('u1', 'checked_in'),
    );
  });

  it('filters by booking number, phone and patient name', async () => {
    const { container } = setup();
    await screen.findByText('المواعيد السابقة');
    const search = screen.getByLabelText('بحث بالاسم أو رقم الحجز أو الهاتف');

    fireEvent.change(search, { target: { value: 'PB3' } });
    await waitFor(() => expect(visibleNames(container)).toEqual(['مريض أقدم']));

    fireEvent.change(search, { target: { value: '01222222222' } });
    await waitFor(() => expect(visibleNames(container)).toEqual(['مريض سابق ثاني']));

    fireEvent.change(search, { target: { value: 'مريض سابق أول' } });
    await waitFor(() => expect(visibleNames(container)).toEqual(['مريض سابق أول']));
  });

  it('filters the archive by a specific date', async () => {
    const { container } = setup();
    await screen.findByText('المواعيد السابقة');
    fireEvent.change(screen.getByLabelText('تصفية بالتاريخ'), {
      target: { value: threeDaysAgo },
    });
    await waitFor(() => expect(visibleNames(container)).toEqual(['مريض أقدم']));
  });
});
