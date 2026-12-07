/** Demo data for the Directory Owner portal (Texas Spine Network). Totals only: no patient data anywhere. */

export const DIRECTORY_NAME = "Texas Spine Network";
export const OWNER = { name: "Marcus Hale", email: "marcus.hale@texasspine.com", phone: "(512) 555-0142", description: "Spine and orthopedic specialists across Texas" };

export const SPECIALTIES = ["Chiropractic", "Pain management", "Orthopedics", "Spine surgery", "Physical therapy", "Neurology"] as const;

export type ProviderStatus = "Active" | "Invited" | "Disabled";

export interface Location { city: string; address: string }
export interface Outcomes { completed: number; scheduled: number; noShow: number; cancelled: number }
export interface AttorneyRef { attorney: string; referrals: number; completed: number; scheduled: number; noShow: number; cancelled: number; last: string }

export interface Provider {
  id: string;
  name: string;
  clinic: string;
  specialty: string;
  phone: string;
  email: string;
  services: string[];
  locations: Location[];
  status: ProviderStatus;
  since: string;
  /** Referrals in the last 30 days through this directory. */
  outcomes: Outcomes;
  /** Referrals in the last 30 days through other directories (0 when only listed here). */
  otherDirRefs: number;
  /** Other directories this provider is also listed in. */
  otherDirs: number;
  byAttorney: AttorneyRef[];
  treatments: { name: string; completed: number; scheduled: number; noShow: number }[];
}

export interface Attorney { initials: string; name: string; firm: string; referrals: number; last: string }

export const ATTORNEYS: Attorney[] = [
  { initials: "JC", name: "Jordan Cole", firm: "Cole & Partners Law", referrals: 17, last: "Nov 24" },
  { initials: "AR", name: "Alicia Reyes", firm: "Reyes Injury Law", referrals: 15, last: "Nov 23" },
  { initials: "DW", name: "Daniel Webb", firm: "Webb Trial Group", referrals: 9, last: "Nov 21" },
  { initials: "PN", name: "Priya Nair", firm: "Nair Legal", referrals: 7, last: "Nov 19" },
  { initials: "SW", name: "Sam Whitaker", firm: "Whitaker & Lowe", referrals: 5, last: "Nov 14" },
  { initials: "GL", name: "Grace Liu", firm: "Liu Law Group", referrals: 4, last: "Nov 12" },
  { initials: "RD", name: "Rosa Delgado", firm: "Delgado Law", referrals: 4, last: "Nov 6" },
  { initials: "OH", name: "Omar Haddad", firm: "Haddad & Associates", referrals: 1, last: "Nov 3" },
  { initials: "MT", name: "Mei Tanaka", firm: "Tanaka Law", referrals: 1, last: "Oct 28" },
];
export const ATTORNEYS_TOTAL = 19;
export const firmOf = (name: string) => ATTORNEYS.find((a) => a.name === name)?.firm ?? "";

export const REFERRALS_OVER_TIME = [
  { label: "Oct 26", range: "Oct 26–28", v: 4 },
  { label: "Oct 29", range: "Oct 29–31", v: 5 },
  { label: "Nov 1", range: "Nov 1–3", v: 7 },
  { label: "Nov 4", range: "Nov 4–6", v: 6 },
  { label: "Nov 7", range: "Nov 7–9", v: 8 },
  { label: "Nov 10", range: "Nov 10–12", v: 9 },
  { label: "Nov 13", range: "Nov 13–15", v: 5 },
  { label: "Nov 16", range: "Nov 16–18", v: 7 },
  { label: "Nov 19", range: "Nov 19–21", v: 6 },
  { label: "Nov 22", range: "Nov 22–24", v: 6 },
];

const ar = (attorney: string, referrals: number, completed: number, scheduled: number, noShow: number, cancelled: number, last: string): AttorneyRef => ({ attorney, referrals, completed, scheduled, noShow, cancelled, last });

