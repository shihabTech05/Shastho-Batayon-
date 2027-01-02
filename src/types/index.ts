export type Language = 'bn' | 'en';

export type MainTab = 'dashboard' | 'feed' | 'search' | 'jiggasha';
export type AppRoute =
  | MainTab
  | 'profile'
  | 'profile_info'
  | 'profile_reports'
  | 'profile_share'
  | 'profile_sync'
  | 'profile_privacy'
  | 'profile_helpline'
  | 'module_detail'
  | 'family'
  | 'doctor_view';

export interface LocalizedText {
  bn: string;
  en: string;
}

export interface LocationSelection {
  divisionId: string;
  districtId: string;
  upazilaId: string;
}

export interface Division {
  id: string;
  name: LocalizedText;
  districts: District[];
}

export interface District {
  id: string;
  name: LocalizedText;
  upazilas: Upazila[];
  x: number; // Schematic map X (0-1000)
  y: number; // Schematic map Y (0-1000)
}

export interface Upazila {
  id: string;
  name: LocalizedText;
  x: number;
  y: number;
}

export type FeedCategory =
  | 'all'
  | 'news'
  | 'vaccination'
  | 'guideline'
  | 'notice'
  | 'campaign';

export interface FeedItem {
  id: string;
  category: Exclude<FeedCategory, 'all'>;
  title: LocalizedText;
  summary: LocalizedText;
  body: LocalizedText;
  source: LocalizedText;
  date: string; // ISO date
  expiresAt?: string;
  urgent?: boolean;
  divisionId?: string; // undefined => national
  districtId?: string;
  upazilaId?: string;
  vaccinationMeta?: {
    applicableGroup: LocalizedText;
    scheduleWindow: LocalizedText;
    venue: LocalizedText;
    contact: string;
  };
  relatedSearchCategory?: SearchCategory;
  relatedQuery?: string;
  translationPending?: boolean; // Demonstrates unavailable translation fallback
}

export type SearchCategory = 'hospital' | 'doctor' | 'pharmacy' | 'ambulance';

export interface DirectoryItem {
  id: string;
  category: SearchCategory;
  name: LocalizedText;
  facilityType: LocalizedText;
  divisionId: string;
  districtId: string;
  upazilaId: string;
  address: LocalizedText;
  contact: string;
  hours: LocalizedText;
  updatedAt: string;
  stale?: boolean;
  mapX: number; // Schematic coordinates (0-1000)
  mapY: number;
  // Category-specific metadata
  services?: LocalizedText[];
  specialty?: LocalizedText;
  diseaseKeywords?: string[]; // Both EN and BN keywords
  hospitalName?: LocalizedText;
  freeMedicineNote?: LocalizedText;
  serviceArea?: LocalizedText;
  availabilityNote?: LocalizedText;
}

export interface UserProfile {
  id: string;
  mobile: string;
  name: string;
  dob: string;
  sex: 'female' | 'male' | 'other';
  divisionId: string;
  districtId: string;
  upazilaId: string;
  address?: string;
  bloodGroup?: string;
  avatarDataUrl?: string;
  consentTerms: boolean;
  consentRecords: boolean;
  consentTips?: boolean;
  isPriorCallerMatched?: boolean;
  createdAt: string;
}

export type ModuleId =
  | 'MOD-01'
  | 'MOD-02'
  | 'MOD-03'
  | 'MOD-04'
  | 'MOD-05'
  | 'MOD-06'
  | 'MOD-07';

export interface ReminderSetting {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'event';
  discreet: boolean;
  language: Language;
  dismissedIds: string[];
}

export interface VaccinationEntry {
  id: string;
  personId: string;
  vaccineName: LocalizedText;
  dueDate: string;
  completedDate?: string;
  status: 'upcoming' | 'completed' | 'missed';
  source: LocalizedText;
}

export type PeriodMood = 'calm' | 'happy' | 'tired' | 'anxious' | 'sad';
export type PeriodSymptom = 'headache' | 'cramps' | 'bloating' | 'backache' | 'fatigue' | 'acne';
export type PeriodFlowLevel = 'light' | 'medium' | 'heavy';
export type PeriodSpottingLevel = 'none' | 'light' | 'heavy';

