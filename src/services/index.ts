import type {
  IAccountService,
  IAuthService,
  IBookmarkService,
  ICompetitionService,
  IProfileService,
  IRecitationService,
} from './interfaces';
import { mockAccountService } from './mock/accountService';
import { mockBookmarkService } from './mock/bookmarkService';
import { mockCompetitionService } from './mock/competitionService';
import { mockAuthService } from './mock/mockAuthService';
import { mockProfileService } from './mock/profileService';
import { mockRecitationService } from './mock/recitationService';

/**
 * Unified service registry.
 * When Supabase is connected in a later phase, swap implementations here
 * based on SERVICE_CONFIG.provider without touching UI code.
 */
export interface AppServices {
  auth: IAuthService;
  accounts: IAccountService;
  profile: IProfileService;
  recitation: IRecitationService;
  bookmarks: IBookmarkService;
  competition: ICompetitionService;
}

export const services: AppServices = {
  auth: mockAuthService,
  accounts: mockAccountService,
  profile: mockProfileService,
  recitation: mockRecitationService,
  bookmarks: mockBookmarkService,
  competition: mockCompetitionService,
};
