import { apiRequest, buildQueryString } from '@/api/client';

export interface PremierPlusQrPatientPayload {
  title?: string;
  first_name: string;
  last_name: string;
  full_name: string;
  age?: number;
  branch: string;
  date_of_birth: string;
  gender: string;
  phone: string;
  purpose: string;
  referral_source?: string;
}

export interface PremierPlusQrBookingPayload {
  patient: PremierPlusQrPatientPayload;
  partner?: PremierPlusQrPatientPayload | null;
  appointment: {
    appointment_date: string;
    start_time: string;
    reason: string;
  };
  website?: string;
}

export async function createPremierPlusQrBooking(payload: PremierPlusQrBookingPayload, idempotencyKey?: string) {
  const key = idempotencyKey || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return apiRequest<{
    data: {
      appointment: any;
      patient: any;
      partner: any | null;
      receipt_ref: string;
    };
  }>('/api/appointments/public/qr', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: JSON.stringify(payload),
  });
}

export async function getPremierPlusQrAvailability(branch: string, date: string) {
  const qs = buildQueryString({ branch, date });
  return apiRequest<{ data: { slots: Array<{ start_time: string; end_time: string }> } }>(
    `/api/appointments/public/availability${qs}`
  );
}
