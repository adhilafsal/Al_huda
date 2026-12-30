import { useEffect } from 'react';
import { PageHeader } from '../../../components/layout';
import { Badge } from '../../../components/ui';
import { AdminAssistantPanel } from '../components/AdminAssistantPanel';
import { speakMonuGreeting, stopMonuSpeech } from '../utils/monuVoice';

export function AdminAssistantPage() {
  useEffect(() => {
    speakMonuGreeting();
    return () => stopMonuSpeech();
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Monu"
        subtitle="Your live analytics assistant for Classes 1–10, daily Juz, top reciters, and Khatms"
        actions={<Badge variant="gold">Admin Only · Live Data</Badge>}
      />
      <AdminAssistantPanel />
    </div>
  );
}
