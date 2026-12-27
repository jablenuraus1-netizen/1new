export function generateId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

export function saveConversation(conv: any, persist: boolean) {
  if (!persist) return;
  try {
    const raw = localStorage.getItem('evercare_ai_convs_v1');
    let list: any[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((c) => c.id === conv.id);
    if (idx >= 0) list[idx] = conv;
    else list = [conv, ...list];
    localStorage.setItem('evercare_ai_convs_v1', JSON.stringify(list.slice(0, 20)));
  } catch {}
}
