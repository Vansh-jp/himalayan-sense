import type { RiskLevel } from '../utils/riskHelpers';

export interface Alert {
  id: string;
  zone_id?: string | null;
  zone?: {
    id: string;
    name: string;
    district: string;
  } | null;
  title: string;
  message: string;
  risk_level: RiskLevel;
  channel: string;
  status: string;
  created_at: string;
  expires_at?: string | null;
}

export interface AlertSubscribePayload {
  email?: string;
  phone?: string;
  zone_ids?: string[];
  channels?: string[];
}
