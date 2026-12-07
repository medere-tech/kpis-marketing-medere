/**
 * Médéré — Marketing Board v2
 * Dépendances CodeSandbox:
 * - npm install recharts
 * - npm install firebase
 */
import { useState, useEffect, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Dot,
} from "recharts";
import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, onValue, off } from "firebase/database";

/* ═══════════════════════════════════════════════════════════════
   FIREBASE CONFIGURATION
═══════════════════════════════════════════════════════════════ */
// Configuration Firebase (remplacer avec vos propres clés)
// Instructions de setup dans FIREBASE-SETUP.md
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "YOUR_API_KEY",
  authDomain:
    process.env.REACT_APP_FIREBASE_AUTH_DOMAIN ||
    "YOUR_PROJECT.firebaseapp.com",
  databaseURL:
    process.env.REACT_APP_FIREBASE_DATABASE_URL ||
    "https://YOUR_PROJECT.firebaseio.com",
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || "YOUR_PROJECT_ID",
  storageBucket:
    process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "YOUR_PROJECT.appspot.com",
  messagingSenderId:
    process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "YOUR_SENDER_ID",
  appId: process.env.REACT_APP_FIREBASE_APP_ID || "YOUR_APP_ID",
};

// Initialiser Firebase
let app;
let database;
try {
  app = initializeApp(firebaseConfig);
  database = getDatabase(app);
} catch (error) {
  console.error("Firebase initialization error:", error);
}

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════════════════════ */
const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=DM+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap";

/* ── Role-based Access Control ── */
const ROLES = {
  VIEWER: "viewer",
  EDITOR: "editor",
};

// PIN stored as environment variable (default: "medere2025")
// In CodeSandbox: Add secret REACT_APP_EDITOR_PIN in Settings > Secrets
const EDITOR_PIN = process.env.REACT_APP_EDITOR_PIN || "medere2025";

const METRIC_CONFIG = {
  visits: {
    label: "Visites",
    key: "visits",
    format: (v) => fmtNum(v),
    color: "#151310",
    refKey: "targetVisits",
  },
  conversionRate: {
    label: "Conversion",
    key: "conversionRate",
    format: (v) => `${parseFloat(v).toFixed(1)}%`,
    color: "#374151",
    refKey: "targetConversion",
  },
  avgOpenRate: {
    label: "Ouvertures email",
    key: "avgOpenRate",
    format: (v) => `${parseFloat(v).toFixed(1)}%`,
    color: "#6B7280",
    refKey: "targetOpenRate",
  },
  avgClickRate: {
    label: "Clics email",
    key: "avgClickRate",
    format: (v) => `${parseFloat(v).toFixed(1)}%`,
    color: "#9CA3AF",
    refKey: null,
  },
  leads: {
    label: "Leads",
    key: "leads",
    format: (v) => fmtNum(v),
    color: "#1D4ED8",
    refKey: "targetLeads",
  },
};

const PERIOD_OPTIONS = [
  { id: "3m", label: "3 mois", count: 3 },
  { id: "6m", label: "6 mois", count: 6 },
  { id: "1y", label: "1 an", count: 12 },
  { id: "all", label: "Tout", count: Infinity },
];

/* ═══════════════════════════════════════════════════════════════
   CSV IMPORT UTILITIES
═══════════════════════════════════════════════════════════════ */

