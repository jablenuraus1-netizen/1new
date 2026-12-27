import { AiAction, AiConversation, AiMessage, AiQueryResult, AiSettings } from './aiTypes';

export async function processAiQuery({
  query,
}: {
  query: string;
  conversationHistory: AiMessage[];
  currentRoute: string;
  userRoles: string[];
  settings: AiSettings;
}): Promise<AiQueryResult> {
  const q = query.toLowerCase();
  let content = `I have received your query regarding "${query}". As your Evercare Hospital Operating System Assistant, I am here to assist with patient records, emergency workflows, department schedules, and system navigation.`;
  const suggestedActions: AiAction[] = [];

  if (q.includes('patient') || q.includes('rogi')) {
    content = 'You can manage patient admissions, demographics, and clinical history in the Patient Directory.';
    suggestedActions.push({ label: 'Open Patients', actionType: 'navigate', target: '/patients' });
  } else if (q.includes('appointment') || q.includes('schedule')) {
    content = 'Manage OPD schedules, doctor calendars, and patient bookings in the Appointments module.';
    suggestedActions.push({ label: 'View Appointments', actionType: 'navigate', target: '/appointments' });
  } else if (q.includes('emergency') || q.includes('triage') || q.includes('er')) {
    content = 'Emergency trauma cases and live acuity triage queues are accessible via the Emergency Center.';
    suggestedActions.push({ label: 'Open Emergency Triage', actionType: 'navigate', target: '/emergency' });
  } else if (q.includes('bed') || q.includes('ward') || q.includes('icu')) {
    content = 'Monitor real-time bed availability and ward occupancy across all hospital floors.';
    suggestedActions.push({ label: 'View Wards & Census', actionType: 'navigate', target: '/wards' });
  }

  return {
    content,
    engineUsed: 'knowledge',
    suggestedActions,
  };
}