export const INITIAL_PROVIDERS: Provider[] = [
  {
    id: "priya-raman", name: "Dr. Priya Raman", clinic: "Lone Star Pain Specialists", specialty: "Pain management",
    phone: "(512) 555-0101", email: "p.raman@lonestarpain.com", services: ["Epidural injections", "Nerve blocks", "Pain evaluation"],
    locations: [
      { city: "Austin, TX", address: "1200 Barton Springs Rd, Austin, TX 78704" },
      { city: "Cedar Park, TX", address: "1401 Discovery Blvd, Cedar Park, TX 78613" },
      { city: "Round Rock, TX", address: "2200 N Mays St, Round Rock, TX 78664" },
    ],
    status: "Active", since: "Oct 2, 2026", outcomes: { completed: 10, scheduled: 3, noShow: 2, cancelled: 1 }, otherDirRefs: 9, otherDirs: 1,
    byAttorney: [ar("Jordan Cole", 6, 4, 1, 1, 0, "Nov 12"), ar("Alicia Reyes", 4, 3, 1, 0, 0, "Nov 9"), ar("Daniel Webb", 3, 2, 0, 1, 0, "Nov 4"), ar("Priya Nair", 2, 1, 1, 0, 0, "Oct 28"), ar("Rosa Delgado", 1, 0, 0, 0, 1, "Oct 20")],
    treatments: [{ name: "Epidural injections", completed: 5, scheduled: 1, noShow: 1 }, { name: "Nerve blocks", completed: 3, scheduled: 1, noShow: 1 }, { name: "Pain evaluation", completed: 2, scheduled: 1, noShow: 1 }],
  },
  {
    id: "marcus-webb", name: "Dr. Marcus Webb", clinic: "Capital Ortho Group", specialty: "Orthopedics",
    phone: "(512) 555-0117", email: "m.webb@capitalortho.com", services: ["Joint injections", "Fracture care", "Sports medicine"],
    locations: [
      { city: "Austin, TX", address: "3801 N Lamar Blvd, Austin, TX 78756" },
      { city: "Georgetown, TX", address: "1000 W University Ave, Georgetown, TX 78628" },
    ],
    status: "Active", since: "Oct 4, 2026", outcomes: { completed: 8, scheduled: 3, noShow: 2, cancelled: 0 }, otherDirRefs: 15, otherDirs: 2,
    byAttorney: [ar("Alicia Reyes", 4, 3, 1, 0, 0, "Nov 21"), ar("Jordan Cole", 4, 2, 1, 1, 0, "Nov 18"), ar("Sam Whitaker", 3, 2, 1, 0, 0, "Nov 10"), ar("Grace Liu", 2, 1, 0, 1, 0, "Nov 2")],
    treatments: [{ name: "Joint injections", completed: 4, scheduled: 1, noShow: 1 }, { name: "Fracture care", completed: 2, scheduled: 1, noShow: 1 }, { name: "Sports medicine", completed: 2, scheduled: 1, noShow: 0 }],
  },
  {
    id: "james-okafor", name: "Dr. James Okafor", clinic: "Texas Spine Center", specialty: "Spine surgery",
    phone: "(210) 555-0133", email: "j.okafor@texasspinecenter.com", services: ["Spinal fusion", "Discectomy", "Surgical consult"],
    locations: [{ city: "San Antonio, TX", address: "7979 Wurzbach Rd, San Antonio, TX 78229" }],
    status: "Active", since: "Oct 6, 2026", outcomes: { completed: 7, scheduled: 2, noShow: 1, cancelled: 0 }, otherDirRefs: 4, otherDirs: 1,
    byAttorney: [ar("Jordan Cole", 3, 2, 1, 0, 0, "Nov 20"), ar("Daniel Webb", 3, 2, 0, 1, 0, "Nov 15"), ar("Alicia Reyes", 2, 2, 0, 0, 0, "Nov 8"), ar("Rosa Delgado", 2, 1, 1, 0, 0, "Nov 6")],
    treatments: [{ name: "Surgical consult", completed: 4, scheduled: 1, noShow: 1 }, { name: "Spinal fusion", completed: 2, scheduled: 1, noShow: 0 }, { name: "Discectomy", completed: 1, scheduled: 0, noShow: 0 }],
  },
  {
    id: "hannah-lee", name: "Dr. Hannah Lee", clinic: "Move Well Physical Therapy", specialty: "Physical therapy",
    phone: "", email: "h.lee@movewellpt.com", services: ["Manual therapy", "Post-surgical rehab", "Strength training"],
    locations: [
      { city: "Austin, TX", address: "5000 Burnet Rd, Austin, TX 78756" },
      { city: "Pflugerville, TX", address: "1500 W Pecan St, Pflugerville, TX 78660" },
      { city: "Round Rock, TX", address: "401 Sundance Pkwy, Round Rock, TX 78681" },
      { city: "Georgetown, TX", address: "3010 Williams Dr, Georgetown, TX 78628" },
    ],
    status: "Active", since: "Oct 9, 2026", outcomes: { completed: 6, scheduled: 2, noShow: 0, cancelled: 0 }, otherDirRefs: 0, otherDirs: 0,
    byAttorney: [ar("Jordan Cole", 2, 2, 0, 0, 0, "Nov 22"), ar("Priya Nair", 2, 1, 1, 0, 0, "Nov 19"), ar("Grace Liu", 2, 1, 1, 0, 0, "Nov 12"), ar("Alicia Reyes", 2, 2, 0, 0, 0, "Nov 5")],
    treatments: [{ name: "Post-surgical rehab", completed: 3, scheduled: 1, noShow: 0 }, { name: "Manual therapy", completed: 2, scheduled: 1, noShow: 0 }, { name: "Strength training", completed: 1, scheduled: 0, noShow: 0 }],
  },
  {
    id: "aisha-rahman", name: "Dr. Aisha Rahman", clinic: "Rahman Pain Clinic", specialty: "Pain management",
    phone: "(512) 555-0148", email: "a.rahman@rahmanpain.com", services: ["Nerve blocks", "Medication management"],
    locations: [
      { city: "Cedar Park, TX", address: "1101 Cypress Creek Rd, Cedar Park, TX 78613" },
      { city: "Austin, TX", address: "6200 Bee Cave Rd, Austin, TX 78746" },
    ],
    status: "Active", since: "Oct 12, 2026", outcomes: { completed: 4, scheduled: 2, noShow: 1, cancelled: 0 }, otherDirRefs: 7, otherDirs: 1,
    byAttorney: [ar("Alicia Reyes", 2, 1, 1, 0, 0, "Nov 23"), ar("Jordan Cole", 2, 1, 0, 1, 0, "Nov 17"), ar("Omar Haddad", 1, 1, 0, 0, 0, "Nov 3"), ar("Priya Nair", 1, 1, 0, 0, 0, "Oct 30"), ar("Mei Tanaka", 1, 0, 1, 0, 0, "Oct 28")],
    treatments: [{ name: "Nerve blocks", completed: 3, scheduled: 1, noShow: 1 }, { name: "Medication management", completed: 1, scheduled: 1, noShow: 0 }],
  },
  {
    id: "samuel-ortiz", name: "Dr. Samuel Ortiz", clinic: "Hill Country Neurology", specialty: "Neurology",
    phone: "(512) 555-0162", email: "s.ortiz@hillcountryneuro.com", services: ["EMG studies", "Nerve conduction studies", "Neurology consult"],
    locations: [{ city: "Georgetown, TX", address: "2201 Scenic Dr, Georgetown, TX 78626" }],
    status: "Disabled", since: "Oct 16, 2026", outcomes: { completed: 3, scheduled: 0, noShow: 1, cancelled: 1 }, otherDirRefs: 0, otherDirs: 0,
    byAttorney: [ar("Jordan Cole", 2, 1, 0, 1, 0, "Nov 13"), ar("Daniel Webb", 2, 2, 0, 0, 0, "Nov 7"), ar("Sam Whitaker", 1, 0, 0, 0, 1, "Oct 31")],
    treatments: [{ name: "Neurology consult", completed: 2, scheduled: 0, noShow: 1 }, { name: "EMG studies", completed: 1, scheduled: 0, noShow: 0 }],
  },
  {
    id: "tom-bryant", name: "Dr. Tom Bryant", clinic: "Bryant Chiropractic", specialty: "Chiropractic",
    phone: "(512) 555-0175", email: "tom@bryantchiro.com", services: ["Spinal adjustment", "Soft tissue therapy"],
    locations: [
      { city: "Pflugerville, TX", address: "200 E Pecan St, Pflugerville, TX 78660" },
      { city: "Round Rock, TX", address: "1100 S IH 35, Round Rock, TX 78664" },
    ],
    status: "Active", since: "Oct 20, 2026", outcomes: { completed: 2, scheduled: 1, noShow: 1, cancelled: 0 }, otherDirRefs: 0, otherDirs: 0,
    byAttorney: [ar("Daniel Webb", 1, 1, 0, 0, 0, "Nov 16"), ar("Rosa Delgado", 1, 0, 1, 0, 0, "Nov 6"), ar("Sam Whitaker", 1, 1, 0, 0, 0, "Nov 1"), ar("Grace Liu", 1, 0, 0, 1, 0, "Oct 29")],
    treatments: [{ name: "Spinal adjustment", completed: 2, scheduled: 1, noShow: 0 }, { name: "Soft tissue therapy", completed: 0, scheduled: 0, noShow: 1 }],
  },
  {
    id: "elena-cruz", name: "Dr. Elena Cruz", clinic: "Cruz Family Chiropractic", specialty: "Chiropractic",
    phone: "(512) 555-0188", email: "elena@cruzchiro.com", services: ["Spinal adjustment", "Rehab exercises"],
    locations: [{ city: "Round Rock, TX", address: "310 W Main St, Round Rock, TX 78664" }],
    status: "Active", since: "Nov 20, 2026", outcomes: { completed: 0, scheduled: 0, noShow: 0, cancelled: 0 }, otherDirRefs: 0, otherDirs: 0, byAttorney: [], treatments: [],
  },
  {
    id: "naomi-patel", name: "Dr. Naomi Patel", clinic: "Patel Spine and Rehab", specialty: "Physical therapy",
    phone: "(972) 555-0119", email: "n.patel@patelspine.com", services: ["Physical therapy", "Post-surgical rehab"],
    locations: [
      { city: "Plano, TX", address: "5800 Legacy Dr, Plano, TX 75024" },
      { city: "Dallas, TX", address: "4500 Mockingbird Ln, Dallas, TX 75205" },
    ],
    status: "Invited", since: "Dec 1, 2026", outcomes: { completed: 0, scheduled: 0, noShow: 0, cancelled: 0 }, otherDirRefs: 0, otherDirs: 0, byAttorney: [], treatments: [],
  },
  {
    id: "carlos-mendez", name: "Dr. Carlos Mendez", clinic: "Mendez Neurology Group", specialty: "Neurology",
    phone: "(713) 555-0127", email: "c.mendez@mendezneuro.com", services: ["Neurology consult", "Headache care"],
    locations: [{ city: "Houston, TX", address: "6400 Fannin St, Houston, TX 77030" }],
    status: "Invited", since: "Nov 14, 2026", outcomes: { completed: 0, scheduled: 0, noShow: 0, cancelled: 0 }, otherDirRefs: 0, otherDirs: 0, byAttorney: [], treatments: [],
  },
];

