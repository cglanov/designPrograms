export const CONFIG = {
  // Google Apps Script Web App Endpoint (for notes and incrementEarned)
  webAppUrl: "https://script.google.com/macros/s/AKfycbwoqJGE84WpyEfYwfbNtVYLM0RBjwle7ydXxqMStJ79083GfHj2xKhjhwsp2PqTStf6/exec",
  notesWebAppUrl: "https://script.google.com/macros/s/AKfycbwoqJGE84WpyEfYwfbNtVYLM0RBjwle7ydXxqMStJ79083GfHj2xKhjhwsp2PqTStf6/exec",

  // Original DESIGN DASHBOARD Google Sheet for sidebar links
  programSheetId: "1tnzfWk4ywTxh6VATfDt1LI2Ksgl8benu5vJ4K7JJFIM",
  get programGvizUrl() {
    return `https://docs.google.com/spreadsheets/d/${this.programSheetId}/gviz/tq?tqx=out:json`;
  },

  // 2026 Database Google Sheet ('masterList' tab)
  rosterSheetId: "1_D06bA-n2N5HMlgQ7N0D_kzaRzy434jnvfm4u2Dkl7E",
  rosterTabName: "masterList",
  get classesCsvUrl() {
    const tab = encodeURIComponent(this.rosterTabName);
    return `https://docs.google.com/spreadsheets/d/${this.rosterSheetId}/gviz/tq?tqx=out:csv&sheet=${tab}`;
  },

    // Master Schedule tab configuration
  masterScheduleTabName: "master schedule",
  get masterScheduleCsvUrl() {
    const tab = encodeURIComponent(this.masterScheduleTabName);
    return `https://docs.google.com/spreadsheets/d/${this.rosterSheetId}/gviz/tq?tqx=out:csv&sheet=${tab}`;
  },

  // Click-to-download student behavior PDF settings
  pdfTracker: {
    templateUrl: "./tracker.pdf",
    schoolName: "Aerospace Elementary",
    staffName: "Mr. Glanovsky",
    scale: 1.5,
    fontSize: 12,
    textPositions: [
      ,
      ,
      ,
      ,
      ,
      ,
      
    ]
  },

  // Change to "./audio/" if you move mp3 files into a subfolder
  audioBasePath: "./sounds/",
  bellFile: "not5.mp3",
  ifClipCount: 29, // if0.mp3 .. if28.mp3
  ifLabels: ["lineup", "center", "seat", "rug", "get_iPad", "return_iPad"],

  tracker: {
    adjustUnit: 2,
    deductPerSecond: 0.6,
    defaultGraceSeconds: 10
  },

  schedules: ["All", "1", "2", "3", "4", "5", "6", "A", "B", "C", "D", "E", "F"],
  halfSchedules: ["A", "B", "C", "D", "E", "F"],
  grades: ["All", "pK", "K", "1", "2", "3", "4", "5"],

  periods: [
    { startH: 8,  startM: 55, endH: 9,  endM: 30, name: "PREP",      index: 0 },
    { startH: 9,  startM: 35, endH: 10, endM: 15, name: "PreK1",     index: 1 },
    { startH: 10, startM: 20, endH: 11, endM: 0,  name: "PreK2/4th", index: 2 },
    { startH: 11, startM: 5,  endH: 11, endM: 45, name: "5th",       index: 3 },
    { startH: 11, startM: 50, endH: 12, endM: 30, name: "1st",       index: 4 },
    { startH: 12, startM: 35, endH: 1,  endM: 15, name: "2nd",       index: 5 },
    { startH: 1,  startM: 20, endH: 2,  endM: 0,  name: "K",         index: 6 },
    { startH: 2,  startM: 5,  endH: 2,  endM: 45, name: "3rd",       index: 7 }
  ],

  halfPeriods: [
    { startH: 9,  startM: 0,  endH: 9,  endM: 30, name: "2nd or 4th", index: 0 },
    { startH: 9,  startM: 32, endH: 10, endM: 2,  name: "1st or 5th", index: 1 },
    { startH: 10, startM: 4,  endH: 10, endM: 34, name: "K",          index: 2 },
    { startH: 10, startM: 36, endH: 11, endM: 6,  name: "preK",       index: 3 },
    { startH: 11, startM: 8,  endH: 11, endM: 38, name: "2nd & 3rd",  index: 4 }
  ]
};
