export type SpeedSource = 'local' | 'psi';

export type SpeedReport = {
  score: number;
  lcp: number;
  measured: string;
  source: SpeedSource;
  url: string;
};
