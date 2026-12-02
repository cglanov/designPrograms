import { CONFIG } from "./config.js";
import { state, emit, on, getTargetStudents } from "./state.js";
import { generateStudentTrackerPdf } from "./pdfTracker.js";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows;
}

function populateSelect(selectEl, items, formatLabel = (v) => v) {
  selectEl.replaceChildren();
  items.forEach((val) => {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = formatLabel(val);
    selectEl.appendChild(opt);
  });
}

function compareStudentsByFirstName(a, b) {
  const firstA = (a.studentPreferredName || a.studentName || "").trim();
  const firstB = (b.studentPreferredName || b.studentName || "").trim();
  const cmpFirst = firstA.localeCompare(firstB, undefined, { sensitivity: "base" });
  if (cmpFirst !== 0) return cmpFirst;

  const lastA = (a.studentLastName || "").trim();
  const lastB = (b.studentLastName || "").trim();
  return lastA.localeCompare(lastB, undefined, { sensitivity: "base" });
}

export async function initRoster({ setStatus, showError }) {
  const scheduleSel = document.getElementById("filter-schedule");
  const gradeSel = document.getElementById("filter-grade");
  const teacherSel = document.getElementById("filter-teacher");
  const dataSel = document.getElementById("filter-data");
  const todayBtn = document.getElementById("roster-today-btn");
  const tableWrapEl = document.getElementById("roster-table-wrap");
  const colNameEl = document.getElementById("roster-col-name");
  const colDataEl = document.getElementById("roster-col-data");
  const tbodyEl = document.getElementById("roster-tbody");
  const countEl = document.getElementById("roster-count");

  let currentStudentCount = 0;

  populateSelect(scheduleSel, CONFIG.schedules, (s) => (s === "All" ? "All" : `DAY ${s}`));
  populateSelect(gradeSel, CONFIG.grades);

  function fitRosterToHeight() {
    if (currentStudentCount <= 0) {
      tableWrapEl.style.removeProperty("--roster-row-py");
      tableWrapEl.style.removeProperty("--roster-font-size");
      return;
    }

    const availableHeight = tableWrapEl.getBoundingClientRect().height;
    if (!availableHeight) return;

    const theadEl = tableWrapEl.querySelector("thead");
    const headerHeight = theadEl ? theadEl.getBoundingClientRect().height : 22;
    const bodySpace = Math.max(36, availableHeight - headerHeight - 2);
    const slotHeight = bodySpace / currentStudentCount;

    const py = Math.max(0, Math.floor((slotHeight - 1) * 0.14));
    const availableTextHeight = Math.max(7, slotHeight - 1 - py * 2);
    const fontPx = Math.max(7.5, Number((availableTextHeight * 0.78).toFixed(1)));

    tableWrapEl.style.setProperty("--roster-row-py", `${py}px`);
    tableWrapEl.style.setProperty("--roster-font-size", `${fontPx}px`);
  }

  function updateTeacherOptions() {
    const validTeachers = new Set();
    for (const s of state.allStudents) {
      const matchSchedule =
        state.selectedSchedule === "All" ||
        s.schedule === state.selectedSchedule ||
        s.halfSchedule === state.selectedSchedule;
      const matchGrade =
        state.selectedGrade === "All" || s.gradeLevel === state.selectedGrade;
      if (matchSchedule && matchGrade) validTeachers.add(s.teacherName);
    }

    const sorted = ["None", ...Array.from(validTeachers).sort()];
    populateSelect(teacherSel, sorted, (t) => (t === "None" ? "Auto / Select Teacher" : t));
    state.selectedTeacher = "None";
    teacherSel.value = "None";
  }

  function renderTable() {
    const { header, students: rawStudents } = getTargetStudents();
    const students = [...rawStudents].sort(compareStudentsByFirstName);
    currentStudentCount = students.length;
    colNameEl.textContent = header;
    countEl.textContent = `${students.length} STUDENT${students.length === 1 ? "" : "S"}`;

    const showData = state.selectedDataField !== "None";
    colDataEl.classList.toggle("hidden", !showData);
    if (showData) {
      colDataEl.textContent = dataSel.options[dataSel.selectedIndex].text.toUpperCase();
    }

    tbodyEl.replaceChildren();
    if (students.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = showData ? 2 : 1;
      td.className = "dim";
      td.textContent = "No students match the current schedule/teacher.";
      tr.appendChild(td);
      tbodyEl.appendChild(tr);
      fitRosterToHeight();
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const student of students) {
      const tr = document.createElement("tr");

      const nameTd = document.createElement("td");
      const lastInit = student.studentLastName ? `${student.studentLastName[0]}.` : "";
      const displayName = `${student.studentPreferredName || student.studentName} ${lastInit}`.trim();

      const nameBtn = document.createElement("button");
      nameBtn.type = "button";
      nameBtn.className = "student-pdf-btn";
      nameBtn.title = `Download tracker PDF for ${displayName}`;
      nameBtn.innerHTML = `<span>${displayName}</span><span class="pdf-tag">PDF</span>`;

      nameBtn.addEventListener("click", async () => {
        try {
          setStatus(`GENERATING PDF FOR ${displayName.toUpperCase()}...`);
          const filename = await generateStudentTrackerPdf(student);
          setStatus(`DOWNLOADED ${filename}`);
        } catch (err) {
          showError(`PDF generation failed: ${err.message}`);
        }
      });

      nameTd.appendChild(nameBtn);
      tr.appendChild(nameTd);

      if (showData) {
        const dataTd = document.createElement("td");
        const val = student[state.selectedDataField] || "--";

        if (state.selectedDataField === "password" && val !== "--") {
          dataTd.className = "pwd-cell";
          dataTd.textContent = "••••••";
          dataTd.title = "Hover or click to reveal password";

          let lockedOpen = false;
          dataTd.addEventListener("mouseenter", () => {
            dataTd.textContent = val;
            dataTd.classList.add("revealed");
          });
          dataTd.addEventListener("mouseleave", () => {
            if (!lockedOpen) {
              dataTd.textContent = "••••••";
              dataTd.classList.remove("revealed");
            }
          });
          dataTd.addEventListener("click", () => {
            lockedOpen = !lockedOpen;
            dataTd.textContent = lockedOpen ? val : "••••••";
            dataTd.classList.toggle("revealed", lockedOpen);
          });
        } else {
          dataTd.textContent = val;
        }
        tr.appendChild(dataTd);
      }

      fragment.appendChild(tr);
    }
    tbodyEl.appendChild(fragment);
    fitRosterToHeight();
  }

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => fitRosterToHeight());
    observer.observe(tableWrapEl);
  } else {
    window.addEventListener("resize", fitRosterToHeight);
  }

  // Handler for TODAY button click
  if (todayBtn) {
    todayBtn.addEventListener("click", () => {
      if (state.todaySchedule && state.selectedSchedule !== state.todaySchedule) {
        state.selectedSchedule = state.todaySchedule;
        scheduleSel.value = state.todaySchedule;
        updateTeacherOptions();
        renderTable();
        emit("filterChanged");
      }
    });
  }

  scheduleSel.addEventListener("change", () => {
    state.selectedSchedule = scheduleSel.value;
    updateTeacherOptions();
    renderTable();
    emit("filterChanged");
  });

  gradeSel.addEventListener("change", () => {
    state.selectedGrade = gradeSel.value;
    updateTeacherOptions();
    renderTable();
    emit("filterChanged");
  });

  teacherSel.addEventListener("change", () => {
    state.selectedTeacher = teacherSel.value;
    renderTable();
    emit("filterChanged");
  });

  dataSel.addEventListener("change", () => {
    state.selectedDataField = dataSel.value;
    renderTable();
  });

  on("periodChanged", renderTable);

  try {
    // 1. Fetch both Roster and Master Schedule CSVs concurrently
    const [resRoster, resSchedule] = await Promise.all([
      fetch(CONFIG.classesCsvUrl),
      fetch(CONFIG.masterScheduleCsvUrl).catch(() => null)
    ]);

    if (!resRoster.ok) throw new Error(`HTTP ${resRoster.status} fetching class roster CSV.`);
    const csvText = await resRoster.text();
    const rows = parseCsv(csvText);

    // 2. Parse Master Schedule for today's date match
    if (resSchedule && resSchedule.ok) {
      const schedCsvText = await resSchedule.text();
      const schedRows = parseCsv(schedCsvText);
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentDate = now.getDate();

      for (const r of schedRows) {
        if (!Array.isArray(r) || r.length < 6) continue;
        const dateCell = String(r[3] ?? "").trim();  // Column D (Index 3 - Date)
        const schedCell = String(r[5] ?? "").trim(); // Column F (Index 5 - Schedule Type)

        const parts = dateCell.split("/");
        if (parts.length >= 2) {
          const rowMonth = parseInt(parts[0], 10);
          const rowDate = parseInt(parts[1], 10);

          if (rowMonth === currentMonth && rowDate === currentDate) {
            if (CONFIG.schedules.includes(schedCell)) {
              state.todaySchedule = schedCell;
              state.selectedSchedule = schedCell;
              scheduleSel.value = schedCell;
              break;
            }
          }
        }
      }
    }

    // 3. Process student rows
    const students = [];
    const scheduleMap = {};

    for (const r of rows) {
      if (!Array.isArray(r)) continue;
      const cell = (idx) => String(r[idx] ?? "").trim();

      const studentName = cell(0);
      const teacherName = cell(3);
      if (!studentName || !teacherName) continue;
      if (studentName.toLowerCase() === "name" || studentName.toLowerCase() === "studentname") {
        continue;
      }

      const entry = {
        studentName,
        studentLastName: cell(1),
        studentPreferredName: cell(2) || studentName,
        teacherName,
        gradeLevel: cell(4),
        schedule: cell(5),
        period: cell(6),
        computerSeat: cell(7),
        password: cell(8),
        classUnitsRaw: cell(9),
        halfSchedule: cell(11),
        halfPeriod: cell(12),
        notes: cell(13) // Column N (index 13)
      };
      students.push(entry);

      if (entry.schedule && entry.period) {
        if (!scheduleMap[entry.schedule]) scheduleMap[entry.schedule] = {};
        const existingReg = scheduleMap[entry.schedule][entry.period];
        if (existingReg) {
          if (!existingReg.includes(entry.teacherName)) {
            scheduleMap[entry.schedule][entry.period] = `${existingReg} or ${entry.teacherName}`;
          }
        } else {
          scheduleMap[entry.schedule][entry.period] = entry.teacherName;
        }
      }

      if (entry.halfSchedule && entry.halfPeriod) {
        if (!scheduleMap[entry.halfSchedule]) scheduleMap[entry.halfSchedule] = {};
        const existingHalf = scheduleMap[entry.halfSchedule][entry.halfPeriod];
        if (existingHalf) {
          if (!existingHalf.includes(entry.teacherName)) {
            scheduleMap[entry.halfSchedule][entry.halfPeriod] = `${existingHalf} or ${entry.teacherName}`;
          }
        } else {
          scheduleMap[entry.halfSchedule][entry.halfPeriod] = entry.teacherName;
        }
      }
    }

    state.allStudents = students;
    state.scheduleMap = scheduleMap;

    if (students.length === 0) {
      showError(
        `Connected to "${CONFIG.rosterTabName}", but 0 rows had both Column A (Name) and Column D (Teacher).`
      );
    }

    updateTeacherOptions();
    renderTable();
    emit("rosterLoaded");
  } catch (err) {
    showError(`Roster load error: ${err.message}`);
  }
}
```[cite: 3]