export const initials = (name: string) =>
  name.replace(/^Dr\.?\s+/i, "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "—";

export const total = (o: Outcomes) => o.completed + o.scheduled + o.noShow + o.cancelled;
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/** Rows in the demo CSV that the import flow walks through. */
export interface ImportRow {
  row: number;
  name: string;
  clinic: string;
  specialty: string;
  city: string;
  phone: string;
  email: string;
  services: string[];
  state: "ready" | "listed" | "fix";
  problem?: { key: "phone" | "name" | "specialty" | "email"; message: string };
}

const READY_SEED: [string, string, string, string, string[]][] = [
  ["Dr. Naomi Park", "Austin Orthopedic Group", "Orthopedics", "Austin, TX", ["Joint injections", "Fracture care", "Bracing"]],
  ["Dr. Luis Ferrer", "Round Rock Pain Center", "Pain management", "Round Rock, TX", ["Nerve blocks", "Pain evaluation"]],
  ["Dr. Grace Kim", "Lakeline Physical Therapy", "Physical therapy", "Austin, TX", ["Manual therapy", "Dry needling", "Gait training"]],
  ["Dr. Omar Siddiqui", "Cedar Park Neurology", "Neurology", "Cedar Park, TX", ["EMG testing", "Neurology consult"]],
  ["Dr. Julia Wen", "Georgetown Chiropractic", "Chiropractic", "Georgetown, TX", ["Spinal adjustment", "Massage"]],
  ["Dr. Priya Nair", "Hill Country Spine", "Spine surgery", "Pflugerville, TX", ["Spinal fusion", "Discectomy", "Surgical consult"]],
  ["Dr. Sam Torres", "Torres Orthopedics", "Orthopedics", "Austin, TX", ["Joint injections"]],
];
const FIRST = ["Alan", "Maya", "Jonah", "Lucia", "Ravi", "Erin", "Felix", "Nora", "Theo", "Iris", "Owen", "Sara", "Hugo", "Lena", "Mateo", "Ruth", "Ivan", "Zoe", "Caleb", "Dana", "Ezra", "Gina", "Henry", "Jade", "Kurt", "Lila", "Milo", "Nina", "Oscar", "Pia", "Quinn", "Rosa", "Sean", "Tara", "Uma"];
const LAST = ["Brooks", "Castillo", "Dunn", "Ellis", "Ford", "Garza", "Hayes", "Ibarra", "Jensen", "Klein", "Lowe", "Moss", "Nolan", "Ochoa", "Price", "Quint", "Reed", "Shah", "Tate", "Underwood", "Vance", "Wolfe", "Young", "Zamora", "Abbott", "Blake", "Cobb", "Drake", "Estes", "Frye", "Gill", "Holt", "Irwin", "Joyce", "Kerr"];
const CITIES = ["Austin, TX", "Round Rock, TX", "Cedar Park, TX", "Georgetown, TX", "Pflugerville, TX", "San Antonio, TX"];

export function demoImportRows(): ImportRow[] {
  const rows: ImportRow[] = [];
  let n = 2;
  for (const [name, clinic, specialty, city, services] of READY_SEED) {
    rows.push({ row: n++, name, clinic, specialty, city, phone: "(512) 555-01" + String(n).padStart(2, "0"), email: name.split(" ").pop()!.toLowerCase() + "@clinic.com", services, state: "ready" });
  }
  for (let i = 0; rows.length < 42; i++) {
    const sp = SPECIALTIES[i % SPECIALTIES.length];
    const nm = `Dr. ${FIRST[i]} ${LAST[i]}`;
    rows.push({ row: n++, name: nm, clinic: `${LAST[i]} ${sp === "Chiropractic" ? "Chiropractic" : sp === "Physical therapy" ? "Physical Therapy" : "Clinic"}`, specialty: sp, city: CITIES[i % CITIES.length], phone: `(512) 555-0${200 + i}`, email: `${FIRST[i].toLowerCase()}@${LAST[i].toLowerCase()}clinic.com`, services: [sp === "Chiropractic" ? "Spinal adjustment" : sp === "Neurology" ? "Neurology consult" : "Evaluation"], state: "ready" });
  }
  rows.push({ row: n++, name: "Dr. Priya Raman", clinic: "Lone Star Pain Specialists", specialty: "Pain management", city: "Austin, TX", phone: "(512) 555-0101", email: "p.raman@lonestarpain.com", services: ["Epidural injections"], state: "listed" });
  rows.push({ row: n++, name: "Dr. Marcus Webb", clinic: "Capital Ortho Group", specialty: "Orthopedics", city: "Austin, TX", phone: "(512) 555-0117", email: "m.webb@capitalortho.com", services: ["Joint injections"], state: "listed" });
  rows.push({ row: 7, name: "Dr. Anil Rao", clinic: "Lakeline Orthopedics", specialty: "Orthopedics", city: "Austin, TX", phone: "555-01", email: "a.rao@lakelineortho.com", services: ["Joint injections"], state: "fix", problem: { key: "phone", message: "Phone number is not valid" } });
  rows.push({ row: 11, name: "", clinic: "Cedar Park Neurology", specialty: "Neurology", city: "Cedar Park, TX", phone: "(512) 555-0191", email: "info@cpneuro.com", services: ["Neurology consult"], state: "fix", problem: { key: "name", message: "Provider name is missing" } });
  rows.push({ row: 14, name: "Dr. Beth Moore", clinic: "Moore Heart Care", specialty: "Cardiology", city: "Austin, TX", phone: "(512) 555-0102", email: "b.moore@mooreheart.com", services: ["Cardiac consult"], state: "fix", problem: { key: "specialty", message: "Specialty isn’t recognised" } });
  rows.push({ row: 19, name: "Dr. Carl Ruiz", clinic: "Ruiz Spine Care", specialty: "Spine surgery", city: "San Antonio, TX", phone: "(210) 555-0144", email: "c.ruiz@", services: ["Surgical consult"], state: "fix", problem: { key: "email", message: "Email address is not valid" } });
  return rows;
}

export function validateImportRow(r: ImportRow): ImportRow["problem"] | undefined {
  if (!r.name.trim()) return { key: "name", message: "Provider name is missing" };
  if (!(SPECIALTIES as readonly string[]).includes(r.specialty)) return { key: "specialty", message: "Specialty isn’t recognised" };
  if (r.phone.replace(/\D/g, "").length < 10) return { key: "phone", message: "Phone number is not valid" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) return { key: "email", message: "Email address is not valid" };
  return undefined;
}

export type NoteKind = "action" | "update";
export interface DirNotification {
  id: string;
  group: "Needs your action" | "Today" | "Yesterday" | "Earlier";
  who: string;
  initials: string;
  c: number;
  title?: string;
  text: string;
  time: string;
  unread: boolean;
  tone?: "danger" | "brand";
  to: string;
}

export const NOTIFICATIONS: DirNotification[] = [
  { id: "n1", group: "Needs your action", who: "Case Watch", initials: "CW", c: 1, title: "Import finished with skipped rows", text: "42 providers added, 6 skipped. Review the skipped rows and upload them again.", time: "3h ago", unread: true, tone: "danger", to: "/directory/providers/import" },
  { id: "n2", group: "Needs your action", who: "Dr. Hannah Lee", initials: "HL", c: 5, title: "Phone number missing", text: "Add a phone number so attorneys can reach Move Well Physical Therapy.", time: "12 days ago", unread: true, tone: "danger", to: "/directory/providers/hannah-lee?edit=1" },
  { id: "n3", group: "Today", who: "Dr. Priya Raman", initials: "PR", c: 8, text: "Received a new referral from Cole & Partners Law.", time: "2h ago", unread: true, tone: "brand", to: "/directory/analytics/providers?p=priya-raman" },
  { id: "n4", group: "Today", who: "Dr. Marcus Webb", initials: "MW", c: 2, text: "Received a new referral from Reyes Injury Law.", time: "4h ago", unread: true, tone: "brand", to: "/directory/analytics/providers?p=marcus-webb" },
  { id: "n5", group: "Today", who: "Grace Liu", initials: "GL", c: 3, text: "Liu Law Group sent its first referral to your directory.", time: "6h ago", unread: true, tone: "brand", to: "/directory/analytics/attorneys" },
  { id: "n6", group: "Yesterday", who: "Marcus Hale", initials: "MH", c: 4, text: "You turned off the listing for Dr. Samuel Ortiz. He keeps his account and his current patients.", time: "1 day ago", unread: false, to: "/directory/providers/samuel-ortiz" },
  { id: "n7", group: "Yesterday", who: "Case Watch", initials: "CW", c: 1, text: "Dr. Naomi Patel was added to your directory. New providers appear to attorneys as B-tier.", time: "1 day ago", unread: false, to: "/directory/providers/naomi-patel" },
  { id: "n8", group: "Earlier", who: "Marcus Hale", initials: "MH", c: 4, text: "You turned on the listing for Dr. James Okafor. Attorneys can find him again.", time: "Nov 17", unread: false, to: "/directory/providers/james-okafor" },
  { id: "n9", group: "Earlier", who: "Case Watch", initials: "CW", c: 1, text: "Your directory details were updated by the Case Watch admin.", time: "Nov 16", unread: false, to: "/directory/settings" },
  { id: "n10", group: "Earlier", who: "Case Watch", initials: "CW", c: 1, text: "Dr. Carlos Mendez was added to your directory.", time: "Nov 14", unread: false, to: "/directory/providers/carlos-mendez" },
  { id: "n11", group: "Earlier", who: "Case Watch", initials: "CW", c: 1, text: "Your Case Watch directory account was set up.", time: "Oct 1", unread: false, to: "/directory/settings" },
];
