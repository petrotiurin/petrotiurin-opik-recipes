// Fictional records for "Marlowe Hill University". Nothing here is real.

export interface Room {
  id: string;
  hall: string;
  type: "single" | "double" | "studio";
  rentPerMonth: number;
  available: boolean;
}

export interface AidAward {
  studentId: string;
  name: string;
  aidYear: string;
  packages: { source: string; amount: number; status: "disbursed" | "pending" | "needs-documents" }[];
  balanceDue: number;
}

export interface StudentRecord {
  studentId: string;
  name: string;
  program: string;
  holds: string[];
  creditsEarned: number;
}

export const ROOMS: Room[] = [
  { id: "BIRCH-214", hall: "Birchwood Hall", type: "single", rentPerMonth: 780, available: true },
  { id: "BIRCH-301", hall: "Birchwood Hall", type: "double", rentPerMonth: 560, available: true },
  { id: "KEST-108", hall: "Kestrel Court", type: "studio", rentPerMonth: 1040, available: true },
  { id: "KEST-212", hall: "Kestrel Court", type: "single", rentPerMonth: 850, available: false },
  { id: "OAKL-020", hall: "Oakley House", type: "double", rentPerMonth: 520, available: true },
];

export const AID: AidAward[] = [
  {
    studentId: "S1042",
    name: "Dana Whitfield",
    aidYear: "2026-27",
    packages: [
      { source: "Marlowe Merit Grant", amount: 4000, status: "disbursed" },
      { source: "State Opportunity Loan", amount: 3500, status: "needs-documents" },
    ],
    balanceDue: 1850,
  },
  {
    studentId: "S2077",
    name: "Tomas Okafor",
    aidYear: "2026-27",
    packages: [{ source: "Marlowe Merit Grant", amount: 2500, status: "pending" }],
    balanceDue: 0,
  },
];

export const STUDENTS: StudentRecord[] = [
  {
    studentId: "S1042",
    name: "Dana Whitfield",
    program: "BSc Environmental Science",
    // The unpaid balance above is what puts this hold on the account.
    holds: ["Bursar: unpaid balance"],
    creditsEarned: 62,
  },
  {
    studentId: "S2077",
    name: "Tomas Okafor",
    program: "BA History",
    holds: [],
    creditsEarned: 31,
  },
];