// Parse French number format (1.234,56 → 1234.56 or "1,23%" → 1.23)
const parseFrenchNumber = (str) => {
  if (!str || str === "") return null;
  // Remove quotes, spaces, and % sign
  const cleaned = String(str)
    .trim()
    .replace(/"/g, "")
    .replace(/\s/g, "")
    .replace(/%/g, "")
    .replace(/\./g, "") // Remove thousand separators (dots)
    .replace(/,/g, "."); // Replace decimal comma with dot
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
};

// Parse percentage (remove % sign and convert)
const parsePercent = (str) => {
  if (!str || str === "") return null;
  // parseFrenchNumber already handles % removal
  return parseFrenchNumber(str);
};

// Detect CSV separator (comma or semicolon)
const detectSeparator = (text) => {
  const firstLine = text.split("\n")[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  return semicolonCount > commaCount ? ";" : ",";
};

// Simple CSV parser (handles quotes and commas/semicolons)
const parseCSV = (text) => {
  const separator = detectSeparator(text);
  const lines = text.trim().split("\n");
  const rows = [];

  for (const line of lines) {
    const row = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === separator && !inQuotes) {
        row.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    row.push(current.trim());
    rows.push(row);
  }
  return rows;
};

// Extract month data from parsed CSV rows
const extractMonthDataFromCSV = (rows) => {
  // Find key rows by looking for specific markers
  let monthName = "";
  let visits = null,
    sessions = null,
    conversionRate = null,
    leads = null;
  let targetVisits = null,
    targetConversion = null,
    targetOpenRate = null,
    targetLeads = null;
  let campaigns = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const firstCol = (row[0] || "").toLowerCase().trim();

    // Extract month name (row with "nom du mois")
    if (firstCol.includes("nom du mois") && row[1]) {
      monthName = row[1].trim();
    }

    // Extract visits
    if (
      firstCol.includes("visites totales") ||
      firstCol.includes("visites total")
    ) {
      visits = parseFrenchNumber(row[1]);
      targetVisits = parseFrenchNumber(row[2]);
    }

    // Extract sessions (nouveaux utilisateurs)
    if (
      firstCol.includes("nouveaux utilisateurs") ||
      firstCol.includes("nouveau utilisateur")
    ) {
      sessions = parseFrenchNumber(row[1]);
    }

    // Extract conversion rate (handle both "1,23%" and "1,23" formats)
    if (firstCol.includes("taux de conversion")) {
      conversionRate = parsePercent(row[1]);
      targetConversion = parseFrenchNumber(row[2]);
    }

    // Extract leads
    if (
      firstCol.includes("leads marketing") ||
      firstCol.includes("lead marketing")
    ) {
      leads = parseFrenchNumber(row[1]);
      targetLeads = parseFrenchNumber(row[2]);
    }

    // Extract campaigns (look for campaign section header)
    // Header format: "Campagne,Envois,Ouvertures (%),Clics (%)" or similar
    if (
      firstCol.includes("campagne") &&
      row[1] &&
      row[1].toLowerCase().includes("envoi")
    ) {
      // This is the campaign header row, process following rows
      for (let j = i + 1; j < rows.length; j++) {
        const campRow = rows[j];
        const campName = (campRow[0] || "").trim();

        // Stop if we hit another section or empty name
        if (
          !campName ||
          campName.toLowerCase().includes("note éditoriale") ||
          campName.toLowerCase().includes("note editoriale")
        )
          break;

        campaigns.push({
          id: newId(),
          name: campName,
          sent: parseFrenchNumber(campRow[8]) || 0,  // Colonne 8: Emails délivrés/remis
          openRate: parsePercent(campRow[5]) || 0,   // Colonne 5: Ouvertures (%)
          clickRate: parsePercent(campRow[3]) || 0,  // Colonne 3: Clics (%)
          forms: 0, // Pas de colonne formulaires dans le CSV - défaut à 0
        });
      }
      break; // Stop after processing campaigns
    }
  }

  return {
    label: monthName || "Mois importé",
    visits: visits || 0,
    sessions: sessions || 0,
    conversionRate: conversionRate || 0,
    leads: leads || 0,
    targetVisits: targetVisits || "",
    targetConversion: targetConversion || "",
    targetOpenRate: targetOpenRate || "",
    targetLeads: targetLeads || "",
    note: "",
    campaigns: campaigns,
  };
};

/* ═══════════════════════════════════════════════════════════════
   SVG ICONS
═══════════════════════════════════════════════════════════════ */
const Ico = {
  Globe: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  Users: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  Trending: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  ),
  Mail: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  ),
  ArrowUp: () => (
    <svg
      width="9"
      height="9"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="19" x2="12" y2="5" />
      <polyline points="5 12 12 5 19 12" />
    </svg>
  ),
  ArrowDown: () => (
    <svg
      width="9"
      height="9"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <polyline points="19 12 12 19 5 12" />
    </svg>
  ),
  Download: () => (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  Plus: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  Trash: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14H6L5 6" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
      <path d="M9 6V4h6v2" />
    </svg>
  ),
  Edit: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Check: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  ChevronLeft: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="15 18 9 12 15 6" />
    </svg>
  ),
  Star: () => (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="none"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  ),
  Chart: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  Target: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  ),
  Zap: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  ),
  FileText: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  ),
  Copy: () => (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  LineChart: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  ),
  UserPlus: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" y1="8" x2="19" y2="14" />
      <line x1="22" y1="11" x2="16" y2="11" />
    </svg>
  ),
  Upload: () => (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  ),
  X: () => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Lock: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  ),
  Unlock: () => (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </svg>
  ),
  Eye: () => (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   SAMPLE DATA
═══════════════════════════════════════════════════════════════ */
const INITIAL_DATA = [
  {
    id: "2024-09",
    label: "Septembre 2024",
    visits: 10200,
    sessions: 8100,
    conversionRate: 2.8,
    leads: 142,
    targetVisits: 11000,
    targetConversion: 3.0,
    targetOpenRate: 22,
    targetLeads: 160,
    note: "",
    campaigns: [
      {
        id: "c0a",
        name: "Rentrée formation DPC",
        sent: 3200,
        openRate: 26.4,
        clickRate: 4.1,
      },
    ],
  },
  {
    id: "2024-10",
    label: "Octobre 2024",
    visits: 11800,
    sessions: 9300,
    conversionRate: 3.1,
    leads: 187,
    targetVisits: 12000,
    targetConversion: 3.0,
    targetOpenRate: 22,
    targetLeads: 180,
    note: "",
    campaigns: [
      {
        id: "c0b",
        name: "Newsletter #10 – Webinaire",
        sent: 3500,
        openRate: 23.7,
        clickRate: 3.9,
      },
      {
        id: "c0c",
        name: "Campagne DPC Automne",
        sent: 1900,
        openRate: 29.5,
        clickRate: 5.3,
      },
    ],
  },
  {
    id: "2024-11",
    label: "Novembre 2024",
    visits: 13100,
    sessions: 10400,
    conversionRate: 3.4,
    leads: 231,
    targetVisits: 13000,
    targetConversion: 3.2,
    targetOpenRate: 23,
    targetLeads: 200,
    note: "Pic de trafic lié au Black Friday sur les formations premium.",
    campaigns: [
      {
        id: "c0d",
        name: "Newsletter #11 – Offres Black Friday",
        sent: 4100,
        openRate: 27.8,
        clickRate: 5.8,
      },
      {
        id: "c0e",
        name: "Relance DPC Novembre",
        sent: 2200,
        openRate: 32.1,
        clickRate: 6.2,
      },
    ],
  },
  {
    id: "2024-12",
    label: "Décembre 2024",
    visits: 12450,
    sessions: 9800,
    conversionRate: 3.2,
    leads: 198,
    targetVisits: 13000,
    targetConversion: 3.2,
    targetOpenRate: 23,
    targetLeads: 210,
    note: "Légère baisse attendue en fin d'année, équipes en congé.",
    campaigns: [
      {
        id: "c1",
        name: "Newsletter #12 – Bilan annuel",
        sent: 4200,
        openRate: 24.5,
        clickRate: 3.8,
      },
      {
        id: "c2",
        name: "Relance formation DPC – Décembre",
        sent: 1800,
        openRate: 31.2,
        clickRate: 5.1,
      },
      {
        id: "c3",
        name: "Offre fin d'année",
        sent: 2600,
        openRate: 19.8,
        clickRate: 2.4,
      },
    ],
  },
  {
    id: "2025-01",
    label: "Janvier 2025",
    visits: 11200,
    sessions: 8900,
    conversionRate: 2.9,
    leads: 163,
    targetVisits: 13000,
    targetConversion: 3.2,
    targetOpenRate: 23,
    targetLeads: 210,
    note: "Reprise progressive post-fêtes, activité en remontée mi-janvier.",
    campaigns: [
      {
        id: "c4",
        name: "Newsletter #1 – Bonne année",
        sent: 3800,
        openRate: 22.1,
        clickRate: 3.2,
      },
      {
        id: "c5",
        name: "Campagne formation DPC – Janvier",
        sent: 2100,
        openRate: 28.7,
        clickRate: 4.5,
      },
    ],
  },
];

/* ═══════════════════════════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════════════════════════ */
const fmtNum = (n) =>
  new Intl.NumberFormat("fr-FR").format(Math.round(Number(n) || 0));

const fmtPct = (n, dec = 1) => `${parseFloat(n || 0).toFixed(dec)}%`;

const calcDelta = (curr, prev) =>
  prev && prev !== 0 ? ((curr - prev) / prev) * 100 : null;

const getBest = (camps) =>
  camps && camps.length > 0
    ? [...camps].sort((a, b) => b.openRate - a.openRate)[0]
    : null;

const avgOpen = (camps) => {
  if (!camps || camps.length === 0) return 0;
  const totalSent = camps.reduce((s, c) => s + (Number(c.sent) || 0), 0);
  if (totalSent === 0) return 0;
  const totalOpens = camps.reduce((s, c) => {
    const sent = Number(c.sent) || 0;
    const rate = Number(c.openRate) || 0;
    return s + (sent * rate / 100);
  }, 0);
  return (totalOpens / totalSent) * 100;
};

const avgClick = (camps) => {
  if (!camps || camps.length === 0) return 0;
  const totalSent = camps.reduce((s, c) => s + (Number(c.sent) || 0), 0);
  if (totalSent === 0) return 0;
  const totalClicks = camps.reduce((s, c) => {
    const sent = Number(c.sent) || 0;
    const rate = Number(c.clickRate) || 0;
    return s + (sent * rate / 100);
  }, 0);
  return (totalClicks / totalSent) * 100;
};

const newId = () => `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const makeEmptyForm = () => ({
  label: "",
  visits: "",
  sessions: "",
  conversionRate: "",
  leads: "",
  targetVisits: "",
  targetConversion: "",
  targetOpenRate: "",
  targetLeads: "",
  note: "",
  campaigns: [],
});

const makeEmptyCampaign = () => ({
  id: newId(),
  name: "",
  sent: "",
  openRate: "",
  clickRate: "",
});

/* ── Email Type Detection & Aggregation ── */
const getCampaignType = (campaignName) => {
  const nameLower = campaignName.toLowerCase();
  if (nameLower.includes('newsletter')) return 'Newsletter';
  return 'Marketing';
};

const aggregateCampaignsByType = (campaigns) => {
  const groups = { Newsletter: [], Marketing: [] };
  
  campaigns.forEach(camp => {
    const type = getCampaignType(camp.name);
    groups[type].push(camp);
  });
  
  const aggregate = (type) => {
    const camps = groups[type];
    if (camps.length === 0) return null;
    
    const totalSent = camps.reduce((sum, c) => sum + (Number(c.sent) || 0), 0);
    const totalOpens = camps.reduce((sum, c) => sum + ((Number(c.sent) || 0) * (Number(c.openRate) || 0) / 100), 0);
    const totalClicks = camps.reduce((sum, c) => sum + ((Number(c.sent) || 0) * (Number(c.clickRate) || 0) / 100), 0);
    const totalForms = camps.reduce((sum, c) => sum + (Number(c.forms) || 0), 0);
    
    return {
      count: camps.length,
      totalSent,
      openRate: totalSent > 0 ? (totalOpens / totalSent) * 100 : 0,
      totalOpens: Math.round(totalOpens),
      clickRate: totalSent > 0 ? (totalClicks / totalSent) * 100 : 0,
      totalClicks: Math.round(totalClicks),
      totalForms
    };
  };
  
  return {
    Newsletter: aggregate('Newsletter'),
    Marketing: aggregate('Marketing')
  };
};

const shortLabel = (label) => {
  const parts = label.trim().split(" ");
  if (parts.length >= 2) {
    return `${parts[0].slice(0, 3)} ${parts[1].slice(2)}`;
  }
  return label.slice(0, 6);
};

/* ── Health Score ── */
const calcHealthScore = (cur, prev) => {
  let traffic = 0,
    conversion = 0,
    email = 0,
    leads = 0;

  // Traffic (0–25): target-based or trend-based
  if (cur.targetVisits && Number(cur.targetVisits) > 0) {
    const ratio = cur.visits / Number(cur.targetVisits);
    traffic = Math.min(25, Math.round(ratio * 25));
  } else if (prev) {
    const d = calcDelta(cur.visits, prev.visits);
    traffic = d > 10 ? 25 : d > 0 ? 20 : d > -10 ? 12 : 4;
  } else {
    traffic = 15;
  }

  // Conversion (0–25): target or 3.0% benchmark
  const cvRef = Number(cur.targetConversion) || 3.0;
  conversion = Math.min(25, Math.round((cur.conversionRate / cvRef) * 25));

  // Email engagement (0–25): target or 22% open rate benchmark
  const openRef = Number(cur.targetOpenRate) || 22;
  const open = avgOpen(cur.campaigns);
  email =
    cur.campaigns.length > 0
      ? Math.min(25, Math.round((open / openRef) * 25))
      : 12;

  // Leads (0–25): target-based or trend-based
  const leadsVal = Number(cur.leads) || 0;
  if (cur.targetLeads && Number(cur.targetLeads) > 0) {
    const ratio = leadsVal / Number(cur.targetLeads);
    leads = Math.min(25, Math.round(ratio * 25));
  } else if (prev && Number(prev.leads) > 0) {
    const d = calcDelta(leadsVal, Number(prev.leads));
    leads = d > 10 ? 25 : d > 0 ? 19 : d > -10 ? 11 : 4;
  } else {
    leads = leadsVal > 0 ? 15 : 0;
  }

  const total = Math.min(
    100,
    Math.max(0, traffic + conversion + email + leads)
  );
  return { total, traffic, conversion, email, leads };
};

/* ── Chart data ── */
const getChartData = (months, period) => {
  const opt = PERIOD_OPTIONS.find((p) => p.id === period) || PERIOD_OPTIONS[3];
  const sliced = opt.count === Infinity ? months : months.slice(-opt.count);
  return sliced.map((m) => ({
    label: shortLabel(m.label),
    fullLabel: m.label,
    visits: m.visits,
    conversionRate: m.conversionRate,
    avgOpenRate: parseFloat(avgOpen(m.campaigns).toFixed(2)),
    avgClickRate: parseFloat(avgClick(m.campaigns).toFixed(2)),
    leads: Number(m.leads) || 0,
    targetVisits: Number(m.targetVisits) || null,
    targetConversion: Number(m.targetConversion) || null,
    targetOpenRate: Number(m.targetOpenRate) || null,
    targetLeads: Number(m.targetLeads) || null,
  }));
};

/* ── Auto Synthesis ── */
const genSynthesis = (cur, prev) => {
  if (!cur) return "";
  const dv = prev ? calcDelta(cur.visits, prev.visits) : null;
  const dc = prev ? calcDelta(cur.conversionRate, prev.conversionRate) : null;
  const dl =
    prev && Number(prev.leads) > 0
      ? calcDelta(Number(cur.leads), Number(prev.leads))
      : null;
  const open = avgOpen(cur.campaigns);
  const best = getBest(cur.campaigns);

  const trend = (d) => {
    if (d === null) return "";
    const abs = Math.abs(d).toFixed(1);
    return d > 0
      ? `, en hausse de ${abs}% vs mois précédent`
      : `, en baisse de ${abs}% vs mois précédent`;
  };

  let text = `En ${cur.label}, le site Médéré a enregistré ${fmtNum(
    cur.visits
  )} visites${trend(dv)}. `;
  text += `Le taux de conversion s'établit à ${fmtPct(cur.conversionRate)}${
    dc !== null ? ` (${dc > 0 ? "+" : ""}${dc.toFixed(1)}% vs N-1)` : ""
  }. `;

  if (Number(cur.leads) > 0) {
    text += `${fmtNum(cur.leads)} leads marketing ont été générés${trend(
      dl
    )}. `;
  }

  if (cur.campaigns.length > 0) {
    text += `${cur.campaigns.length} campagne${
      cur.campaigns.length > 1 ? "s" : ""
    } email ${
      cur.campaigns.length > 1 ? "ont été envoyées" : "a été envoyée"
    }, avec un taux d'ouverture moyen de ${fmtPct(open)}. `;
    if (best) {
      text += `La meilleure performance revient à « ${
        best.name
      } » avec ${fmtPct(best.openRate)} d'ouvertures et ${fmtPct(
        best.clickRate
      )} de clics.`;
    }
  } else {
    text += "Aucune campagne email ce mois.";
  }

  return text;
};

