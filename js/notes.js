import { CONFIG } from "./config.js";
import { state, on, emit, getTargetStudents } from "./state.js";

// Tracks optimistic edits while Google Sheets clears and writes new values
const pendingNotes = new Map();

/**
 * Gets the current class note and teacher name from state.
 * @returns {{ teacher: string|null, note: string }}
 */
export function getCurrentClassNote() {
  const { students } = getTargetStudents();
  if (!students || students.length === 0) {
    return { teacher: null, note: "" };
  }

  const firstStudent = students[0];
  const teacher = state.selectedTeacher !== "None"
    ? state.selectedTeacher
    : (firstStudent.teacherName || null);

  // 1. Prioritize pending local edits while backend is syncing
  if (teacher && pendingNotes.has(teacher)) {
    return { teacher, note: pendingNotes.get(teacher) };
  }

  // 2. Find any student row for this teacher that contains Column N text
  const studentWithNote = students.find(
    (s) => s.notes && String(s.notes).trim().length > 0
  );
  const note = studentWithNote ? String(studentWithNote.notes) : "";

  return { teacher, note };
}

/**
 * Updates the in-memory note for all students belonging to the specified teacher.
 * @param {string} teacherName
 * @param {string} newNote
 */
export function updateInMemoryNote(teacherName, newNote) {
  if (!teacherName || !state.allStudents) return;
  state.allStudents.forEach((s) => {
    if (s.teacherName === teacherName) {
      s.notes = newNote;
    }
  });
  emit("notesUpdated", { teacher: teacherName, note: newNote });
}

/**
 * Initializes the Class Notes widget logic and event listeners.
 */
export function initNotes() {
  const labelEl = document.getElementById("notes-class-label");
  const displayEl = document.getElementById("notes-display");
  const editorEl = document.getElementById("notes-editor");

  if (!labelEl || !displayEl || !editorEl) {
    console.warn("Class Notes widget elements not found in DOM.");
    return;
  }

  let currentTeacher = null;

  function renderNotes() {
    const { teacher, note } = getCurrentClassNote();
    currentTeacher = teacher;

    if (!teacher) {
      labelEl.textContent = "NO CLASS SELECTED";
      displayEl.innerHTML = `<span class="dim">Select a class to view or edit notes...</span>`;
      editorEl.value = "";
      return;
    }

    labelEl.textContent = teacher.toUpperCase();
    if (note && note.trim().length > 0) {
      displayEl.textContent = note;
    } else {
      displayEl.innerHTML = `<span class="dim">(Click to add note for ${teacher}...)</span>`;
    }

    // Do not overwrite active typing if the user is currently focused in the editor
    if (document.activeElement !== editorEl) {
      editorEl.value = note;
    }
  }

  function enterEditMode() {
    if (!currentTeacher) return;
    displayEl.classList.add("hidden");
    editorEl.classList.remove("hidden");
    editorEl.focus();
    editorEl.select();
  }

  async function saveNote() {
    if (!currentTeacher) return;

    const targetTeacher = currentTeacher;
    const newNote = editorEl.value.trim();

    // Lock in the optimistic edit immediately so background reloads don't wipe it
    pendingNotes.set(targetTeacher, newNote);

    displayEl.classList.remove("hidden");
    editorEl.classList.add("hidden");

    updateInMemoryNote(targetTeacher, newNote);
    renderNotes();

    const webAppUrl = CONFIG.notesWebAppUrl || CONFIG.webAppUrl;
    if (webAppUrl) {
      try {
        const queryParams = new URLSearchParams({
          action: "updateNote",
          teacher: targetTeacher,
          note: newNote
        });
        const response = await fetch(`${webAppUrl}?${queryParams.toString()}`);
        const result = await response.json();

        // Once the backend confirms the write, re-sync memory and release the lock
        if (result.status === "success" && pendingNotes.get(targetTeacher) === newNote) {
          updateInMemoryNote(targetTeacher, newNote);
          pendingNotes.delete(targetTeacher);
        }
      } catch (err) {
        console.warn("Could not save note to Google Sheets:", err);
      }
    }
  }

  displayEl.addEventListener("click", enterEditMode);
  editorEl.addEventListener("blur", saveNote);

  editorEl.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const { note } = getCurrentClassNote();
      editorEl.value = note;
      displayEl.classList.remove("hidden");
      editorEl.classList.add("hidden");
    }
  });

  on("periodChanged", renderNotes);
  on("filterChanged", renderNotes);
  on("rosterLoaded", () => {
    // Re-apply any pending local edits onto the newly fetched student objects
    pendingNotes.forEach((note, teacher) => {
      updateInMemoryNote(teacher, note);
    });
    renderNotes();
  });

  renderNotes();
}
