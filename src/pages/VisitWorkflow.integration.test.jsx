import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { APPOINTMENT_STATUS } from '../models/enums.js';
import {
  VISITS_STORAGE_KEY,
  clinicWorkflow,
  resetClinicWorkflowStore,
} from '../services/clinicWorkflow.js';
import { APPOINTMENTS_STORAGE_KEY, appointmentsApi } from '../services/mockApi.js';
import VisitDetailsPage from './VisitDetailsPage.jsx';
import MedicalRecordPage from './MedicalRecordPage.jsx';
import MyAppointmentsPage from './MyAppointmentsPage.jsx';

const authState = {
  user: { id: 'dr_1', name: 'د. أحمد الشريف', role: 'doctor' },
};

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: authState.user }),
}));
vi.mock('../hooks/useToast.js', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

function todayDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

async function seedInConsultationAppointment() {
  const appointment = await appointmentsApi.create({
    patientId: 'pt_1',
    patientName: 'مريض اختبار الكشف',
    patientPhone: '01011122233',
    doctorId: 'dr_1',
    date: todayDate(),
    time: '11:30',
  });
  await clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId);
  await clinicWorkflow.transitionAppointmentStatus(
    appointment.id,
    APPOINTMENT_STATUS.IN_CONSULTATION,
  );
  const visit = await clinicWorkflow.createVisit(
    {
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      visitDate: appointment.date,
      diagnoses: [],
      prescriptions: [],
      clinicalNotes: '',
    },
    appointment.doctorId,
  );
  return { appointment, visit };
}

