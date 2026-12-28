export type UserRole = 'super_admin' | 'admin' | 'student';

export type AccountStatus = 'active' | 'inactive' | 'suspended';

export interface UserAccount {
  id: string;
  studentId?: string;
  fullName: string;
  username: string;
  role: UserRole;
  status: AccountStatus;
  groupName: string;
  avatarInitials: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface StudentProfile {
  id: string;
  studentId?: string;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  groupName: string;
  avatarInitials: string;
  dailyGoalAyahs: number;
  targetKhatams: number;
  streakDays: number;
  joinedAt: string;
  lastLoginAt?: string;
}

export type AccountAuditAction =
  | 'created'
  | 'updated'
  | 'activated'
  | 'deactivated'
  | 'suspended'
  | 'reactivated'
  | 'password_reset'
  | 'bulk_import'
  | 'group_created'
  | 'group_updated'
  | 'group_assigned'
  | 'group_transferred'
  | 'group_removed'
  | 'admin_created'
  | 'admin_updated'
  | 'admin_password_reset';

export interface AccountAuditLog {
  id: string;
  accountId: string;
  username: string;
  action: AccountAuditAction;
  previousSummary?: string;
  newSummary?: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  reason?: string;
  timestamp: string;
}

export interface AccountActorContext {
  actorId: string;
  actorName: string;
  actorRole: UserRole;
}

export interface CreateStudentInput {
  fullName: string;
  username: string;
  studentId: string;
  groupName: string;
  status?: AccountStatus;
  initialPassword?: string;
}

export interface UpdateStudentInput {
  fullName: string;
  username: string;
  studentId: string;
  groupName: string;
  reason?: string;
}

export interface CreateAdminInput {
  fullName: string;
  username: string;
  role: Extract<UserRole, 'admin' | 'super_admin'>;
  groupName?: string;
  status?: AccountStatus;
  initialPassword: string;
}

export interface UpdateAdminInput {
  fullName: string;
  username: string;
  role: Extract<UserRole, 'admin' | 'super_admin'>;
  groupName?: string;
  reason?: string;
}
