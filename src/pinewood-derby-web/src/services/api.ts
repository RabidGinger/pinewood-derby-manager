import axios from 'axios';
import type {
  AuthResponse,
  EventResponse,
  EventDetailResponse,
  CarResponse,
  BracketResponse,
  BracketDetailResponse,
  HeatResponse,
  StandingResponse,
  LiveRaceStatusResponse,
  CreateEventRequest,
  CreateCarRequest,
  CreateBracketRequest,
  RecordResultRequest,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5062/api';

const api = axios.create({
  baseURL: API_BASE,
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }).then(r => r.data),
  register: (email: string, password: string, displayName: string) =>
    api.post<AuthResponse>('/auth/register', { email, password, displayName }).then(r => r.data),
};

// Events
export const eventsApi = {
  getAll: () => api.get<EventResponse[]>('/events').then(r => r.data),
  getById: (id: string) => api.get<EventDetailResponse>(`/events/${id}`).then(r => r.data),
  create: (data: CreateEventRequest) => api.post<EventResponse>('/events', data).then(r => r.data),
  update: (id: string, data: CreateEventRequest) => api.put<EventResponse>(`/events/${id}`, data).then(r => r.data),
  delete: (id: string) => api.delete(`/events/${id}`),
  regenerateShareCode: (id: string) => api.post<EventResponse>(`/events/${id}/regenerate-share-code`).then(r => r.data),
  seedTestData: () => api.post<EventResponse>('/events/seed-test-data').then(r => r.data),
};

// Cars
export const carsApi = {
  getAll: (eventId: string) => api.get<CarResponse[]>(`/events/${eventId}/cars`).then(r => r.data),
  getById: (eventId: string, id: string) => api.get<CarResponse>(`/events/${eventId}/cars/${id}`).then(r => r.data),
  create: (eventId: string, data: CreateCarRequest) => api.post<CarResponse>(`/events/${eventId}/cars`, data).then(r => r.data),
  update: (eventId: string, id: string, data: any) => api.put<CarResponse>(`/events/${eventId}/cars/${id}`, data).then(r => r.data),
  delete: (eventId: string, id: string) => api.delete(`/events/${eventId}/cars/${id}`),
  checkIn: (eventId: string, id: string) => api.post<CarResponse>(`/events/${eventId}/cars/${id}/check-in`).then(r => r.data),
  checkOut: (eventId: string, id: string) => api.post<CarResponse>(`/events/${eventId}/cars/${id}/check-out`).then(r => r.data),
};

// Brackets
export const bracketsApi = {
  getAll: (eventId: string) => api.get<BracketResponse[]>(`/events/${eventId}/brackets`).then(r => r.data),
  getById: (eventId: string, id: string) => api.get<BracketDetailResponse>(`/events/${eventId}/brackets/${id}`).then(r => r.data),
  create: (eventId: string, data: CreateBracketRequest) => api.post<BracketResponse>(`/events/${eventId}/brackets`, data).then(r => r.data),
  update: (eventId: string, id: string, data: CreateBracketRequest) => api.put<BracketResponse>(`/events/${eventId}/brackets/${id}`, data).then(r => r.data),
  delete: (eventId: string, id: string) => api.delete(`/events/${eventId}/brackets/${id}`),
  assignCars: (eventId: string, id: string, carIds: string[]) => api.post(`/events/${eventId}/brackets/${id}/cars`, { carIds }),
  generateHeats: (eventId: string, id: string) => api.post<HeatResponse[]>(`/events/${eventId}/brackets/${id}/generate-heats`).then(r => r.data),
  getStandings: (eventId: string, id: string) => api.get<StandingResponse[]>(`/events/${eventId}/brackets/${id}/standings`).then(r => r.data),
  eliminateCar: (eventId: string, bracketId: string, carId: string) => api.post(`/events/${eventId}/brackets/${bracketId}/cars/${carId}/eliminate`),
  reinstateCar: (eventId: string, bracketId: string, carId: string) => api.post(`/events/${eventId}/brackets/${bracketId}/cars/${carId}/reinstate`),
};

// Race Control
export const raceApi = {
  startHeat: (eventId: string, heatId: string) => api.post<HeatResponse>(`/events/${eventId}/race/heats/${heatId}/start`).then(r => r.data),
  completeHeat: (eventId: string, heatId: string) => api.post<HeatResponse>(`/events/${eventId}/race/heats/${heatId}/complete`).then(r => r.data),
  recordResults: (eventId: string, heatId: string, results: RecordResultRequest[]) =>
    api.post<HeatResponse>(`/events/${eventId}/race/heats/${heatId}/results`, { results }).then(r => r.data),
  resetHeat: (eventId: string, heatId: string) => api.post<HeatResponse>(`/events/${eventId}/race/heats/${heatId}/reset`).then(r => r.data),
  updateHeatLanes: (eventId: string, heatId: string, lanes: { laneNumber: number; carId: string | null }[]) =>
    api.put<HeatResponse>(`/events/${eventId}/race/heats/${heatId}/lanes`, { lanes }).then(r => r.data),
};

// Live (public, no auth)
export const liveApi = {
  getStatus: (shareCode: string) => api.get<LiveRaceStatusResponse>(`/live/${shareCode}`).then(r => r.data),
  getStandings: (shareCode: string, bracketId: string) => api.get<StandingResponse[]>(`/live/${shareCode}/standings/${bracketId}`).then(r => r.data),
  getBrackets: (shareCode: string) => api.get<BracketResponse[]>(`/live/${shareCode}/brackets`).then(r => r.data),
};

export default api;