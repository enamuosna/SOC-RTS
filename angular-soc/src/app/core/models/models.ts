export interface AlertDto {
  id: number;
  alertedAt: string;
  score: number;
  scoreIforest: number;
  scoreLof: number;
  severity: 'CRITIQUE' | 'MOYEN' | 'NORMAL' | 'UNKNOWN';
  explanation: string;
  probabilityPct: number;
  attackDetected: boolean;
  attackType?: string;
  acknowledged: boolean;
  srcIp: string;
  srcName: string;
  dstIp: string;
  dstName: string;
  protocol: string;
  port: number;
  vlanSrc: string;
  vlanDst: string;
  hour: number;
}

export interface StatsDto {
  totalEvents: number;
  totalAlerts: number;
  critiques: number;
  moyens: number;
  unacknowledged: number;
  sequences: number;
  mlStatus: string;
  baseline?: BaselineStats;
}

export interface BaselineStats {
  total_events: number;
  pct_cross_vlan: number;
  pct_night: number;
  nb_pairs: number;
}

export interface AttackSequence {
  id: number;
  detectedAt: string;
  attackerIp: string;
  targetIp: string;
  phases: string;
  maxScore: number;
  alertCount: number;
  resolved: boolean;
}

export interface NetworkEventDto {
  srcIp: string;
  srcName: string;
  dstIp: string;
  dstName: string;
  protocol: string;
  port: number;
  bytesSent: number;
  durationMs: number;
  vlanSrc: string;
  vlanDst: string;
  hour: number;
  isAttack?: boolean;
  attackType?: string;
}

export interface ScorePoint {
  time: string;
  score: number;
  isAttack: boolean;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}
