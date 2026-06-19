const API_BASE_URL = 'http://localhost:5000/api/v1';

export interface Appointment {
  _id: string;
  name: string;
  date: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  username: string;
  password: string;
}

class ApiService {
  private getAuthToken(): string | null {
    return localStorage.getItem('token');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = this.getAuthToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || error.message || 'Request failed');
    }

    return response.json();
  }

  // Auth endpoints
  async register(username: string, password: string): Promise<{ message: string; statusCode: number }> {
    return this.request('/users/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  async login(username: string, password: string): Promise<{ message: string; statusCode: number }> {
    const response = await this.request<{ message: string; statusCode: number }>('/users/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    
    // Extract token from message (format: "Welcome {username}! here is your token : {token} Expires in 1h !!")
    const tokenMatch = response.message.match(/token : ([^\s]+)/);
    if (tokenMatch) {
      localStorage.setItem('token', tokenMatch[1]);
    }
    
    return response;
  }

  logout(): void {
    localStorage.removeItem('token');
  }

  isAuthenticated(): boolean {
    return !!this.getAuthToken();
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
}

export const apiService = new ApiService();


