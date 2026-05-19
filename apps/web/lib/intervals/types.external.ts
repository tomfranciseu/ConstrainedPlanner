/** Narrow external shapes for Intervals.icu API responses (deserialize only). */

export interface IcuActivity {
  id: number | string;
  type?: string | null;
  sport_type?: string | null;
  start_date_local?: string | null;
  start_date?: string | null;
  moving_time?: number | null;
  elapsed_time?: number | null;
  distance?: number | null;
  icu_training_load?: number | null;
  training_load?: number | null;
  average_heartrate?: number | null;
  average_watts?: number | null;
  weighted_average_watts?: number | null;
  normalized_power?: number | null;
  average_speed?: number | null;
  icu_intensity?: number | null;
  name?: string | null;
}

export type IcuActivitiesResponse = IcuActivity[] | { activities?: IcuActivity[] };