export interface PeriodLogEntry {
  id: string;
  startDate: string;
  endDate?: string;
  mood?: PeriodMood;
  symptoms?: PeriodSymptom[];
  flow?: PeriodFlowLevel;
  spotting?: PeriodSpottingLevel;
  notes?: string;
}

export type PregnancySymptom =
  | 'nausea'
  | 'fatigue'
  | 'backache'
  | 'swelling'
  | 'heartburn'
  | 'headache'
  | 'insomnia'
  | 'cramping';

export interface PregnancyBpLog {
  id: string;
  systolic: number;
  diastolic: number;
  recordedAt: string;
}

export interface PregnancyWeightLog {
  id: string;
  weightKg: number;
  date: string;
}

export interface PregnancyData {
  edd: string; // Expected delivery date
  isClinicianConfirmed: boolean;
  notes?: string;
  appointments: { id: string; date: string; title: string; facility: string; done: boolean }[];
  kickCount?: number;
  kickDate?: string;
  kickUpdatedAt?: string;
  bpLogs?: PregnancyBpLog[];
  weightLogs?: PregnancyWeightLog[];
  mood?: PeriodMood;
  moodUpdatedAt?: string;
  symptoms?: PregnancySymptom[];
}

export interface DeliveryData {
  edd: string;
  preferredFacility: string;
  emergencyContact: string;
  reusedFromPregnancy: boolean;
  checklist: { id: string; label: LocalizedText; done: boolean }[];
  deliveredDate?: string;
}

export interface ChildProfile {
  id: string;
  linkedDependentId?: string;
  name: string;
  dob: string;
  sex: 'female' | 'male' | 'other';
  relationship: string;
  authorized: boolean;
  measurements: { id: string; date: string; heightCm?: number; weightKg?: number; source: 'manual' | 'report' }[];
  appointments: { id: string; date: string; title: string; done: boolean }[];
}

export interface ModuleState {
  enabledModules: ModuleId[];
  moduleOrder: ModuleId[];
  setupDone: Partial<Record<ModuleId, boolean>>;
  reminders: Record<ModuleId, ReminderSetting>;
  personReminders?: Record<string, ReminderSetting>;
  vaccination: {
    targetPersonId: string;
    dob: string;
    entries: VaccinationEntry[];
    lastUpdated: string;
  };
  period: {
    lastPeriodStart: string;
    cycleLength: number;
    periodLength: number;
    logs: PeriodLogEntry[];
  };
  tips: {
    interests: string[];
    ageGroup: string;
    paused: boolean;
    readTipIds?: string[];
  };
  pregnancy: PregnancyData;
  delivery: DeliveryData;
  child: {
    selectedChildId: string | null;
    profiles: ChildProfile[];
  };
  periodByPerson?: Record<string, ModuleState['period']>;
  pregnancyByPerson?: Record<string, PregnancyData>;
  deliveryByPerson?: Record<string, DeliveryData>;
}

export type FamilyPermissionScope = 'view_basic' | 'view_reports' | 'view_reminders';

export interface FamilyDependent {
  id: string;
  kind: 'dependent';
  name: string;
  relationship: string;
  dob: string;
  sex: 'female' | 'male' | 'other';
  authorizedNote: string;
  enabledModules: ModuleId[];
  notes?: string;
  vaccineCount: number;
  reportCount: number;
}

export interface FamilyInvitation {
  id: string;
  kind: 'member';
  mobile: string;
  name: string;
  relationship: string;
  sex?: 'female' | 'male' | 'other';
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';
  direction: 'outgoing' | 'incoming';
  scopes: FamilyPermissionScope[];
  sentAt: string;
  updatedAt: string;
  respondedByFixture?: string;
  sharedSummary?: {
    basicNote?: LocalizedText;
    vaccineUpcoming: string;
    latestReportTitle: string;
    remindersActive: number;
  };
}

