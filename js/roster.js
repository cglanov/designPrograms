import { CONFIG } from "./config.js";
import { state, emit, on, getTargetStudents } from "./state.js";
import { generateStudentTrackerPdf } from "./pdfTracker.js";

// Lightweight RFC-4180 CSV parser (handles quoted commas safely)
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

export async function initRoster({ setStatus, showError }) {
  const scheduleSel = document.getElementById("filter-schedule");
  const gradeSel = document.getElementById("filter-grade");
  const teacherSel = document.getElementById("filter-teacher");
  const dataSel = document.getElementById("filter-data");
  const tableWrapEl = document.getElementById("roster-table-wrap");
  const countEl = document.getElementById("roster-count");

  populateSelect(scheduleSel, CONFIG.schedules, (s) => (s === "All" ? "All" : `DAY ${s}`));
  populateSelect(gradeSel, CONFIG.grades);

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

  function buildStudentRow(student, showData) {
    const tr = document.createElement("tr");

    const nameTd = document.createElement("td");
    const lastInit = student.studentLastName ? `${student.studentLastName[0]}.` : "";
    const displayName = `${student.studentPreferredName || student.studentName} ${lastInit}`.trim();

    const nameBtn = document.createElement("button");
    nameBtn.type = "button";
    nameBtn.className = "student-pdf-btn";
    nameBtn.title = `Download tracker PDF for ${displayName}`;
    nameBtn.innerHTML = `<span>${displayName}</span><span class="pdf-tag">[PDF]</span>`;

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

    return tr;
  }

  function createRosterTable(headerText, dataHeaderText, showData, chunk) {
    const table = document.createElement("table");
    table.className = "roster-table";

    const thead = document.createElement("thead");
    const headTr = document.createElement("tr");

    const thName = document.createElement("th");
    thName.textContent = headerText;
    headTr.appendChild(thName);

    if (showData) {
      const thData = document.createElement("th");
      thData.textContent = dataHeaderText;
      headTr.appendChild(thData);
    }

    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const student of chunk) {
      tbody.appendChild(buildStudentRow(student, showData));
    }
    table.appendChild(tbody);

    return table;
  }

  function renderTable() {
    const { header, students } = getTargetStudents();
    countEl.textContent = `${students.length} STUDENT${students.length === 1 ? "" : "S"}`;

    const showData = state.selectedDataField !== "None";
    const dataHeaderText = showData
      ? dataSel.options[dataSel.selectedIndex].text.toUpperCase()
      : "";

    tableWrapEl.replaceChildren();

    if (students.length === 0) {
      const table = document.createElement("table");
      table.className = "roster-table";
      table.innerHTML = `
        <thead>
          <tr><th>${header}</th></tr>
        </thead>
        <tbody>
          <tr><td class="dim">No students match the current schedule/teacher.</td></tr>
        </tbody>
      `;
      tableWrapEl.appendChild(table);
      return;
    }

    // Calculate how many rows fit vertically without scrolling; split into
    // side-by-side columns automatically if the class is taller than the box.
    const availableHeight = tableWrapEl.clientHeight || 520;
    const headerAllowance = 28;
    const baseRowHeight = 25;
    const maxSingleColRows = Math.max(1, Math.floor((availableHeight - headerAllowance) / baseRowHeight));

    let numCols = 1;
    if (students.length > maxSingleColRows) {
      numCols = Math.min(3, Math.ceil(students.length / maxSingleColRows));
    }

    const rowsPerCol = Math.ceil(students.length / numCols);
    const targetRowHeight = Math.floor((availableHeight - headerAllowance) / rowsPerCol);

    if (targetRowHeight < baseRowHeight) {
      const py = Math.max(1, Math.floor((targetRowHeight - 15) / 2));
      const fontPx = Math.max(11, Math.min(13.5, targetRowHeight - 7));
      tableWrapEl.style.setProperty("--roster-row-py", `${py}px`);
      tableWrapEl.style.setProperty("--roster-font-size", `${fontPx}px`);
    } else {
      tableWrapEl.style.removeProperty("--roster-row-py");
      tableWrapEl.style.removeProperty("--roster-font-size");
    }

    const fragment = document.createDocumentFragment();
    for (let c = 0; c < numCols; c++) {
      const start = c * rowsPerCol;
      const chunk = students.slice(start, start + rowsPerCol);
      if (chunk.length === 0) continue;
      const colHeader = c === 0 ? header : "STUDENT";
      fragment.appendChild(createRosterTable(colHeader, dataHeaderText, showData, chunk));
    }
    tableWrapEl.appendChild(fragment);
  }

  let resizeRaf = null;
  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => renderTable());
  });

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
    const res = await fetch(CONFIG.classesCsvUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching class roster CSV.`);
    const csvText = await res.text();
    const rows = parseCsv(csvText);

    const students = [];
    const scheduleMap = {};

    for (const r of rows) {
      const studentName = (r[0] || "").trim();
      const teacherName = (r[3] || "").trim();
      if (!studentName || !teacherName) continue;
      if (studentName.toLowerCase() === "name" || studentName.toLowerCase() === "studentname") {
        continue;
      }

      const entry = {
        studentName,
        studentLastName: (r[1] || "").trim(),
        studentPreferredName: (r[2] || studentName).trim(),
        teacherName,
        gradeLevel: (r[4] || "").trim(),
        schedule: (r[5] || "").trim(),
        period: (r[6] || "").trim(),
        computerSeat: (r[7] || "").trim(),
        password: (r[8] || "").trim(),
        classUnitsRaw: (r[9] || "").trim(),
        halfSchedule: (r[11] || "").trim(),
        halfPeriod: (r[12] || "").trim()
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