/* ── Score status ── */
const scoreStatus = (score) => {
  if (score >= 75)
    return {
      label: "Bonne dynamique",
      color: "#166534",
      bg: "#F0FDF4",
      border: "#BBF7D0",
    };
  if (score >= 50)
    return {
      label: "À surveiller",
      color: "#92400E",
      bg: "#FFFBEB",
      border: "#FDE68A",
    };
  return {
    label: "En difficulté",
    color: "#991B1B",
    bg: "#FEF2F2",
    border: "#FECACA",
  };
};

/* ═══════════════════════════════════════════════════════════════
   GLOBAL CSS - Style CSS variables and utility classes for consistent styling across the app.
═══════════════════════════════════════════════════════════════ */
const GLOBAL_CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:       #F5F4F1;
    --surface:  #FFFFFF;
    --border:   #E2E0DB;
    --border-s: #EDECEA;
    --text:     #151310;
    --text-2:   #6A6762;
    --text-3:   #A9A7A3;
    --radius:   7px;
    --ff-ui:    'DM Sans', sans-serif;
    --ff-data:  'JetBrains Mono', monospace;
    --ff-disp:  'Fraunces', serif;
  }

  body { font-family: var(--ff-ui); background: var(--bg); color: var(--text); -webkit-font-smoothing: antialiased; }
  input, select, button, textarea { font-family: var(--ff-ui); }

  .btn {
    display: inline-flex; align-items: center; gap: 6px;
    border-radius: var(--radius); cursor: pointer;
    font-size: 13px; font-weight: 500;
    transition: all 0.14s; white-space: nowrap; border: none;
  }
  .btn-primary  { background: var(--text); color: #FFF; padding: 8px 16px; }
  .btn-primary:hover  { opacity: 0.78; }
  .btn-secondary { background: var(--surface); color: var(--text); padding: 8px 16px; border: 1px solid var(--border); }
  .btn-secondary:hover { background: var(--bg); }
  .btn-ghost    { background: transparent; color: var(--text-2); padding: 7px 12px; border: 1px solid transparent; }
  .btn-ghost:hover { background: var(--surface); border-color: var(--border); color: var(--text); }
  .btn-icon     { background: transparent; color: var(--text-2); padding: 6px 8px; border: 1px solid transparent; border-radius: 5px; }
  .btn-icon:hover { background: var(--bg); border-color: var(--border); color: var(--text); }
  .btn-danger   { background: transparent; color: #991B1B; padding: 6px 10px; font-size: 12px; border: none; }
  .btn-danger:hover { background: #FEF2F2; border-radius: 5px; }

  .tab { display: inline-flex; align-items: center; gap: 6px; padding: 6px 13px; border-radius: 6px; border: none; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.14s; }
  .tab-on  { background: var(--text); color: #FFF; }
  .tab-off { background: transparent; color: var(--text-2); }
  .tab-off:hover { background: var(--surface); color: var(--text); }

  .inp {
    width: 100%; border: 1px solid var(--border); border-radius: var(--radius);
    padding: 9px 12px; font-size: 13.5px; color: var(--text); background: var(--surface);
    outline: none; transition: border-color 0.14s, box-shadow 0.14s; resize: vertical;
  }
  .inp:focus { border-color: var(--text); box-shadow: 0 0 0 3px rgba(21,19,16,.06); }
  .inp::placeholder { color: var(--text-3); }
  .inp-mono { font-family: var(--ff-data); font-size: 13px; }

  .sel {
    appearance: none; border: 1px solid var(--border); border-radius: var(--radius);
    padding: 7px 30px 7px 12px; font-size: 13px; font-weight: 500; color: var(--text);
    background: var(--surface); cursor: pointer; outline: none; transition: border-color 0.14s;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath stroke='%23A9A7A3' stroke-width='1.5' fill='none' d='M1 1l4 4 4-4'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 11px center;
  }
  .sel:focus { border-color: var(--text); }

  .fl { display:block; font-size:11px; font-weight:600; letter-spacing:.04em; text-transform:uppercase; color:var(--text-2); margin-bottom:6px; }
  .sl { font-size:10.5px; font-weight:700; letter-spacing:.07em; text-transform:uppercase; color:var(--text-3); }

  /* KPI Cards */
  .kpi {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--radius); padding: 22px 24px;
    display: flex; flex-direction: column; gap: 12px;
  }
  .kpi-ico {
    width: 30px; height: 30px; border-radius: 6px; border: 1px solid var(--border);
    display: flex; align-items: center; justify-content: center; color: var(--text-2); background: var(--bg);
  }
  .kpi-val { font-family: var(--ff-data); font-size: 26px; font-weight: 500; letter-spacing: -.03em; line-height: 1; }
  .kpi-lbl { font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--text-2); }
  .kpi-sub { font-size: 11.5px; color: var(--text-3); margin-top: 2px; }

  /* Progress bar */
  .prog-wrap { margin-top: 4px; }
  .prog-track { height: 3px; background: var(--border-s); border-radius: 99px; overflow: hidden; }
  .prog-fill  { height: 3px; border-radius: 99px; transition: width 0.5s ease; }
  .prog-label { display: flex; justify-content: space-between; margin-top: 5px; }
  .prog-label span { font-size: 10.5px; font-family: var(--ff-data); color: var(--text-3); }

  /* Badges */
  .b-up  { display:inline-flex; align-items:center; gap:3px; background:#F0FDF4; color:#166534; padding:3px 8px; border-radius:20px; font-size:11px; font-weight:500; font-family:var(--ff-data); }
  .b-dn  { display:inline-flex; align-items:center; gap:3px; background:#FEF2F2; color:#991B1B; padding:3px 8px; border-radius:20px; font-size:11px; font-weight:500; font-family:var(--ff-data); }
  .b-neu { display:inline-flex; align-items:center; background:var(--bg); color:var(--text-3); padding:3px 8px; border-radius:20px; border:1px solid var(--border); font-size:11px; font-weight:500; }
  .b-best{ display:inline-flex; align-items:center; gap:4px; background:#FFFBEB; color:#78350F; border:1px solid #FDE68A; padding:2px 8px; border-radius:20px; font-size:10.5px; font-weight:500; flex-shrink:0; }

  /* Table */
  .tbl { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); overflow:hidden; }
  .tbl-h { display:grid; background:var(--bg); border-bottom:1px solid var(--border-s); padding:10px 20px; }
  .tbl-hc { font-size:10px; font-weight:700; letter-spacing:.07em; text-transform:uppercase; color:var(--text-3); }
  .tbl-r { display:grid; padding:13px 20px; border-bottom:1px solid var(--border-s); align-items:center; transition:background .1s; }
  .tbl-r:last-child { border-bottom:none; }
  .tbl-r:hover { background:#FAFAF8; }

  /* Campaign form */
  .camp-block { background:var(--bg); border:1px solid var(--border); border-radius:var(--radius); padding:16px 18px; }

  /* Chart container */
  .chart-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--radius); padding: 22px 24px;
  }
  .chart-controls { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-wrap: wrap; gap: 10px; }
  .pill-group { display: flex; gap: 3px; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 3px; }
  .pill {
    font-size: 12px; font-weight: 500; padding: 5px 11px; border-radius: 5px;
    border: none; cursor: pointer; transition: all 0.14s; color: var(--text-2); background: transparent;
  }
  .pill-on { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0,0,0,.06); }

  /* Health Score */
  .health-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--radius); padding: 22px 24px; display: flex; flex-direction: column; gap: 16px;
  }
  .health-score { font-family: var(--ff-data); font-size: 42px; font-weight: 500; line-height: 1; letter-spacing: -.04em; }
  .health-sub-row { display: flex; flex-direction: column; gap: 8px; }
  .health-sub { display: flex; align-items: center; justify-content: space-between; }
  .health-sub-label { font-size: 11px; color: var(--text-2); font-weight: 500; }
  .health-sub-score { font-family: var(--ff-data); font-size: 11px; color: var(--text-3); }

  /* Synthesis */
  .synth-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--radius); padding: 22px 24px;
  }
  .synth-text { font-size: 13.5px; line-height: 1.65; color: var(--text-2); }
  .note-quote {
    margin-top: 14px; padding: 12px 16px; background: var(--bg);
    border-left: 3px solid var(--border); border-radius: 0 5px 5px 0;
    font-size: 13px; font-style: italic; color: var(--text-2); line-height: 1.6;
  }

  /* Chart tooltip */
  .chart-tip { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 10px 14px; box-shadow: 0 4px 16px rgba(0,0,0,.06); }
  .chart-tip-label { font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--text-3); margin-bottom: 5px; }
  .chart-tip-val { font-family: var(--ff-data); font-size: 18px; font-weight: 500; color: var(--text); }

  /* Misc */
  .divider { border: none; border-top: 1px solid var(--border-s); margin: 28px 0; }
  .empty { background: var(--surface); border: 1px dashed var(--border); border-radius: var(--radius); padding: 42px 24px; text-align: center; }
  .copied-toast { opacity: 0; transition: opacity 0.2s; }
  .copied-toast.show { opacity: 1; }

  /* Print */
  @media print {
    .no-print { display: none !important; }
    .print-show { display: block !important; }
    body { background: #FFF !important; }
    .kpi, .tbl, .chart-card, .health-card, .synth-card { break-inside: avoid; page-break-inside: avoid; }
    nav { display: none !important; }
    main { padding: 20px !important; max-width: 100% !important; }
  }
  .print-show { display: none; }
`;

/* ═══════════════════════════════════════════════════════════════
   KPI CARD (with optional target progress)
═══════════════════════════════════════════════════════════════ */
function KPICard({ label, value, sub, delta, icon, target, targetLabel }) {
  const hasDelta = delta !== null && delta !== undefined && !isNaN(delta);
  const hasTarget =
    target !== undefined &&
    target !== null &&
    !isNaN(Number(target)) &&
    Number(target) > 0;

  return (
    <div className="kpi">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <span className="kpi-lbl">{label}</span>
        <span className="kpi-ico">{icon}</span>
      </div>
      <div>
        <div className="kpi-val">{value}</div>
        {sub && <div className="kpi-sub">{sub}</div>}
      </div>
      {hasTarget &&
        (() => {
          const raw =
            parseFloat(
              String(value)
                .replace(/\s/g, "")
                .replace(",", ".")
                .replace("%", "")
            ) || 0;
          const tgt = Number(target);
          const pct = Math.min(100, Math.round((raw / tgt) * 100));
          const color =
            pct >= 100 ? "#166534" : pct >= 75 ? "#92400E" : "#991B1B";
          const fillColor =
            pct >= 100 ? "#22C55E" : pct >= 75 ? "#F59E0B" : "#EF4444";
          return (
            <div className="prog-wrap">
              <div className="prog-track">
                <div
                  className="prog-fill"
                  style={{ width: `${pct}%`, background: fillColor }}
                />
              </div>
              <div className="prog-label">
                <span style={{ color }}>Objectif {pct}%</span>
                <span>{targetLabel}</span>
              </div>
            </div>
          );
        })()}
      {hasDelta && (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {delta > 0 ? (
            <span className="b-up">
              <Ico.ArrowUp />
              {Math.abs(delta).toFixed(1)}%
            </span>
          ) : delta < 0 ? (
            <span className="b-dn">
              <Ico.ArrowDown />
              {Math.abs(delta).toFixed(1)}%
            </span>
          ) : (
            <span className="b-neu">Stable</span>
          )}
          <span style={{ fontSize: 11, color: "var(--text-3)" }}>
            vs mois préc.
          </span>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EMAIL TYPE KPIs
═══════════════════════════════════════════════════════════════ */
function EmailTypeKPIs({ campaigns }) {
  if (!campaigns || campaigns.length === 0) return null;
  
  const data = aggregateCampaignsByType(campaigns);
  
  const TypeCard = ({ type, data, color }) => {
    if (!data) return null;
    
    return (
      <div 
        className="kpi" 
        style={{ 
          borderLeft: `3px solid ${color}`,
          background: 'var(--surface)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <span className="kpi-lbl">{type}</span>
          <span style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--ff-data)' }}>
            {data.count} campagne{data.count > 1 ? 's' : ''}
          </span>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 3 }}>Volume</div>
            <div style={{ fontFamily: 'var(--ff-data)', fontSize: 18, fontWeight: 500 }}>
              {fmtNum(data.totalSent)} emails
            </div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-3)', marginBottom: 2 }}>Ouvertures</div>
              <div style={{ fontFamily: 'var(--ff-data)', fontSize: 14, fontWeight: 500 }}>
                {fmtPct(data.openRate)}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 1 }}>
                ({fmtNum(data.totalOpens)})
              </div>
            </div>
            
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-3)', marginBottom: 2 }}>Clics</div>
              <div style={{ fontFamily: 'var(--ff-data)', fontSize: 14, fontWeight: 500 }}>
                {fmtPct(data.clickRate)}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 1 }}>
                ({fmtNum(data.totalClicks)})
              </div>
            </div>
          </div>
          
          {data.totalForms > 0 && (
            <div style={{ 
              paddingTop: 8, 
              borderTop: '1px solid var(--border-s)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span style={{ fontSize: 10, color: 'var(--text-3)' }}>Formulaires générés</span>
              <span style={{ fontFamily: 'var(--ff-data)', fontSize: 13, fontWeight: 500 }}>
                {data.totalForms}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };
  
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: 6, 
        marginBottom: 10 
      }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>KPI Email par Type</span>
      </div>
      
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <TypeCard 
          type="Newsletter" 
          data={data.Newsletter} 
          color="#3b82f6"
        />
        <TypeCard 
          type="Marketing / Promos" 
          data={data.Marketing} 
          color="#10b981"
        />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   HEALTH SCORE CARD
═══════════════════════════════════════════════════════════════ */
function HealthScoreCard({ cur, prev }) {
  const scores = calcHealthScore(cur, prev);
  const st = scoreStatus(scores.total);

  const SubBar = ({ label, value, max }) => {
    const pct = Math.round((value / max) * 100);
    const fill = pct >= 80 ? "#22C55E" : pct >= 55 ? "#F59E0B" : "#EF4444";
    return (
      <div className="health-sub">
        <span className="health-sub-label">{label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 64,
              height: 3,
              background: "var(--border-s)",
              borderRadius: 99,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${pct}%`,
                height: 3,
                background: fill,
                borderRadius: 99,
              }}
            />
          </div>
          <span className="health-sub-score">
            {value}/{max}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="health-card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <span className="kpi-lbl">Score de santé</span>
        <span className="kpi-ico">
          <Ico.Zap />
        </span>
      </div>
      <div>
        <div className="health-score" style={{ color: st.color }}>
          {scores.total}
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            marginTop: 8,
            padding: "2px 10px",
            background: st.bg,
            border: `1px solid ${st.border}`,
            borderRadius: 20,
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 600, color: st.color }}>
            {st.label}
          </span>
        </div>
      </div>
      <div className="health-sub-row">
        <SubBar label="Trafic" value={scores.traffic} max={25} />
        <SubBar label="Conversion" value={scores.conversion} max={25} />
        <SubBar label="Email" value={scores.email} max={25} />
        <SubBar label="Leads" value={scores.leads} max={25} />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SYNTHESIS CARD
