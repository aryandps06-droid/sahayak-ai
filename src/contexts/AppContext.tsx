import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { LOCALES, type TranslationDict } from '../locales';
import {
  api,
  getOfflineMode,
  getStoredToken,
  setStoredToken,
  subscribeOfflineMode,
} from '../services/api';
import type {
  HealthStatus,
  LanguageCode,
  SavedItem,
  SavedItemType,
  UserProfile,
} from '../types/app';

const LANG_KEY = 'sahayak_language';

interface AppContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationDict;
  user: UserProfile | null;
  setUser: (user: UserProfile | null) => void;
  logout: () => void;
  health: HealthStatus | null;
  isOfflineMode: boolean;
  refreshHealth: () => Promise<void>;
  savedItems: SavedItem[];
  refreshSaved: () => Promise<void>;
  isSaved: (itemType: SavedItemType, itemId: number) => boolean;
  toggleSave: (itemType: SavedItemType, itemId: number) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === 'hi' || stored === 'or' || stored === 'en') return stored;
    return 'en';
  });
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(() => getOfflineMode());
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await api.health();
      setHealth(h);
    } catch {
      // Backend may be offline during isolated frontend preview
    }
  }, []);

  const refreshSaved = useCallback(async () => {
    try {
      const list = await api.listSaved();
      setSavedItems(list);
    } catch {
      // Ignore if backend unreachable
    }
  }, []);

  const setUser = useCallback(
    (nextUser: UserProfile | null) => {
      setUserState(nextUser);
      void refreshSaved();
    },
    [refreshSaved],
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const unsub = subscribeOfflineMode((offline) => setIsOfflineMode(offline));
    const onOnline = () => {
      void refreshHealth();
      void refreshSaved();
    };
    const onOffline = () => setIsOfflineMode(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshHealth, refreshSaved]);

  useEffect(() => {
    void refreshHealth();
    void refreshSaved();
    if (getStoredToken()) {
      api
        .me()
        .then((profile) => {
          if (profile) setUserState(profile);
        })
        .catch(() => setStoredToken(null));
    }
  }, [refreshHealth, refreshSaved]);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUserState(null);
    void refreshSaved();
  }, [refreshSaved]);

  const isSaved = useCallback(
    (itemType: SavedItemType, itemId: number) =>
      savedItems.some((s) => s.item_type === itemType && s.item_id === itemId),
    [savedItems],
  );

  const toggleSave = useCallback(
    async (itemType: SavedItemType, itemId: number) => {
      if (isSaved(itemType, itemId)) {
        await api.unsaveItem(itemType, itemId);
        setSavedItems((prev) =>
          prev.filter((s) => !(s.item_type === itemType && s.item_id === itemId)),
        );
      } else {
        const created = await api.saveItem(itemType, itemId);
        setSavedItems((prev) => [
          created,
          ...prev.filter((s) => !(s.item_type === itemType && s.item_id === itemId)),
        ]);
      }
    },
    [isSaved],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      t: LOCALES[language],
      user,
      setUser,
      logout,
      health,
      isOfflineMode,
      refreshHealth,
      savedItems,
      refreshSaved,
      isSaved,
      toggleSave,
    }),
    [
      language,
      setLanguage,
      user,
      logout,
      health,
      isOfflineMode,
      refreshHealth,
      savedItems,
      refreshSaved,
      isSaved,
      toggleSave,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
