import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { APPOINTMENTS_STORAGE_KEY, appointmentsApi } from '../services/mockApi.js';
import { todayISO } from '../utils/format.js';
import ReceptionBookingPage from './ReceptionBookingPage.jsx';

function localTomorrow() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function ReceptionProbe() {
  const location = useLocation();
  const created = location.state?.createdAppointment;
  return (
    <>
      <div data-testid="created-patient-id">{created?.patientId ?? ''}</div>
      <div data-testid="created-path">{location.pathname + location.search}</div>
    </>
  );
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/reception/new']}>
      <Routes>
        <Route path="/reception/new" element={<ReceptionBookingPage />} />
        <Route path="/reception" element={<ReceptionProbe />} />
        <Route path="/reception/archive" element={<ReceptionProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function fillSchedule(slotIndex = 0, futureDateOffset = 0) {
  const doctorSelect = await screen.findByLabelText(/الطبيب/);
  await waitFor(() => {
    expect(doctorSelect.querySelectorAll('option').length).toBeGreaterThan(1);
  });
  fireEvent.change(doctorSelect, { target: { value: 'dr_1' } });

  const today = todayISO();
  const dateSelect = screen.getByLabelText(/التاريخ/);
  let futureOptions = [];
  await waitFor(() => {
    futureOptions = Array.from(dateSelect.querySelectorAll('option')).filter(
      (option) => option.value && option.value > today,
    );
    expect(futureOptions.length).toBeGreaterThan(futureDateOffset);
  });
  const pickedDate = futureOptions[futureDateOffset].value;
  fireEvent.change(dateSelect, { target: { value: pickedDate } });

  const timeSelect = screen.getByLabelText(/الوقت/);
  await waitFor(() => {
    expect(timeSelect.querySelectorAll('option').length).toBeGreaterThan(slotIndex + 1);
  });
  const timeValue = timeSelect.querySelectorAll('option')[slotIndex + 1].value;
  fireEvent.change(timeSelect, { target: { value: timeValue } });
  return { date: pickedDate, time: timeValue };
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    APPOINTMENTS_STORAGE_KEY,
    JSON.stringify({ version: 1, appointments: [], walkInPatients: [] }),
  );
  appointmentsApi.refresh();
});

afterEach(cleanup);