═══════════════════════════════════════════════════════════════ */
function SynthesisCard({ cur, prev }) {
  const [copied, setCopied] = useState(false);
  const text = genSynthesis(cur, prev);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);

  return (
    <div className="synth-card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span className="kpi-ico">
            <Ico.FileText />
          </span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: ".04em",
              textTransform: "uppercase",
              color: "var(--text-2)",
            }}
          >
            Synthèse
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {copied && (
            <span
              className={`copied-toast show`}
              style={{ fontSize: 11, color: "#166534" }}
            >
              Copié
            </span>
          )}
          <button
            className="btn btn-icon no-print"
            onClick={handleCopy}
            title="Copier pour la slide"
          >
            <Ico.Copy />
          </button>
        </div>
      </div>
      <p className="synth-text">{text}</p>
      {cur.note && <div className="note-quote">{cur.note}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CUSTOM TOOLTIP (chart)
═══════════════════════════════════════════════════════════════ */
function ChartTooltip({ active, payload, label, metricConfig }) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0];
  const full = point?.payload?.fullLabel || label;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{full}</div>
      <div className="chart-tip-val">{metricConfig.format(point?.value)}</div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EVOLUTION CHART
═══════════════════════════════════════════════════════════════ */
function EvolutionChart({ months }) {
  const [period, setPeriod] = useState("all");
  const [activeMetric, setActiveMetric] = useState("visits");

  const chartData = getChartData(months, period);
  const mc = METRIC_CONFIG[activeMetric];
  const refKey = mc.refKey;
  const refValue =
    refKey && chartData.length > 0
      ? chartData[chartData.length - 1][refKey]
      : null;

  const hasEnough = chartData.length >= 2;

  return (
    <div className="chart-card">
      <div className="chart-controls">
        {/* Left: title + metric selector */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Ico.LineChart />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Évolution</span>
          </div>
          <div style={{ height: 14, width: 1, background: "var(--border)" }} />
          <div className="pill-group">
            {Object.entries(METRIC_CONFIG).map(([key, cfg]) => (
              <button
                key={key}
                className={`pill ${activeMetric === key ? "pill-on" : ""}`}
                onClick={() => setActiveMetric(key)}
              >
                {cfg.label}
              </button>
            ))}
          </div>
        </div>
        {/* Right: period selector */}
        <div className="pill-group no-print">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.id}
              className={`pill ${period === p.id ? "pill-on" : ""}`}
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {!hasEnough ? (
        <div
          style={{
            height: 200,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <p style={{ fontSize: 13, color: "var(--text-3)" }}>
            Ajoutez au moins 2 mois de données pour afficher le graphique.
          </p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart
            data={chartData}
            margin={{ top: 6, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-s)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{
                fontSize: 11,
                fill: "var(--text-3)",
                fontFamily: "'DM Sans', sans-serif",
              }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{
                fontSize: 11,
                fill: "var(--text-3)",
                fontFamily: "'JetBrains Mono', monospace",
              }}
              tickLine={false}
              axisLine={false}
              width={activeMetric === "visits" ? 52 : 36}
              tickFormatter={(v) => {
                if (activeMetric === "visits") {
                  return v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v;
                }
                if (activeMetric === "leads") {
                  return v;
                }
                return `${v}%`;
              }}
            />
            <Tooltip
              content={<ChartTooltip metricConfig={mc} />}
              cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
            />
            {refValue && (
              <ReferenceLine
                y={refValue}
                stroke="var(--text-3)"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
            )}
            <Line
              type="monotone"
              dataKey={mc.key}
              stroke={mc.color}
              strokeWidth={2}
              dot={
                <Dot
                  r={4}
                  fill="var(--surface)"
                  stroke={mc.color}
                  strokeWidth={2}
                />
              }
              activeDot={{
                r: 5,
                fill: mc.color,
                stroke: "var(--surface)",
                strokeWidth: 2,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}

      {refValue && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginTop: 12,
          }}
        >
          <svg width="20" height="6" viewBox="0 0 20 6">
            <line
              x1="0"
              y1="3"
              x2="20"
              y2="3"
              stroke="var(--text-3)"
              strokeWidth="1"
              strokeDasharray="4 3"
            />
          </svg>
          <span style={{ fontSize: 11, color: "var(--text-3)" }}>
            Objectif : {mc.format(refValue)}
          </span>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CAMPAIGN TABLE
═══════════════════════════════════════════════════════════════ */
const CAMP_COLS = "1fr 88px 100px 88px";

function CampaignTable({ campaigns, bestId }) {
  return (
    <div className="tbl">
      <div className="tbl-h" style={{ gridTemplateColumns: CAMP_COLS }}>
        <span className="tbl-hc">Campagne</span>
        <span className="tbl-hc" style={{ textAlign: "right" }}>
          Envois
        </span>
        <span className="tbl-hc" style={{ textAlign: "right" }}>
          Ouvertures
        </span>
        <span className="tbl-hc" style={{ textAlign: "right" }}>
          Clics
        </span>
      </div>
      {campaigns.map((c) => (
        <div
          key={c.id}
          className="tbl-r"
          style={{ gridTemplateColumns: CAMP_COLS }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              overflow: "hidden",
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {c.name}
            </span>
            {c.id === bestId && (
              <span className="b-best">
                <Ico.Star /> Meilleure
              </span>
            )}
          </div>
          <span
            style={{
              textAlign: "right",
              fontFamily: "var(--ff-data)",
              fontSize: 13,
            }}
          >
            {fmtNum(c.sent)}
          </span>
          <span
            style={{
              textAlign: "right",
              fontFamily: "var(--ff-data)",
              fontSize: 13,
            }}
          >
            {fmtPct(c.openRate)}
          </span>
          <span
            style={{
              textAlign: "right",
              fontFamily: "var(--ff-data)",
              fontSize: 13,
            }}
          >
            {fmtPct(c.clickRate)}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DASHBOARD VIEW
═══════════════════════════════════════════════════════════════ */
function DashboardView({
  months,
  selectedId,
  setSelectedId,
  onEdit,
  onNew,
  isEditor,
}) {
  const idx = months.findIndex((m) => m.id === selectedId);
  const cur = months[idx];
  const prev = idx > 0 ? months[idx - 1] : null;

  if (!cur) {
    return (
      <div className="empty">
        <p style={{ fontSize: 14, color: "var(--text-2)", marginBottom: 18 }}>
          Aucune donnée disponible. Ajoutez votre premier mois.
        </p>
        <button className="btn btn-primary" onClick={onNew}>
          <Ico.Plus /> Nouveau mois
        </button>
      </div>
    );
  }

  const best = getBest(cur.campaigns);
  const curAvgOpen = avgOpen(cur.campaigns);
  const prevAvgOpen = prev ? avgOpen(prev.campaigns) : null;
  const leadsVal = Number(cur.leads) || 0;
  const prevLeadsVal = prev ? Number(prev.leads) || 0 : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Print header */}
      <div className="print-show" style={{ marginBottom: 24 }}>
        <p
          style={{
            fontSize: 10,
            letterSpacing: "0.07em",
            textTransform: "uppercase",
            color: "var(--text-3)",
            marginBottom: 6,
          }}
        >
          Médéré — Rapport Marketing Mensuel
        </p>
        <h1
          style={{
            fontFamily: "var(--ff-disp)",
            fontSize: 28,
            fontWeight: 400,
          }}
        >
          {cur.label}
        </h1>
      </div>

      {/* Controls */}
      <div
        className="no-print"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <select
            className="sel"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {months.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          {prev && (
            <span style={{ fontSize: 12, color: "var(--text-3)" }}>
              vs {prev.label}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Ico.Download /> Exporter PDF
          </button>
          {isEditor && (
            <button className="btn btn-ghost" onClick={() => onEdit(cur)}>
              <Ico.Edit /> Modifier
            </button>
          )}
        </div>
      </div>

      {/* Row 1: Health Score + 4 KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr",
          gap: 10,
        }}
      >
        <HealthScoreCard cur={cur} prev={prev} />
        <KPICard
          label="Visites site"
          value={fmtNum(cur.visits)}
          sub="Vues totales"
          icon={<Ico.Globe />}
          delta={prev ? calcDelta(cur.visits, prev.visits) : null}
          target={cur.targetVisits}
          targetLabel={cur.targetVisits ? fmtNum(cur.targetVisits) : null}
        />
        <KPICard
          label="Taux de conversion"
          value={fmtPct(cur.conversionRate)}
          sub="Visites → Actions"
          icon={<Ico.Trending />}
          delta={
            prev ? calcDelta(cur.conversionRate, prev.conversionRate) : null
          }
          target={cur.targetConversion}
          targetLabel={
            cur.targetConversion ? fmtPct(cur.targetConversion) : null
          }
        />
        <KPICard
          label="Leads marketing"
          value={fmtNum(leadsVal)}
          sub="Contacts qualifiés"
          icon={<Ico.UserPlus />}
          delta={
            prevLeadsVal !== null && prevLeadsVal > 0
              ? calcDelta(leadsVal, prevLeadsVal)
              : null
          }
          target={cur.targetLeads}
          targetLabel={cur.targetLeads ? fmtNum(cur.targetLeads) : null}
        />
        <KPICard
          label="Ouvertures email moy."
          value={fmtPct(curAvgOpen)}
          sub={`${cur.campaigns.length} campagne${
            cur.campaigns.length !== 1 ? "s" : ""
          }`}
          icon={<Ico.Mail />}
          delta={
            prevAvgOpen !== null ? calcDelta(curAvgOpen, prevAvgOpen) : null
          }
          target={cur.targetOpenRate}
          targetLabel={cur.targetOpenRate ? fmtPct(cur.targetOpenRate) : null}
        />
      </div>

      {/* Row 2: Synthesis */}
      <SynthesisCard cur={cur} prev={prev} />

      {/* Row 3: Evolution Chart (all months data) */}
      <EvolutionChart months={months} />

      {/* Row 4: Campaigns */}

      {/* Row 4: Email Type KPIs */}
      <EmailTypeKPIs campaigns={cur.campaigns} />

      {/* Row 5: Campaigns */}
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>
            Campagnes email
          </span>
          {best && (
            <span style={{ fontSize: 12, color: "var(--text-2)" }}>
              Meilleure :{" "}
              <strong style={{ color: "var(--text)", fontWeight: 500 }}>
                {best.name}
              </strong>
              <span
                style={{
                  fontFamily: "var(--ff-data)",
                  fontSize: 11,
                  color: "var(--text-3)",
                  marginLeft: 8,
                }}
              >
                {fmtPct(best.openRate)} ouv. · {fmtPct(best.clickRate)} clics
              </span>
            </span>
          )}
        </div>
        {cur.campaigns.length > 0 ? (
          <CampaignTable campaigns={cur.campaigns} bestId={best?.id} />
        ) : (
          <div className="empty" style={{ padding: "30px 24px" }}>
            <p style={{ fontSize: 13, color: "var(--text-3)" }}>
              Aucune campagne email pour ce mois.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   FORM VIEW
═══════════════════════════════════════════════════════════════ */
function FormView({ form, setForm, isNew, onSave, onDelete, onCancel }) {
  const set = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const addCamp = () =>
    setForm((prev) => ({
      ...prev,
      campaigns: [...(prev.campaigns || []), makeEmptyCampaign()],
    }));

  const updCamp = (id, field, value) =>
    setForm((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) =>
        c.id === id ? { ...c, [field]: value } : c
      ),
    }));

  const rmCamp = (id) =>
    setForm((prev) => ({
      ...prev,
      campaigns: prev.campaigns.filter((c) => c.id !== id),
    }));

  const validate = () => {
    if (!form.label.trim()) return "Le nom du mois est requis.";
    if (
      form.visits === "" ||
      isNaN(Number(form.visits)) ||
      Number(form.visits) < 0
    )
      return "Nombre de visites invalide.";
    if (
      form.sessions === "" ||
      isNaN(Number(form.sessions)) ||
      Number(form.sessions) < 0
    )
      return "Nombre de sessions invalide.";
    const cr = Number(form.conversionRate);
    if (form.conversionRate === "" || isNaN(cr) || cr < 0 || cr > 100)
      return "Taux de conversion invalide (0–100).";
    if (
      form.targetVisits !== "" &&
      (isNaN(Number(form.targetVisits)) || Number(form.targetVisits) < 0)
    )
      return "Objectif visites invalide.";
    if (
      form.targetConversion !== "" &&
      (isNaN(Number(form.targetConversion)) ||
        Number(form.targetConversion) < 0 ||
        Number(form.targetConversion) > 100)
    )
      return "Objectif conversion invalide (0–100).";
    if (
      form.targetOpenRate !== "" &&
      (isNaN(Number(form.targetOpenRate)) ||
        Number(form.targetOpenRate) < 0 ||
        Number(form.targetOpenRate) > 100)
    )
      return "Objectif ouverture invalide (0–100).";
    if (
      form.leads !== "" &&
      (isNaN(Number(form.leads)) || Number(form.leads) < 0)
    )
      return "Nombre de leads invalide.";
    if (
      form.targetLeads !== "" &&
      (isNaN(Number(form.targetLeads)) || Number(form.targetLeads) < 0)
    )
      return "Objectif leads invalide.";
    for (const c of form.campaigns) {
      if (!c.name.trim()) return "Le nom de chaque campagne est obligatoire.";
      if (
        c.openRate !== "" &&
        (isNaN(Number(c.openRate)) ||
          Number(c.openRate) < 0 ||
          Number(c.openRate) > 100)
      )
        return "Taux d'ouverture invalide (0–100).";
      if (
        c.clickRate !== "" &&
        (isNaN(Number(c.clickRate)) ||
          Number(c.clickRate) < 0 ||
          Number(c.clickRate) > 100)
      )
        return "Taux de clic invalide (0–100).";
    }
    return null;
  };

  const handleSave = () => {
    const err = validate();
    if (err) {
      alert(err);
      return;
    }
    onSave({
      label: form.label.trim(),
      visits: Number(form.visits),
      sessions: Number(form.sessions),
      conversionRate: parseFloat(form.conversionRate),
      leads: form.leads !== "" ? Number(form.leads) : 0,
      targetVisits: form.targetVisits !== "" ? Number(form.targetVisits) : "",
      targetConversion:
        form.targetConversion !== "" ? parseFloat(form.targetConversion) : "",
      targetOpenRate:
        form.targetOpenRate !== "" ? parseFloat(form.targetOpenRate) : "",
      targetLeads: form.targetLeads !== "" ? Number(form.targetLeads) : "",
      note: form.note.trim(),
      campaigns: form.campaigns.map((c) => ({
        ...c,
        name: c.name.trim(),
        sent: Number(c.sent) || 0,
        openRate: parseFloat(c.openRate) || 0,
        clickRate: parseFloat(c.clickRate) || 0,
        forms: Number(c.forms) || 0,
      })),
    });
  };

  const GridField = ({
    label,
    field,
    type = "number",
    min = "0",
    max,
    step = "1",
    placeholder = "0",
    span = 1,
    note,
  }) => (
    <div style={span > 1 ? { gridColumn: `span ${span}` } : {}}>
      <label className="fl">{label}</label>
      <input
        className="inp inp-mono"
        type={type}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={form[field]}
        onChange={(e) => set(field, e.target.value)}
      />
      {note && (
        <p style={{ fontSize: 11, color: "var(--text-3)", marginTop: 5 }}>
          {note}
        </p>
      )}
    </div>
  );

  return (
    <div style={{ maxWidth: 680 }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 32,
        }}
      >
        <button className="btn btn-icon" onClick={onCancel}>
          <Ico.ChevronLeft />
        </button>
        <div>
          <h2 style={{ fontSize: 15, fontWeight: 600 }}>
            {isNew ? "Nouveau mois" : `Modifier — ${form.label || "…"}`}
          </h2>
          <p style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
            {isNew
              ? "Saisir les métriques marketing du mois"
              : "Mettre à jour les données"}
          </p>
        </div>
      </div>

      {/* Période */}
      <section>
        <div className="sl" style={{ marginBottom: 14 }}>
          Période
        </div>
        <div style={{ maxWidth: 280 }}>
          <label className="fl">Nom du mois</label>
          <input
            className="inp"
            placeholder="ex. Février 2025"
            value={form.label}
            onChange={(e) => set("label", e.target.value)}
          />
        </div>
      </section>

      <hr className="divider" />

      {/* Métriques site */}
      <section>
        <div className="sl" style={{ marginBottom: 14 }}>
          Métriques site & leads
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr",
            gap: 16,
          }}
        >
          <GridField label="Visites totales" field="visits" />
          <GridField label="Sessions uniques" field="sessions" />
          <GridField
            label="Taux conversion (%)"
            field="conversionRate"
            step="0.1"
            placeholder="0.0"
          />
          <GridField label="Leads marketing" field="leads" placeholder="0" />
        </div>
      </section>

      <hr className="divider" />

      {/* Objectifs */}
      <section>
        <div className="sl" style={{ marginBottom: 4 }}>
          Objectifs du mois
        </div>
        <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 14 }}>
          Optionnel — permet d'afficher la progression sur chaque KPI.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr",
            gap: 16,
          }}
        >
          <GridField
            label="Objectif visites"
            field="targetVisits"
            placeholder="ex. 15000"
          />
          <GridField
            label="Objectif conversion (%)"
            field="targetConversion"
            step="0.1"
            placeholder="ex. 3.5"
          />
          <GridField
            label="Objectif ouverture (%)"
            field="targetOpenRate"
            step="0.1"
            placeholder="ex. 25.0"
          />
          <GridField
            label="Objectif leads"
            field="targetLeads"
            placeholder="ex. 200"
          />
        </div>
      </section>

      <hr className="divider" />

      {/* Campagnes */}
      <section>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <div className="sl">Campagnes email</div>
          <button
            className="btn btn-ghost"
            style={{ fontSize: 12, padding: "5px 10px" }}
            onClick={addCamp}
          >
            <Ico.Plus /> Ajouter
          </button>
        </div>
        {form.campaigns.length === 0 ? (
          <div className="empty" style={{ padding: "28px 24px" }}>
            <p
              style={{ fontSize: 13, color: "var(--text-3)", marginBottom: 14 }}
            >
              Aucune campagne email ce mois.
            </p>
            <button
              className="btn btn-secondary"
              style={{ fontSize: 12, padding: "7px 14px" }}
              onClick={addCamp}
            >
              <Ico.Plus /> Ajouter une campagne
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {form.campaigns.map((c, i) => (
              <div key={c.id} className="camp-block">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 14,
                  }}
                >
                  <span className="sl">Campagne {i + 1}</span>
                  <button
                    className="btn btn-danger"
                    onClick={() => rmCamp(c.id)}
                  >
                    <Ico.Trash /> Supprimer
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="fl">Nom</label>
                    <input
                      className="inp"
                      placeholder="Nom de la campagne"
                      value={c.name}
                      onChange={(e) => updCamp(c.id, "name", e.target.value)}
                    />
                    {/* Type auto-détecté */}
                    <div style={{ 
                      marginTop: 6, 
                      fontSize: 10, 
                      color: getCampaignType(c.name) === 'Newsletter' ? '#3b82f6' : '#10b981',
                      fontWeight: 500
                    }}>
                      {getCampaignType(c.name) === 'Newsletter' ? 'Newsletter' : 'Marketing'}
                    </div>
                  </div>
                  <div>
                    <label className="fl">Envois</label>
                    <input
                      className="inp inp-mono"
                      type="number"
                      min="0"
                      placeholder="0"
                      value={c.sent}
                      onChange={(e) => updCamp(c.id, "sent", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="fl">Ouvertures (%)</label>
                    <input
                      className="inp inp-mono"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="0.0"
                      value={c.openRate}
                      onChange={(e) => updCamp(c.id, "openRate", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="fl">Clics (%)</label>
                    <input
                      className="inp inp-mono"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="0.0"
                      value={c.clickRate}
                      onChange={(e) => updCamp(c.id, "clickRate", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="fl">Formulaires</label>
                    <input
                      className="inp inp-mono"
                      type="number"
                      min="0"
                      placeholder="0"
                      value={c.forms || ''}
                      onChange={(e) => updCamp(c.id, "forms", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <hr className="divider" />

      {/* Note éditoriale */}
      <section>
        <div className="sl" style={{ marginBottom: 4 }}>
          Note éditoriale
        </div>
        <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 14 }}>
          Contexte ou commentaire libre affiché dans la synthèse.
        </p>
        <textarea
          className="inp"
          rows={3}
          placeholder="Ex. : Baisse liée aux congés de fin d'année, reprise attendue en janvier…"
          value={form.note}
          onChange={(e) => set("note", e.target.value)}
        />
      </section>

      <hr className="divider" />

      {/* Actions */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          {!isNew && (
            <button className="btn btn-danger" onClick={onDelete}>
              <Ico.Trash /> Supprimer ce mois
            </button>
          )}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-secondary" onClick={onCancel}>
            Annuler
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            <Ico.Check /> Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PIN MODAL
═══════════════════════════════════════════════════════════════ */
function PinModal({ onClose, onSuccess }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (pin === EDITOR_PIN) {
      sessionStorage.setItem("editor_authenticated", "true");
      onSuccess();
      onClose();
    } else {
      setError(true);
      setPin("");
      setTimeout(() => setError(false), 2000);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: "20px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "var(--radius)",
          width: "100%",
          maxWidth: 400,
          padding: "28px 32px",
          boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: "50%",
              background: "var(--bg)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
              border: "1px solid var(--border)",
            }}
          >
            <Ico.Lock />
          </div>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
            Mode Éditeur
          </h2>
          <p style={{ fontSize: 13, color: "var(--text-3)" }}>
            Entrez le code PIN pour déverrouiller l'accès complet
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <input
            type="password"
            className="inp inp-mono"
            placeholder="••••"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            autoFocus
            style={{
              textAlign: "center",
              fontSize: 18,
              letterSpacing: "0.3em",
              marginBottom: 16,
              border: error ? "1px solid #EF4444" : undefined,
            }}
          />

          {error && (
            <div
              style={{
                padding: "10px 14px",
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                borderRadius: "var(--radius)",
                fontSize: 12,
                color: "#991B1B",
                marginBottom: 16,
                textAlign: "center",
              }}
            >
              Code incorrect
            </div>
          )}

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              style={{ flex: 1 }}
            >
              Annuler
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 1 }}
            >
              <Ico.Unlock /> Déverrouiller
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ROLE BADGE
═══════════════════════════════════════════════════════════════ */
function RoleBadge({ role, onRequestEditor, onSwitchToViewer }) {
  const [showDropdown, setShowDropdown] = useState(false);

  const isEditor = role === ROLES.EDITOR;

  return (
    <div style={{ position: "relative" }}>
      <button
        className="btn btn-ghost"
        onClick={() => setShowDropdown(!showDropdown)}
        style={{
          padding: "6px 12px",
          border: "1px solid var(--border)",
          background: "var(--surface)",
        }}
      >
        {isEditor ? <Ico.Unlock /> : <Ico.Eye />}
        <span style={{ fontSize: 12, fontWeight: 500 }}>
          {isEditor ? "Éditeur" : "Lecture seule"}
        </span>
      </button>

      {showDropdown && (
        <>
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 999,
            }}
            onClick={() => setShowDropdown(false)}
          />
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 6px)",
              right: 0,
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
              minWidth: 200,
              zIndex: 1000,
              padding: "6px",
            }}
          >
            <div
              style={{
                padding: "8px 12px",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "var(--text-3)",
              }}
            >
              Mode d'accès
            </div>
            <button
              className="btn btn-ghost"
              style={{
                width: "100%",
                justifyContent: "flex-start",
                padding: "8px 12px",
                fontSize: 13,
                background: !isEditor ? "var(--bg)" : "transparent",
              }}
              onClick={() => {
                setShowDropdown(false);
                if (isEditor) {
                  onSwitchToViewer();
                }
              }}
            >
              <Ico.Eye />
              Lecture seule
              {!isEditor && (
                <span
                  style={{
                    marginLeft: "auto",
                    fontSize: 11,
                    color: "var(--text-3)",
                  }}
                >
                  ✓
                </span>
              )}
            </button>
            <button
              className="btn btn-ghost"
              style={{
                width: "100%",
                justifyContent: "flex-start",
                padding: "8px 12px",
                fontSize: 13,
                background: isEditor ? "var(--bg)" : "transparent",
              }}
              onClick={() => {
                setShowDropdown(false);
                if (!isEditor) {
                  onRequestEditor();
                }
              }}
            >
              <Ico.Unlock />
              Éditeur
              {isEditor && (
                <span
                  style={{
                    marginLeft: "auto",
                    fontSize: 11,
                    color: "var(--text-3)",
                  }}
                >
                  ✓
                </span>
              )}
            </button>
            <div
              style={{
                margin: "6px 12px",
                paddingTop: 6,
                borderTop: "1px solid var(--border-s)",
                fontSize: 11,
                color: "var(--text-3)",
                lineHeight: 1.5,
              }}
            >
              Le mode Éditeur permet d'ajouter, modifier et supprimer des
              données.
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   IMPORT MODAL
═══════════════════════════════════════════════════════════════ */
function ImportModal({ onClose, onImport }) {
  const [dragActive, setDragActive] = useState(false);
  const [csvData, setCsvData] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const fileInputRef = useState(null)[0];

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = e.dataTransfer.files;
    if (files && files[0]) {
      processFile(files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target.result;
        const rows = parseCSV(text);
        const extracted = extractMonthDataFromCSV(rows);

        // Check if extraction was successful
        if (!extracted.label || extracted.label === "Mois importé") {
          setError(
            "Impossible de trouver le nom du mois. Vérifiez que votre CSV contient une ligne 'Nom du mois'."
          );
          return;
        }

        if (
          extracted.visits === 0 &&
          extracted.sessions === 0 &&
          extracted.campaigns.length === 0
        ) {
          setError(
            "Aucune donnée trouvée. Vérifiez que votre CSV contient les lignes 'Visites totales', 'Nouveaux utilisateurs' et 'Campagnes email'."
          );
          return;
        }

        setCsvData(text);
        setPreview(extracted);
      } catch (err) {
        setError(
          `Erreur lors de l'analyse du fichier : ${err.message}. Vérifiez le format CSV.`
        );
        console.error("CSV parse error:", err);
      }
    };
    reader.onerror = () => {
      setError("Impossible de lire le fichier.");
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleImport = () => {
    if (preview) {
      onImport(preview);
      onClose();
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "20px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "var(--radius)",
          maxWidth: 680,
          width: "100%",
          maxHeight: "90vh",
          overflow: "auto",
          boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>
              Importer un mois depuis CSV
            </h2>
            <p style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>
              Format Google Sheets (détection automatique du séparateur)
            </p>
          </div>
          <button className="btn btn-icon" onClick={onClose}>
            <Ico.X />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: "24px" }}>
          {!preview ? (
            <>
              {/* Drop zone */}
              <div
                style={{
                  border: `2px dashed ${
                    dragActive ? "var(--text)" : "var(--border)"
                  }`,
                  borderRadius: "var(--radius)",
                  padding: "48px 24px",
                  textAlign: "center",
                  background: dragActive ? "var(--bg)" : "transparent",
                  transition: "all 0.2s",
                  cursor: "pointer",
                }}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => document.getElementById("file-input").click()}
              >
                <div style={{ marginBottom: 12 }}>
                  <Ico.Upload />
                </div>
                <p style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>
                  Glissez votre fichier CSV ici
                </p>
                <p style={{ fontSize: 12, color: "var(--text-3)" }}>
                  ou cliquez pour sélectionner
                </p>
                <input
                  id="file-input"
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  style={{ display: "none" }}
                  onChange={handleFileInput}
                />
              </div>

              {error && (
                <div
                  style={{
                    marginTop: 16,
                    padding: "12px 16px",
                    background: "#FEF2F2",
                    border: "1px solid #FECACA",
                    borderRadius: "var(--radius)",
                    fontSize: 13,
                    color: "#991B1B",
                  }}
                >
                  {error}
                </div>
              )}

              {/* Instructions */}
              <div
                style={{
                  marginTop: 24,
                  fontSize: 12,
                  color: "var(--text-2)",
                  lineHeight: 1.6,
                }}
              >
                <strong>Format attendu :</strong>
                <ul style={{ marginTop: 8, marginLeft: 20 }}>
                  <li>
                    Séparateur :{" "}
                    <code
                      style={{
                        background: "var(--bg)",
                        padding: "2px 6px",
                        borderRadius: 3,
                      }}
                    >
                      ,
                    </code>{" "}
                    (virgule) ou{" "}
                    <code
                      style={{
                        background: "var(--bg)",
                        padding: "2px 6px",
                        borderRadius: 3,
                      }}
                    >
                      ;
                    </code>{" "}
                    (point-virgule)
                  </li>
                  <li>Ligne "Nom du mois" suivie du nom (ex: Janvier)</li>
                  <li>
                    Lignes métriques : Visites totales, Nouveaux utilisateurs,
                    Taux de conversion, Leads marketing
                  </li>
                  <li>
                    Section Campagnes email avec colonnes : Campagne, Envois,
                    Ouvertures (%), Clics (%)
                  </li>
                </ul>
                <p
                  style={{
                    marginTop: 12,
                    fontSize: 11,
                    color: "var(--text-3)",
                  }}
                >
                  Le parser détecte automatiquement le séparateur et gère les
                  formats français (espaces, guillemets, virgules décimales).
                </p>
              </div>
            </>
          ) : (
            <>
              {/* Preview */}
              <div
                style={{
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius)",
                  padding: "16px 20px",
                  marginBottom: 20,
                }}
              >
                <div className="sl" style={{ marginBottom: 12 }}>
                  Aperçu des données
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "12px 24px",
                    fontSize: 13,
                  }}
                >
                  <div>
                    <span style={{ color: "var(--text-3)" }}>Mois :</span>{" "}
                    <strong>{preview.label}</strong>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-3)" }}>Visites :</span>{" "}
                    <strong>{fmtNum(preview.visits)}</strong>
                    {preview.targetVisits &&
                      ` / ${fmtNum(preview.targetVisits)}`}
                  </div>
                  <div>
                    <span style={{ color: "var(--text-3)" }}>Sessions :</span>{" "}
                    <strong>{fmtNum(preview.sessions)}</strong>
                  </div>
                  <div>
                    <span style={{ color: "var(--text-3)" }}>Conversion :</span>{" "}
                    <strong>{fmtPct(preview.conversionRate)}</strong>
                    {preview.targetConversion &&
                      ` / ${fmtPct(preview.targetConversion)}`}
                  </div>
                  <div>
                    <span style={{ color: "var(--text-3)" }}>Leads :</span>{" "}
                    <strong>{fmtNum(preview.leads)}</strong>
                    {preview.targetLeads && ` / ${fmtNum(preview.targetLeads)}`}
                  </div>
                  <div>
                    <span style={{ color: "var(--text-3)" }}>Campagnes :</span>{" "}
                    <strong>{preview.campaigns.length}</strong>
                  </div>
                </div>
              </div>

              {preview.campaigns.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <div className="sl" style={{ marginBottom: 8 }}>
                    Campagnes importées
                  </div>
                  <div
                    style={{
                      maxHeight: 240,
                      overflow: "auto",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius)",
                    }}
                  >
                    {preview.campaigns.map((c, i) => (
                      <div
                        key={c.id}
                        style={{
                          padding: "10px 16px",
                          borderBottom:
                            i < preview.campaigns.length - 1
                              ? "1px solid var(--border-s)"
                              : "none",
                          fontSize: 12,
                          display: "grid",
                          gridTemplateColumns: "2fr 1fr 1fr 1fr",
                          gap: 12,
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontWeight: 500 }}>{c.name}</span>
                        <span style={{ color: "var(--text-3)" }}>
                          {fmtNum(c.sent)} envois
                        </span>
                        <span style={{ color: "var(--text-3)" }}>
                          {fmtPct(c.openRate)} ouv.
                        </span>
                        <span style={{ color: "var(--text-3)" }}>
                          {fmtPct(c.clickRate)} clics
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setPreview(null);
                    setCsvData(null);
                  }}
                  style={{ flex: 1 }}
                >
                  Annuler
                </button>
                <button
                  className="btn btn-primary"
                  onClick={handleImport}
                  style={{ flex: 1 }}
                >
                  <Ico.Check /> Importer ce mois
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   APP ROOT
═══════════════════════════════════════════════════════════════ */
export default function MarketingBoard() {
  // Initialize with INITIAL_DATA, Firebase will sync later
  const [months, setMonths] = useState(INITIAL_DATA);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("dashboard");
  const [selectedId, setSelectedId] = useState(
    INITIAL_DATA[INITIAL_DATA.length - 1]?.id || ""
  );
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);

  // Role-based access control
  const [role, setRole] = useState(ROLES.VIEWER);
  const [showPinModal, setShowPinModal] = useState(false);

  /* Inject fonts + CSS */
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_URL;
    link.id = "mb-fonts";
    document.head.appendChild(link);
    const style = document.createElement("style");
    style.id = "mb-css";
    style.textContent = GLOBAL_CSS;
    document.head.appendChild(style);
    return () => {
      document.getElementById("mb-fonts")?.remove();
      document.getElementById("mb-css")?.remove();
    };
  }, []);

  /* Firebase realtime sync - Load data on mount */
  useEffect(() => {
    if (!database) {
      console.error("Firebase not initialized");
      setLoading(false);
      return;
    }

    const monthsRef = ref(database, "months");

    // Listen for changes in realtime
    const unsubscribe = onValue(
      monthsRef,
      (snapshot) => {
        const data = snapshot.val();
        if (data && Array.isArray(data)) {
          setMonths(data);
          // Update selectedId if needed
          if (data.length > 0) {
            setSelectedId(data[data.length - 1].id);
          }
        } else if (data === null) {
          // No data in Firebase yet, initialize with INITIAL_DATA
          set(monthsRef, INITIAL_DATA).catch((err) => {
            console.error("Failed to initialize Firebase data:", err);
          });
        }
        setLoading(false);
      },
      (error) => {
        console.error("Firebase read error:", error);
        setLoading(false);
      }
    );

    // Cleanup listener on unmount
    return () => off(monthsRef, "value", unsubscribe);
  }, []);

  /* Save to Firebase whenever months change (debounced) */
  useEffect(() => {
    if (!database || loading) return;

    const monthsRef = ref(database, "months");
    const timeoutId = setTimeout(() => {
      set(monthsRef, months).catch((err) => {
        console.error("Failed to save to Firebase:", err);
      });
    }, 300); // Debounce 300ms

    return () => clearTimeout(timeoutId);
  }, [months, loading]);

  /* Role detection from URL and session */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRole = params.get("role");
    const isAuthenticated =
      sessionStorage.getItem("editor_authenticated") === "true";

    if (urlRole === ROLES.EDITOR) {
      if (isAuthenticated) {
        setRole(ROLES.EDITOR);
      } else {
        setShowPinModal(true);
      }
    } else if (urlRole === ROLES.VIEWER) {
      setRole(ROLES.VIEWER);
      sessionStorage.removeItem("editor_authenticated");
    } else {
      // Default to viewer if no URL param
      setRole(ROLES.VIEWER);
    }
  }, []);

  /* ── Role handlers ── */
  const handleRequestEditor = () => {
    const isAuthenticated =
      sessionStorage.getItem("editor_authenticated") === "true";
    if (isAuthenticated) {
      setRole(ROLES.EDITOR);
      // Update URL without reload
      const url = new URL(window.location);
      url.searchParams.set("role", ROLES.EDITOR);
      window.history.pushState({}, "", url);
    } else {
      setShowPinModal(true);
    }
  };

  const handleSwitchToViewer = () => {
    setRole(ROLES.VIEWER);
    // Update URL without reload
    const url = new URL(window.location);
    url.searchParams.set("role", ROLES.VIEWER);
    window.history.pushState({}, "", url);
  };

  const handlePinSuccess = () => {
    setRole(ROLES.EDITOR);
    // Update URL without reload
    const url = new URL(window.location);
    url.searchParams.set("role", ROLES.EDITOR);
    window.history.pushState({}, "", url);
  };

  const isEditor = role === ROLES.EDITOR;

  const openNew = () => {
    setEditingId(null);
    setForm(makeEmptyForm());
    setView("form");
  };

  const openEdit = (monthData) => {
    setEditingId(monthData.id);
    setForm({
      label: monthData.label,
      visits: String(monthData.visits),
      sessions: String(monthData.sessions),
      conversionRate: String(monthData.conversionRate),
      leads:
        monthData.leads !== undefined && monthData.leads !== ""
          ? String(monthData.leads)
          : "",
      targetVisits:
        monthData.targetVisits !== undefined && monthData.targetVisits !== ""
          ? String(monthData.targetVisits)
          : "",
      targetConversion:
        monthData.targetConversion !== undefined &&
        monthData.targetConversion !== ""
          ? String(monthData.targetConversion)
          : "",
      targetOpenRate:
        monthData.targetOpenRate !== undefined &&
        monthData.targetOpenRate !== ""
          ? String(monthData.targetOpenRate)
          : "",
      targetLeads:
        monthData.targetLeads !== undefined && monthData.targetLeads !== ""
          ? String(monthData.targetLeads)
          : "",
      note: monthData.note || "",
      campaigns: monthData.campaigns.map((c) => ({
        ...c,
        sent: String(c.sent),
        openRate: String(c.openRate),
        clickRate: String(c.clickRate),
      })),
    });
    setView("form");
  };

  const handleSave = (data) => {
    if (editingId) {
      setMonths((prev) =>
        prev.map((m) => (m.id === editingId ? { ...m, ...data } : m))
      );
      setSelectedId(editingId);
    } else {
      const id = `m-${Date.now()}`;
      setMonths((prev) => [...prev, { id, ...data }]);
      setSelectedId(id);
    }
    setView("dashboard");
  };

  const handleDelete = () => {
    if (!editingId) return;
    if (!window.confirm("Supprimer définitivement ce mois ?")) return;
    const remaining = months.filter((m) => m.id !== editingId);
    setMonths(remaining);
    setSelectedId(remaining[remaining.length - 1]?.id || "");
    setView("dashboard");
  };

  const handleImportCSV = (data) => {
    const id = `m-${Date.now()}`;
    const newMonth = { id, ...data };
    setMonths((prev) => [...prev, newMonth]);
    setSelectedId(id);
    setView("dashboard");
  };

  const backToDash = () => setView("dashboard");

  return (
    <div style={{ minHeight: "100vh" }}>
      {/* Nav */}
      <nav
        className="no-print"
        style={{
          background: "#FFF",
          borderBottom: "1px solid var(--border, #E2E0DB)",
          padding: "0 28px",
          height: 54,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", alignItems: "baseline" }}>
            <span
              style={{
                fontFamily: "var(--ff-disp,'Fraunces',serif)",
                fontSize: 17,
                fontWeight: 400,
                letterSpacing: "-0.01em",
              }}
            >
              Médéré
            </span>
            <span
              style={{
                fontSize: 13,
                color: "var(--text-3,#A9A7A3)",
                margin: "0 7px",
              }}
            >
              /
            </span>
            <span style={{ fontSize: 13, color: "var(--text-2,#6A6762)" }}>
              Marketing Board
            </span>
          </div>
          <div
            style={{
              height: 16,
              width: 1,
              background: "var(--border,#E2E0DB)",
            }}
          />
          <div style={{ display: "flex", gap: 2 }}>
            <button
              className={`tab ${view === "dashboard" ? "tab-on" : "tab-off"}`}
              onClick={backToDash}
            >
              <Ico.Chart /> Tableau de bord
            </button>
            {isEditor && (
              <button
                className={`tab ${
                  view === "form" && !editingId ? "tab-on" : "tab-off"
                }`}
                onClick={openNew}
              >
                <Ico.Plus /> Nouveau mois
              </button>
            )}
            {isEditor && (
              <button
                className="tab tab-off"
                onClick={() => setShowImportModal(true)}
              >
                <Ico.Upload /> Importer CSV
              </button>
            )}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Ico.Download /> Exporter PDF
          </button>
          <RoleBadge
            role={role}
            onRequestEditor={handleRequestEditor}
            onSwitchToViewer={handleSwitchToViewer}
          />
        </div>
      </nav>

      {/* Content */}
      <main style={{ padding: "28px 28px", maxWidth: 1060, margin: "0 auto" }}>
        {view === "dashboard" ? (
          <DashboardView
            months={months}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            onEdit={openEdit}
            onNew={openNew}
            isEditor={isEditor}
          />
        ) : form !== null ? (
          <FormView
            form={form}
            setForm={setForm}
            isNew={!editingId}
            onSave={handleSave}
            onDelete={handleDelete}
            onCancel={backToDash}
          />
        ) : null}
      </main>

      {/* Import Modal */}
      {showImportModal && (
        <ImportModal
          onClose={() => setShowImportModal(false)}
          onImport={handleImportCSV}
        />
      )}

      {/* PIN Modal */}
      {showPinModal && (
        <PinModal
          onClose={() => setShowPinModal(false)}
          onSuccess={handlePinSuccess}
        />
      )}
    </div>
  );
}