function renderVisitDetails(appointmentId) {
  return render(
    <MemoryRouter initialEntries={[`/doctor/visits/${appointmentId}`]}>
      <Routes>
        <Route path="/doctor/visits/:appointmentId" element={<VisitDetailsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  resetClinicWorkflowStore();
  localStorage.setItem(
    APPOINTMENTS_STORAGE_KEY,
    JSON.stringify({ version: 1, appointments: [], walkInPatients: [] }),
  );
  appointmentsApi.refresh();
  authState.user = { id: 'dr_1', name: 'د. أحمد الشريف', role: 'doctor' };
});

afterEach(cleanup);

describe('visit consultation workflow integration', () => {
  it('validates diagnosis and medication in the service and shows errors near fields', async () => {
    const { appointment } = await seedInConsultationAppointment();
    renderVisitDetails(appointment.id);

    const diagnosisInput = await screen.findByLabelText('التشخيص');
    fireEvent.change(diagnosisInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ وإكمال الزيارة' }));

    const diagnosisError = await screen.findByText('يجب إدخال التشخيص قبل إكمال الزيارة');
    expect(diagnosisInput).toHaveAttribute('aria-invalid', 'true');
    expect(diagnosisInput.closest('label')).toContainElement(diagnosisError);
    expect((await appointmentsApi.getById(appointment.id)).status).toBe(
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );

    const medicationInput = screen.getByLabelText('الدواء');
    const doseInput = screen.getByLabelText('الجرعة');
    fireEvent.change(diagnosisInput, { target: { value: 'التهاب الحلق' } });
    fireEvent.change(medicationInput, { target: { value: '   ' } });
    fireEvent.change(doseInput, { target: { value: '500 ملغ' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ وإكمال الزيارة' }));

    const medicationError = await screen.findByText('يجب إدخال اسم الدواء لكل وصفة.');
    expect(medicationInput).toHaveAttribute('aria-invalid', 'true');
    expect(medicationInput.closest('label')).toContainElement(medicationError);
  }, 20000);

  it('saves and restores a draft without creating a completed visit', async () => {
    const { appointment } = await seedInConsultationAppointment();
    const firstRender = renderVisitDetails(appointment.id);

    fireEvent.change(await screen.findByLabelText('التشخيص'), { target: { value: 'صداع نصفي' } });
    fireEvent.change(screen.getByLabelText('الدواء'), { target: { value: 'إيبوبروفين' } });
    fireEvent.change(screen.getByLabelText('الجرعة'), { target: { value: '400 ملغ' } });
    fireEvent.change(screen.getByLabelText('ملاحظات سريرية'), {
      target: { value: 'متابعة خلال أسبوع' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ مسودة' }));

    await screen.findByText('تم حفظ المسودة.');
    expect((await appointmentsApi.getById(appointment.id)).status).toBe(
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );

    firstRender.unmount();
    resetClinicWorkflowStore();

    renderVisitDetails(appointment.id);
    await waitFor(() => {
      expect(screen.getByLabelText('التشخيص')).toHaveValue('صداع نصفي');
    });
    expect(screen.getByLabelText('الدواء')).toHaveValue('إيبوبروفين');
    expect(screen.getByLabelText('الجرعة')).toHaveValue('400 ملغ');
    expect(screen.getByLabelText('ملاحظات سريرية')).toHaveValue('متابعة خلال أسبوع');

    cleanup();
    authState.user = { id: 'pt_1', name: 'مريض اختبار الكشف', role: 'patient' };
    render(
      <MemoryRouter>
        <MedicalRecordPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('لا يوجد سجل زيارات.')).toBeInTheDocument();
    expect(screen.queryByText('صداع نصفي')).not.toBeInTheDocument();
  }, 20000);

  it('handles double click safely and shows completed visit details across all three views', async () => {
    const { appointment } = await seedInConsultationAppointment();
    renderVisitDetails(appointment.id);

    fireEvent.change(await screen.findByLabelText('التشخيص'), {
      target: { value: 'التهاب الجيوب الأنفية' },
    });
    fireEvent.change(screen.getByLabelText('الدواء'), { target: { value: 'أموكسيسيلين' } });
    fireEvent.change(screen.getByLabelText('الجرعة'), { target: { value: '500 ملغ مرتين يوميًا' } });
    fireEvent.change(screen.getByLabelText('ملاحظات سريرية'), {
      target: { value: 'الالتزام بالراحة وشرب السوائل' },
    });

    const completeButton = screen.getByRole('button', { name: 'حفظ وإكمال الزيارة' });
    fireEvent.click(completeButton);
    fireEvent.click(completeButton);

    await screen.findByText('تم حفظ الزيارة وإكمال الموعد بنجاح.');
    const summary = await screen.findByRole('region', { name: 'ملخص الكشف الطبي' });
    expect(within(summary).getByText('التهاب الجيوب الأنفية')).toBeInTheDocument();
    expect(within(summary).getByText('أموكسيسيلين — 500 ملغ مرتين يوميًا')).toBeInTheDocument();
    expect(within(summary).getByText('الالتزام بالراحة وشرب السوائل')).toBeInTheDocument();

    const stored = JSON.parse(localStorage.getItem(VISITS_STORAGE_KEY));
    expect(stored.visits).toHaveLength(1);
    expect(stored.visits[0].status).toBe('completed');

    cleanup();
    resetClinicWorkflowStore();
    authState.user = { id: 'pt_1', name: 'مريض اختبار الكشف', role: 'patient' };

    render(
      <MemoryRouter>
        <MedicalRecordPage />
      </MemoryRouter>,
    );
    const historySection = await screen.findByRole('region', { name: 'سجل الزيارات' });
    expect(await within(historySection).findByText('التهاب الجيوب الأنفية')).toBeInTheDocument();
    expect(
      within(historySection).getByText('أموكسيسيلين — 500 ملغ مرتين يوميًا'),
    ).toBeInTheDocument();
    expect(within(historySection).getByText('الالتزام بالراحة وشرب السوائل')).toBeInTheDocument();

    cleanup();
    render(
      <MemoryRouter>
        <MyAppointmentsPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'التفاصيل' }));
    const modalSummary = await screen.findByRole('region', { name: 'ملخص الزيارة' });
    expect(within(modalSummary).getByText('التهاب الجيوب الأنفية')).toBeInTheDocument();
    expect(within(modalSummary).getByText('أموكسيسيلين — 500 ملغ مرتين يوميًا')).toBeInTheDocument();
    expect(within(modalSummary).getByText('الالتزام بالراحة وشرب السوائل')).toBeInTheDocument();
  }, 20000);

  it('preserves secondary diagnoses and prescriptions when updating the first entry', async () => {
    const appointment = await appointmentsApi.create({
      patientId: 'pt_1',
      patientName: 'مريض اختبار الكشف',
      patientPhone: '01011122233',
      doctorId: 'dr_1',
      date: todayDate(),
      time: '11:30',
    });
    await clinicWorkflow.checkInAndQueue(appointment.id, appointment.patientId);
    await clinicWorkflow.transitionAppointmentStatus(
      appointment.id,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    );
    await clinicWorkflow.createVisit(
      {
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        visitDate: appointment.date,
        diagnoses: [
          { id: 'diag_1', name: 'تشخيص أول', code: 'J01' },
          { id: 'diag_2', name: 'تشخيص ثانٍ', code: 'R51' },
        ],
        prescriptions: [
          {
            id: 'rx_1',
            medication: 'دواء أول',
            dose: '250 ملغ',
            frequency: 'مرتين يوميًا',
            duration: '5 أيام',
            instructions: 'بعد الأكل',
          },
          {
            id: 'rx_2',
            medication: 'دواء ثانٍ',
            dose: '500 ملغ',
            frequency: 'مرة يوميًا',
            duration: '3 أيام',
            instructions: 'قبل النوم',
          },
        ],
        clinicalNotes: 'ملاحظة أولية',
      },
      appointment.doctorId,
    );

    renderVisitDetails(appointment.id);

    const diagnosisInput = await screen.findByLabelText('التشخيص');
    await waitFor(() => expect(diagnosisInput).toHaveValue('تشخيص أول'));
    fireEvent.change(diagnosisInput, { target: { value: 'تشخيص أول معدل' } });
    fireEvent.change(screen.getByLabelText('الجرعة'), { target: { value: '500 ملغ' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ مسودة' }));

    await screen.findByText('تم حفظ المسودة.');
    const stored = JSON.parse(localStorage.getItem(VISITS_STORAGE_KEY));
    expect(stored.visits[0].diagnoses).toEqual([
      { id: 'diag_1', name: 'تشخيص أول معدل', code: 'J01' },
      { id: 'diag_2', name: 'تشخيص ثانٍ', code: 'R51' },
    ]);
    expect(stored.visits[0].prescriptions).toEqual([
      {
        id: 'rx_1',
        medication: 'دواء أول',
        dose: '500 ملغ',
        frequency: 'مرتين يوميًا',
        duration: '5 أيام',
        instructions: 'بعد الأكل',
      },
      {
        id: 'rx_2',
        medication: 'دواء ثانٍ',
        dose: '500 ملغ',
        frequency: 'مرة يوميًا',
        duration: '3 أيام',
        instructions: 'قبل النوم',
      },
    ]);
  }, 20000);
});
