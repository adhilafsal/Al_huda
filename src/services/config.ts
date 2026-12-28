export type DataProviderMode = 'local' | 'supabase';

export const SERVICE_CONFIG: {
  provider: DataProviderMode;
  appName: string;
  institutionName: string;
  storagePrefix: string;
} = {
  provider: 'local',
  appName: 'Ramadan Quran Tracker',
  institutionName: 'Darul Hasanath',
  storagePrefix: 'rqt_v1_',
};
