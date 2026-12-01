import { CONFIG } from "./config.js";

const listeners = new Map();

export const state = {
  allStudents: [],
  scheduleMap: {},
  selectedSchedule: "All",
  selectedGrade: "All",
  selectedTeacher: "None",
  selectedDataField: "None",
  activePeriod: null,
  percent: 100
};

export function on(event, callback) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(callback);
}

export function emit(event, payload) {
  listeners.get(event)?.forEach((cb) => cb(payload));
}

export function setPercent(nextValue) {
  const clamped = Math.max(0, Math.min(100, nextValue));
  if (clamped !== state.percent) {
    state.percent = clamped;
    emit("percentChanged", state.percent);
  }
}

export function to24Hour(h) {
  return h < 8 ? h + 12 : h;
}

export function getActivePeriod(nowDate = new Date()) {
  const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  const list = CONFIG.halfSchedules.includes(state.selectedSchedule)
    ? CONFIG.halfPeriods
    : CONFIG.periods;

  return (
    list.find((p) => {
      const start = to24Hour(p.startH) * 60 + p.startM;
      const end = to24Hour(p.endH) * 60 + p.endM;
      return nowMins >= start && nowMins < end;
    }) || null
  );
}

export function getTargetStudents() {
  if (state.selectedTeacher !== "None") {
    return {
      header: `STUDENTS (${state.selectedTeacher})`,
      students: state.allStudents.filter((s) => s.teacherName === state.selectedTeacher)
    };
  }

  const period = state.activePeriod;
  if (!period) {
    return { header: "STUDENT", students: [] };
  }

  const periodIdxStr = String(period.index);
  const schedMap = state.scheduleMap[state.selectedSchedule];
  const mappedTeacher =
    state.selectedSchedule !== "All" && schedMap
      ? schedMap[periodIdxStr] || schedMap[period.name]
      : null;

  if (mappedTeacher) {
    const teacherNames = mappedTeacher.split(" or ");
    return {
      header: `CURRENT CLASS (${mappedTeacher})`,
      students: state.allStudents.filter((s) => teacherNames.includes(s.teacherName))
    };
  }

  const isHalf = CONFIG.halfSchedules.includes(state.selectedSchedule);
  const matching = state.allStudents.filter((s) => {
    const matchSched =
      state.selectedSchedule === "All" ||
      (isHalf ? s.halfSchedule === state.selectedSchedule : s.schedule === state.selectedSchedule);
    const matchPeriod = isHalf
      ? s.halfPeriod === periodIdxStr || s.halfPeriod === period.name
      : s.period === periodIdxStr || s.period === period.name;
    return matchSched && matchPeriod;
  });

  return {
    header: `CURRENT CLASSES (${period.name})`,
    students: matching
  };
}

/**
 * Gets the current class note and teacher name from state based on selected teacher or active class.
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
