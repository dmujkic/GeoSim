export interface Issue {
  level: 'error' | 'warning';
  message: string;
  file?: string;
  eventId?: string;
}
