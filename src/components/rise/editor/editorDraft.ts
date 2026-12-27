/**
 * editorDraft — crash/reload recovery for the Rise alarm editor.
 *
 * On Android the OS can kill and recreate the activity while the system photo
 * picker (wallpaper) is in the foreground — the web view then reloads and the
 * editor used to vanish with all of the user's edits. The draft is now written
 * to localStorage (survives a reload, unlike in-memory state) continuously
 * while the editor is open, and the Rise page re-opens the editor from a fresh
 * draft after a reload.
 */

const DRAFT_KEY = 'rise_alarm_editor_draft_v2';
/** Drafts older than this are ignored — never resurrect a day-old half-edit. */
const DRAFT_TTL_MS = 30 * 60 * 1000;

interface DraftEnvelope {
  alarm: unknown;
  updatedAt: number;
}

export function saveEditorDraft(alarm: unknown): void {
  try {
    const envelope: DraftEnvelope = { alarm, updatedAt: Date.now() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(envelope));
  } catch {
    /* storage full/blocked — recovery just won't be available */
  }
}

export function readEditorDraft(): { alarm: any; updatedAt: number } | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftEnvelope;
    if (!parsed?.alarm || typeof parsed.updatedAt !== 'number') return null;
    if (Date.now() - parsed.updatedAt > DRAFT_TTL_MS) {
      clearEditorDraft();
      return null;
    }
    return parsed as { alarm: any; updatedAt: number };
  } catch {
    return null;
  }
}

export function clearEditorDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
    // Legacy key from the earlier sessionStorage draft — clean it up too.
    sessionStorage.removeItem('rise_alarm_editor_draft');
  } catch {
    /* ignore */
  }
}
