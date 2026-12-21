import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext.jsx';
import { medicalRecordsApi } from '../services/medicalRecords.js';
import MedicalRecordPage from './MedicalRecordPage.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'pt_record_test', name: 'مريض الاختبار', phone: '01012345678' } }),
}));
vi.mock('../services/clinicWorkflow.js', () => ({
  clinicWorkflow: { getVisitsByPatientId: vi.fn().mockResolvedValue([]) },
}));
vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { list: vi.fn().mockResolvedValue([]) },
}));

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(cleanup);

function renderMedicalRecordPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <MedicalRecordPage />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('MedicalRecordPage save feedback', () => {
  it('shows a success toast using useToast().toast after saving a medical record', async () => {
    renderMedicalRecordPage();

    fireEvent.click(await screen.findByRole('button', { name: 'إنشاء ملفي الطبي' }));
    fireEvent.change(screen.getByLabelText('تاريخ الميلاد'), { target: { value: '1995-05-10' } });
    fireEvent.change(screen.getByLabelText('الجنس'), { target: { value: 'ذكر' } });
    fireEvent.change(screen.getByLabelText('فصيلة الدم'), { target: { value: 'O+' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الملف' }));

    expect(await screen.findByText('اكتمل الملف الطبي وتم حفظه.')).toBeInTheDocument();
  });

  it('shows save errors visibly when saving the medical record fails', async () => {
    vi.spyOn(medicalRecordsApi, 'save').mockRejectedValueOnce(
      new Error('تعذّر حفظ الملف الطبي في هذا المتصفح.'),
    );
    renderMedicalRecordPage();

    fireEvent.click(await screen.findByRole('button', { name: 'إنشاء ملفي الطبي' }));
    fireEvent.click(screen.getByRole('button', { name: 'حفظ كمسودة' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('تعذّر حفظ الملف الطبي في هذا المتصفح.');
    });
  });
});
