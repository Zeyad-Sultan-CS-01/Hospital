import { APPOINTMENT_STATUS } from '../models/enums.js';

function isValidVisitDate(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return false;
  const date = new Date(`${value}T00:00:00`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === Number(value.slice(0, 4)) &&
    date.getMonth() + 1 === Number(value.slice(5, 7)) &&
    date.getDate() === Number(value.slice(8, 10))
  );
}

export function buildDoctorPatientSummaries(appointments, visits, today, doctorId) {
  const patientMap = new Map();
  const completedByAppointment = new Map();

  appointments.forEach((appointment) => {
    if (appointment.date !== today || appointment.status === APPOINTMENT_STATUS.CANCELLED) return;
    if (doctorId && appointment.doctorId !== doctorId) return;
    if (!patientMap.has(appointment.patientId)) {
      patientMap.set(appointment.patientId, {
        id: appointment.patientId,
        name: appointment.patientName,
        phone: appointment.patientPhone,
        visits: 0,
        lastVisitDate: '',
        lastVisitId: appointment.id,
      });
    }
  });

  visits.forEach((visit) => {
    if (visit.status !== 'completed' || !isValidVisitDate(visit.visitDate, today)) return;
    if (doctorId && visit.doctorId !== doctorId) return;
    if (!patientMap.has(visit.patientId)) return;
    const key = visit.appointmentId || `visit:${visit.id}`;
    completedByAppointment.set(key, {
      patientId: visit.patientId,
      visitDate: visit.visitDate,
      appointmentId: visit.appointmentId || visit.id,
    });
  });

  appointments.forEach((appointment) => {
    if (
      appointment.status !== APPOINTMENT_STATUS.COMPLETED ||
      !isValidVisitDate(appointment.date, today)
    ) {
      return;
    }
    if (doctorId && appointment.doctorId !== doctorId) return;
    if (!patientMap.has(appointment.patientId)) return;
    if (completedByAppointment.has(appointment.id)) return;
    completedByAppointment.set(appointment.id, {
      patientId: appointment.patientId,
      visitDate: appointment.date,
      appointmentId: appointment.id,
    });
  });

  completedByAppointment.forEach((entry) => {
    const patient = patientMap.get(entry.patientId);
    if (!patient) return;
    patient.visits += 1;
    if (!patient.lastVisitDate || entry.visitDate > patient.lastVisitDate) {
      patient.lastVisitDate = entry.visitDate;
      patient.lastVisitId = entry.appointmentId;
    }
  });

  return Array.from(patientMap.values()).sort((left, right) =>
    (right.lastVisitDate || '').localeCompare(left.lastVisitDate || ''),
  );
}