describe('ReceptionBookingPage phone validation and patient matching', () => {
  it('creates only one booking when submitted twice rapidly', async () => {
    renderPage();
    const { date, time } = await fillSchedule();
    fireEvent.change(screen.getByLabelText(/اسم المريض/), { target: { value: 'ضغط مزدوج' } });
    fireEvent.change(screen.getByLabelText(/رقم الهاتف/), { target: { value: '01077778888' } });
    const button = screen.getByRole('button', { name: 'تسجيل الحجز' });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(async () => {
      const rows = await appointmentsApi.list();
      expect(rows.filter((item) => item.date === date && item.time === time)).toHaveLength(1);
    });
  });

  it('rejects invalid phone formats and accepts valid Egyptian mobile formats', async () => {
    renderPage();
    await fillSchedule();
    fireEvent.change(screen.getByLabelText(/اسم المريض/), { target: { value: 'أحمد علي' } });

    const phoneInput = screen.getByLabelText(/رقم الهاتف/);
    expect(screen.getByText('مثال: 01012345678')).toBeInTheDocument();

    for (const badPhone of ['0223456789', '123456789', '+966501234567', '01012345abc']) {
      fireEvent.change(phoneInput, { target: { value: badPhone } });
      fireEvent.click(screen.getByRole('button', { name: 'تسجيل الحجز' }));
      expect(await screen.findByText('أدخل رقم موبايل مصري صحيح من 11 رقم')).toBeInTheDocument();
    }

    for (const goodPhone of ['01077777777', '+201012345678', '٠١٠١٢٣٤٥٦٧٨']) {
      fireEvent.change(phoneInput, { target: { value: goodPhone } });
      fireEvent.click(screen.getByRole('button', { name: 'تسجيل الحجز' }));
      await waitFor(() => {
        expect(screen.queryByText('أدخل رقم موبايل مصري صحيح من 11 رقم')).not.toBeInTheDocument();
      });
      if (screen.queryByTestId('created-patient-id')) break;
    }

    expect(await screen.findByTestId('created-patient-id')).not.toHaveTextContent('');
    expect(screen.getByTestId('created-path')).toHaveTextContent('/reception/archive?tab=upcoming');
  }, 20000);

  it('requires explicit confirmation for a single match, links same patient, creates different patient, and shows selector when two exist', async () => {
    const sharedPhone = '01044556677';
    const existing = await appointmentsApi.create({
      patientId: 'walkin',
      patientName: 'سعيد الأب',
      patientPhone: sharedPhone,
      doctorId: 'dr_2',
      date: localTomorrow(),
      time: '11:00',
    });

    // 0. Choosing "نفس المريض" links to the existing patient ID (use a separate day to avoid conflict)
    renderPage();
    await fillSchedule(0, 1);
    fireEvent.change(screen.getByLabelText(/اسم المريض/), { target: { value: 'سعيد الأب' } });
    const samePhoneInput = screen.getByLabelText(/رقم الهاتف/);
    fireEvent.change(samePhoneInput, { target: { value: sharedPhone } });
    fireEvent.blur(samePhoneInput);
    expect(await screen.findByText(/هذا الرقم مسجل باسم سعيد الأب/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تسجيل الحجز' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'نفس المريض' }));
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الحجز' }));
    expect(await screen.findByTestId('created-patient-id')).toHaveTextContent(existing.patientId);

    // 1. Single match with different name: blocks submit until user clicks one choice
    cleanup();
    renderPage();
    await fillSchedule(0);
    fireEvent.change(screen.getByLabelText(/اسم المريض/), { target: { value: 'يوسف الابن' } });
    const phoneInput = screen.getByLabelText(/رقم الهاتف/);
    fireEvent.change(phoneInput, { target: { value: '٠١٠٤٤٥٥٦٦٧٧' } });
    fireEvent.blur(phoneInput);

    expect(await screen.findByText(/هذا الرقم مسجل باسم سعيد الأب/)).toBeInTheDocument();
    expect(
      screen.getByText('تنبيه: الاسم المدخل مختلف عن اسم المريض المطابق بالهاتف.'),
    ).toBeInTheDocument();
    const submitButton = screen.getByRole('button', { name: 'تسجيل الحجز' });
    expect(submitButton).toBeDisabled();

    // Choosing "مريض مختلف، نفس الرقم" enables submit and creates a second patient
    fireEvent.click(screen.getByRole('button', { name: 'مريض مختلف، نفس الرقم' }));
    expect(submitButton).not.toBeDisabled();
    fireEvent.click(submitButton);

    const secondPatientId = (await screen.findByTestId('created-patient-id')).textContent;
    expect(secondPatientId).toBeTruthy();
    expect(secondPatientId).not.toBe(existing.patientId);

    // 2. With two patients sharing the phone, the dropdown list appears with "مريض جديد"
    cleanup();
    renderPage();
    await fillSchedule(1, 2);
    fireEvent.change(screen.getByLabelText(/اسم المريض/), { target: { value: 'سعيد الأب' } });
    const secondPhoneInput = screen.getByLabelText(/رقم الهاتف/);
    fireEvent.change(secondPhoneInput, { target: { value: '+201044556677' } });
    fireEvent.blur(secondPhoneInput);

    const matchSelect = await screen.findByLabelText('اختر المريض المطابق');
    const secondSubmit = screen.getByRole('button', { name: 'تسجيل الحجز' });
    expect(secondSubmit).toBeDisabled();
    expect(
      Array.from(matchSelect.querySelectorAll('option')).map((option) => option.textContent),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining('سعيد الأب'),
        expect.stringContaining('يوسف الابن'),
        'مريض جديد',
      ]),
    );

    fireEvent.change(matchSelect, { target: { value: existing.patientId } });
    expect(secondSubmit).not.toBeDisabled();
    fireEvent.click(secondSubmit);
    expect(await screen.findByTestId('created-patient-id')).toHaveTextContent(existing.patientId);
  }, 20000);
});
