export interface OccupancyHistoryPoint {
  dateKey: string;
  dateLabel: string;
  shortDay: string;
  occupied: number;
  free: number;
  total: number;
  occupancyPercentage: number;
  isToday?: boolean;
}
