export type EventFormat = 'Points' | 'Elimination';
export type BracketStatus = 'Pending' | 'Active' | 'Completed';
export type HeatStatus = 'Upcoming' | 'Active' | 'Completed';

export interface EventResponse {
  id: string;
  name: string;
  date: string;
  location?: string;
  laneCount: number;
  format: EventFormat;
  laneRotation: boolean;
  checkInRequired: boolean;
  shareCode: string;
  createdAt: string;
  bracketCount: number;
  carCount: number;
}

export interface EventDetailResponse extends Omit<EventResponse, 'bracketCount' | 'carCount'> {
  brackets: BracketResponse[];
  cars: CarResponse[];
}

export interface CarResponse {
  id: string;
  eventId: string;
  carName: string;
  ownerName: string;
  carNumber: number;
  den?: string;
  pack?: string;
  weight?: number;
  photoUrl?: string;
  checkedIn: boolean;
  bracketNames: string[];
}

export interface BracketResponse {
  id: string;
  eventId: string;
  name: string;
  description?: string;
  rules?: string;
  formatOverride?: EventFormat;
  status: BracketStatus;
  sortOrder: number;
  carCount: number;
  heatCount: number;
}

export interface BracketDetailResponse extends Omit<BracketResponse, 'carCount' | 'heatCount'> {
  cars: CarResponse[];
  heats: HeatResponse[];
}

export interface HeatResponse {
  id: string;
  bracketId: string;
  heatNumber: number;
  roundNumber: number;
  status: HeatStatus;
  startedAt?: string;
  completedAt?: string;
  lanes: HeatLaneResponse[];
}

export interface HeatLaneResponse {
  id: string;
  laneNumber: number;
  carId?: string;
  carName?: string;
  ownerName?: string;
  carNumber?: number;
  finishTime?: number;
  placement?: number;
}

export interface StandingResponse {
  carId: string;
  carName: string;
  ownerName: string;
  carNumber: number;
  totalRaces: number;
  wins: number;
  averageTime?: number;
  bestTime?: number;
  totalPoints: number;
  rank: number;
  eliminated: boolean;
  eliminationOverridden: boolean;
}

export interface LiveRaceStatusResponse {
  event: EventResponse;
  currentBracketName?: string;
  currentHeat?: HeatResponse;
  nextHeat?: HeatResponse;
  allCars: CarHeatStatusResponse[];
}

export interface CarHeatStatusResponse {
  carId: string;
  carName: string;
  ownerName: string;
  carNumber: number;
  status: string;
  heatNumber?: number;
  laneNumber?: number;
  bracketName: string;
}

export interface AuthResponse {
  token: string;
  email: string;
  displayName: string;
  expiration: string;
}

// Request types
export interface CreateEventRequest {
  name: string;
  date: string;
  location?: string;
  laneCount: number;
  format: EventFormat;
  laneRotation: boolean;
  checkInRequired: boolean;
}

export interface CreateCarRequest {
  carName: string;
  ownerName: string;
  carNumber: number;
  den?: string;
  pack?: string;
  weight?: number;
  photoUrl?: string;
}

export interface CreateBracketRequest {
  name: string;
  description?: string;
  rules?: string;
  formatOverride?: EventFormat;
  sortOrder: number;
}

export interface RecordResultRequest {
  heatLaneId: string;
  finishTime?: number;
  placement?: number;
}