export interface ExtractedField {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  comparableKey?: string; // e.g., 'hemoglobin', 'glucose_fasting'
  method?: string; // optional explicit lab method/condition (e.g. 'HPLC', 'ELISA', 'method A')
  numericValue?: number;
}

export type ReportStatus =
  | 'queued'
  | 'processing'
  | 'needs_review'
  | 'confirmed'
  | 'failed'
  | 'deleted';

export interface MedicalReport {
  id: string;
  ownerId?: string;
  personId: string; // user.id or dependent.id
  personName: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  hasOriginalBlob: boolean; // stored in IndexedDB
  sampleFixtureKey?: 'cbc' | 'sugar' | 'prescription' | 'lipid' | 'thyroid' | 'unknown';
  uploadedAt: string;
  reportDate: string;
  documentType: string;
  provider: string;
  status: ReportStatus;
  extractionSource: 'ai_sample_fixture' | 'manual' | 'none';
  extractedFields: ExtractedField[];
  uncertaintyNote?: LocalizedText;
  offlinePending?: boolean;
  storageError?: boolean;
}

export interface ShareAuditEvent {
  id: string;
  sessionId: string;
  timestamp: string;
  action: 'created' | 'viewed' | 'failed_code' | 'locked' | 'revoked' | 'expired';
  detail: LocalizedText;
}

export interface ShareHistorySnapshot {
  vaccinations: VaccinationEntry[];
  periodLogs?: PeriodLogEntry[];
  pregnancy?: {
    edd: string;
    isClinicianConfirmed: boolean;
    notes?: string;
    appointments: { id: string; date: string; title: string; facility: string; done: boolean }[];
  };
  delivery?: {
    edd: string;
    preferredFacility: string;
    deliveredDate?: string;
  };
  childHealth?: {
    dob: string;
    relationship: string;
    measurements: { id: string; date: string; heightCm?: number; weightKg?: number; source: 'manual' | 'report' }[];
    appointments: { id: string; date: string; title: string; done: boolean }[];
  };
}

export interface ShareSession {
  id: string; // opaque ref inside QR
  ownerId?: string;
  code: string; // separate 6-digit citizen-held code
  personId: string;
  personName: string;
  scope: 'full_history'; // Default full history per spec
  createdAt: string;
  expiresAt: string;
  status: 'active' | 'expired' | 'revoked' | 'locked';
  failedAttempts: number;
  reportIds: string[];
  historySnapshot?: ShareHistorySnapshot;
  audit: ShareAuditEvent[];
}

export type ChatLifecycleState =
  | 'new'
  | 'ai_responding'
  | 'human_requested'
  | 'queued'
  | 'assigned'
  | 'response_received'
  | 'failed_transfer'
  | 'closed';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai' | 'human' | 'system';
  text: string;
  timestamp: string;
  sourceLabel?: LocalizedText;
  sourceLink?: { label: LocalizedText; route: MainTab; searchCategory?: SearchCategory };
  isEmergency?: boolean;
  canEscalate?: boolean;
  pending?: boolean;
}

export interface ChatConversation {
  id: string;
  title: string;
  lifecycle: ChatLifecycleState;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  consentToShareContext: boolean;
  isGuest: boolean;
  lastQuestion?: string;
}

export interface SyncQueueItem {
  id: string;
  ownerId?: string;
  personId?: string;
  entityType: 'profile' | 'module' | 'report' | 'family';
  entityId: string;
  revision?: number;
  baseRevision?: number;
  fieldKey?: 'address' | 'name' | 'bloodGroup' | 'pregnancy.edd' | 'delivery.edd' | 'delivery.preferredFacility' | 'period.cycleLength' | 'other';
  summary: LocalizedText;
  createdAt: string;
  status: 'pending' | 'syncing' | 'failed' | 'conflict' | 'synced';
  retryCount: number;
  localValue?: string;
  remoteValue?: string;
  payload?: Record<string, unknown>;
  localPayload?: Record<string, unknown>;
  remotePayload?: Record<string, unknown>;
}

export interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  text: string;
}
