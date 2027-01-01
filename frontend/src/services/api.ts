// Set VITE_API_BASE_URL (e.g. in frontend/.env.production) when the API is not on localhost:5000.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api/v1';

// Demo builds have no backend: demoApi.ts answers every request in the browser.
export const IS_DEMO = import.meta.env.VITE_DEMO === 'true';

export interface Appointment {
  _id: string;
  name: string;
  phone?: string;
  date: string;
  createdAt?: string;
  updatedAt?: string;
}

export class ApiError extends Error {
  status: number;
  field?: string; // form field the error refers to, when the backend says so

  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

export interface Slot {
  time: string; // 'HH:MM', shop local time
  start: string; // ISO instant
  available: boolean;
}

export interface DayAvailability {
  date: string; // 'YYYY-MM-DD'
  closed: boolean;
  reason: string | null; // holiday name or 'Κλειστά'
  slots: Slot[];
}

export interface AvailabilityResponse {
  slotMinutes: number;
  window: { first: string; last: string }; // bookable range for customers, 'YYYY-MM-DD'
  trial: boolean; // server in trial mode without sandbox keys: bookings need no payment
  days: DayAvailability[];
}

export interface BlockedDay {
  _id: string;
  date: string; // 'YYYY-MM-DD'
  reason?: string;
}

// Normally the slot is held and the customer must pay at `checkoutUrl` (Revolut) to confirm it.
// In trial mode the booking is confirmed straight away (`confirmed: true`, no checkout).
export type BookingResponse =
  | { bookingId: string; checkoutUrl: string; confirmed?: false }
  | { bookingId: string; confirmed: true; date: string };

export interface BookingStatusResponse {
  status: 'confirmed' | 'pending' | 'failed' | 'not_found';
  date?: string;
}

// Admin auth is HTTP Basic: the encoded credentials are kept in sessionStorage (cleared when the
// browser closes) and sent with every request.
const AUTH_KEY = 'adminAuth';

// base64 of UTF-8 bytes (btoa alone fails on non-Latin characters such as Greek).
const basicAuth = (username: string, password: string) => {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return 'Basic ' + btoa(String.fromCharCode(...bytes));
};

const readAuth = (): string | null => {
  try {
    return sessionStorage.getItem(AUTH_KEY);
  } catch {
    return null;
  }
};

class ApiService {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const auth = readAuth();
    if (IS_DEMO) {
      const { demoRequest } = await import('./demoApi');
      return (await demoRequest(endpoint, options, auth !== null)) as T;
    }

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(auth && { Authorization: auth }),
      ...options.headers,
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new ApiError(error.error || error.message || 'Request failed', response.status, error.field);
    }

    // DELETE returns 204 with no body.
    if (response.status === 204) return undefined as T;
    return response.json();
  }

  // Public endpoints
  async getAvailability(from: string, to: string): Promise<AvailabilityResponse> {
    return this.request<AvailabilityResponse>(`/availability?from=${from}&to=${to}`);
  }

  async createBooking(name: string, phone: string, start: string): Promise<BookingResponse> {
    return this.request<BookingResponse>('/bookings', {
      method: 'POST',
      body: JSON.stringify({ name, phone, start }),
    });
  }

  async getBookingStatus(bookingId: string): Promise<BookingStatusResponse> {
    return this.request<BookingStatusResponse>(`/bookings/${encodeURIComponent(bookingId)}`);
  }

  // Admin sign-in: checks the credentials against the server and keeps them for later requests.
  async login(username: string, password: string): Promise<void> {
    const auth = basicAuth(username, password);
    await this.request<{ username: string }>('/admin/session', { headers: { Authorization: auth } });
    sessionStorage.setItem(AUTH_KEY, IS_DEMO ? 'demo' : auth); // never keep what was typed into a demo
  }

  logout(): void {
    try {
      sessionStorage.removeItem(AUTH_KEY);
    } catch {
      // storage unavailable: nothing stored
    }
  }

  // True when credentials are stored; the server verifies them on every request (401 -> logout).
  isAuthenticated(): boolean {
    return readAuth() !== null;
  }

  // Appointment endpoints
  async getAppointments(): Promise<Appointment[]> {
    return this.request<Appointment[]>('/appointments');
  }

  async createAppointment(name: string, date: string): Promise<Appointment> {
    return this.request<Appointment>('/appointments', {
      method: 'POST',
      body: JSON.stringify({ name, date }),
    });
  }

  async updateAppointment(id: string, date: string): Promise<{ message: string; appointment: Appointment; statusCode: number }> {
    return this.request(`/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ date }),
    });
  }

  async deleteAppointment(id: string): Promise<void> {
    return this.request(`/appointments/${id}`, {
      method: 'DELETE',
    });
  }

  // Blocked days (admin)
  async getBlockedDays(): Promise<BlockedDay[]> {
    return this.request<BlockedDay[]>('/blocked-days');
  }

  async blockDay(date: string, reason: string): Promise<{ blockedDay: BlockedDay; appointmentsOnDay: number }> {
    return this.request('/blocked-days', {
      method: 'POST',
      body: JSON.stringify({ date, reason }),
    });
  }

  async unblockDay(date: string): Promise<void> {
    return this.request(`/blocked-days/${date}`, {
      method: 'DELETE',
    });
  }
}

export const apiService = new ApiService();


