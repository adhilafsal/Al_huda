import { INITIAL_BOOKMARKS } from '../../data/mockData';
import type { Bookmark, CreateBookmarkInput } from '../../types';
import type { IBookmarkService } from '../interfaces';
import { readStorage, writeStorage } from '../storage';

const BOOKMARKS_KEY = 'bookmarks';

export const mockBookmarkService: IBookmarkService = {
  async getBookmarks(): Promise<Bookmark[]> {
    const bookmarks = readStorage<Bookmark[]>(BOOKMARKS_KEY, INITIAL_BOOKMARKS);
    return [...bookmarks].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async addBookmark(input: CreateBookmarkInput): Promise<Bookmark> {
    const bookmarks = readStorage<Bookmark[]>(BOOKMARKS_KEY, INITIAL_BOOKMARKS);
    const next: Bookmark = {
      id: `bm-${Date.now()}`,
      studentId: 'student-1',
      surahNumber: input.surahNumber,
      ayahNumber: input.ayahNumber,
      label: input.label.trim(),
      note: input.note?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    writeStorage(BOOKMARKS_KEY, [next, ...bookmarks]);
    return next;
  },

  async removeBookmark(id: string): Promise<void> {
    const bookmarks = readStorage<Bookmark[]>(BOOKMARKS_KEY, INITIAL_BOOKMARKS);
    writeStorage(
      BOOKMARKS_KEY,
      bookmarks.filter((item) => item.id !== id),
    );
  },
};
