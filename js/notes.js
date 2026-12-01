import { CONFIG } from "./config.js";
import { state, on, emit, getTargetStudents } from "./state.js";

/**
 * Gets the current class note and teacher name from state.
 * @returns {{ teacher: string|null, note: string }}
 */
export function getCurrentClassNote() {
  const { students } = getTargetStudents();
  if (!students || students.length === 0) {
    return { teacher: null, note: "" };
  }
  // FIXED: Access the first element of the array
  const firstStudent = students;
  const teacher = state.selectedTeacher !== "None"
    ? state.selectedTeacher
    : (firstStudent.teacherName || null);
  const note = firstStudent.notes || "";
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

  /**
   * Renders the current class note based on the active/selected class.
   */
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
    editorEl.value = note;
  }

  /**
   * Switches from display view to interactive textarea editor mode.
   */
  function enterEditMode() {
    if (!currentTeacher) return;
    displayEl.classList.add("hidden");
    editorEl.classList.remove("hidden");
    editorEl.focus();
    editorEl.select();
  }

  /**
   * Saves the note in-memory and pushes the update to Google Sheets via Apps Script.
   */
  async function saveNote() {
    if (!currentTeacher) return;

    const newNote = editorEl.value.trim();

    // Revert view to display element
    displayEl.classList.remove("hidden");
    editorEl.classList.add("hidden");

    // Update in-memory state and refresh UI
    updateInMemoryNote(currentTeacher, newNote);
    renderNotes();

    // Persist to Google Spreadsheet via Web App endpoint
    const webAppUrl = CONFIG.notesWebAppUrl || CONFIG.webAppUrl;
    if (webAppUrl) {
      try {
        const queryParams = new URLSearchParams({
          action: "updateNote",
          teacher: currentTeacher,
          note: newNote
        });
        await fetch(`${webAppUrl}?${queryParams.toString()}`);
      } catch (err) {
        console.warn("Could not save note to Google Sheets:", err);
      }
    }
  }

  // --- Interaction Listeners ---
  displayEl.addEventListener("click", enterEditMode);
  editorEl.addEventListener("blur", saveNote);

  editorEl.addEventListener("keydown", (e) => {
    // ESC cancels edit mode without saving changes
    if (e.key === "Escape") {
      const { note } = getCurrentClassNote();
      editorEl.value = note;
      displayEl.classList.remove("hidden");
      editorEl.classList.add("hidden");
    }
  });

  // Re-render notes automatically on schedule/period/filter changes
  on("periodChanged", renderNotes);
  on("filterChanged", renderNotes);
  on("rosterLoaded", renderNotes);

  // Initial render on boot
  renderNotes();
}
