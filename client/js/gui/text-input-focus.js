// MinecraftJS extra: whether the open screen is taking typed text (a focused edit box, the chat line, an editable
// book). Touch devices then focus a hidden native input so the on-screen keyboard opens. Checked synchronously inside
// the tap that focused the box, which mobile browsers require before they show the keyboard.
const isTextBox = (o) => !!o && typeof o === 'object' && o.focused === true && typeof o.char === 'function' && 'cursor' in o
  && o.visible !== false && o.enabled !== false;

export function wantsTextInput(game) {
  const s = game?.screens?.current;
  if (!s) return false;
  if (s.isChatScreen) return true;
  if (s.editable === true && Array.isArray(s.pages)) return true; // BookEditScreen
  if (Array.isArray(s.fields) && s.fields.some(isTextBox)) return true;
  for (const v of Object.values(s)) {
    if (isTextBox(v)) return true;
    if (v && typeof v === 'object' && !Array.isArray(v) && v !== game && v.constructor !== Object) {
      for (const w of Object.values(v)) if (isTextBox(w)) return true; // e.g. the recipe book's search box
    }
  }
  return false;
}
