/** User roles in the system. */
export type Role = 'aluno' | 'orientador' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  isOnline?: boolean;
  lastSeen?: any; // Firestore Timestamp
  isActive?: boolean;
}

export interface Team {
  id: string;
  name: string;
  topic: string;
  advisorId: string;
  studentEmails: string[];
}

export interface TeamFile {
  id: string;
  teamId: string;
  name: string;
  originalName: string;
  url: string;
  storagePath: string;
  fileSize: number;
  createdAt: string;
  status: 'pending' | 'reviewed' | 'approved';
  fileType: string;
  authorName: string;
  authorId: string;
}

export interface Message {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

export interface Meeting {
  id: string;
  teamId: string;
  teamName: string;
  title: string;
  description?: string;
  /** ISO date string, e.g. "2025-07-10" */
  date: string;
  /** "HH:MM" format */
  startTime: string;
  /** "HH:MM" format */
  endTime: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}
