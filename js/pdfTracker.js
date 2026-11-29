import { CONFIG } from "./config.js";

let cachedTemplateBytes = null;

const pad = (n) => String(n).padStart(2, "0");

async function getTemplateBytes() {
  if (cachedTemplateBytes) return cachedTemplateBytes;

  const res = await fetch(CONFIG.pdfTracker.templateUrl);
  if (!res.ok) {
    throw new Error(`Could not load ${CONFIG.pdfTracker.templateUrl} (HTTP ${res.status}).`);
  }
  cachedTemplateBytes = await res.arrayBuffer();
  return cachedTemplateBytes;
}

export async function preloadTrackerPdf() {
  try {
    await getTemplateBytes();
  } catch (err) {
    console.warn("PDF template preload skipped:", err.message);
  }
}

export async function generateStudentTrackerPdf(student) {
  if (!window.PDFLib) {
    throw new Error("PDFLib failed to load. Check your network connection.");
  }

  const { PDFDocument, rgb } = window.PDFLib;
  const templateBytes = await getTemplateBytes();
  const pdfDoc = await PDFDocument.load(templateBytes);
  const firstPage = pdfDoc.getPages()[0];
  const { height } = firstPage.getSize();

  const { schoolName, staffName, scale, fontSize, textPositions } = CONFIG.pdfTracker;

  const now = new Date();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const yyyy = now.getFullYear();
  const dateStr = `${mm}/${dd}/${yyyy}`;

  const h = now.getHours();
  const m = now.getMinutes();
  const ampm = h >= 12 ? "pm" : "am";
  const displayH = pad(h % 12 || 12);
  const timeStr = `${displayH}:${pad(m)} ${ampm}`;

  const firstName = student.studentPreferredName || student.studentName || "";
  const lastName = student.studentLastName || "";

  const texts = [
    schoolName,
    `${firstName} ${lastName}`.trim(),
    student.gradeLevel || "",
    staffName,
    dateStr,
    timeStr
  ];

  for (let i = 0; i < texts.length && i < textPositions.length; i++) {
    const [px, py] = textPositions[i];
    firstPage.drawText(String(texts[i]), {
      x: px / scale,
      y: height - py / scale - fontSize,
      size: fontSize,
      color: rgb(0, 0, 0)
    });
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const initF = firstName.charAt(0).toUpperCase() || "X";
  const initL = lastName.charAt(0).toUpperCase() || "X";
  const filename = `${initF}${initL}_${mm}_${dd}_${yyyy}_${displayH}_${pad(m)}_${ampm}.pdf`;

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}
