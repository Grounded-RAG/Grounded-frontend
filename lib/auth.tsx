"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, authenticateWithApiKey, listWorkspaces } from "@/lib/api";
import type { AuthSmokeResponse, EmailAuthResponse, Workspace } from "@/lib/types";

const API_KEY_STORAGE_KEY = "grounded_api_key";
const WORKSPACE_ID_STORAGE_KEY = "grounded_workspace_id";
const WORKSPACE_NAME_STORAGE_KEY = "grounded_workspace_name";
const WORKSPACE_SLUG_STORAGE_KEY = "grounded_workspace_slug";

function readStorage(key: string) {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(key);
}

function writeStorage(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  if (value === null) window.localStorage.removeItem(key);
  else window.localStorage.setItem(key, value);
}

interface AuthContextValue {
  apiKey: string | null;
  auth: AuthSmokeResponse | null;
  isLoading: boolean;
  authError: string | null;
  retryAuth: () => void;
  workspaces: Workspace[];
  workspaceId: string | null;
  workspaceName: string | null;
  workspaceSlug: string | null;
  signInWithApiKey: (apiKey: string) => Promise<AuthSmokeResponse>;
  acceptEmailAuth: (response: EmailAuthResponse) => void;
  refreshWorkspaces: () => Promise<Workspace[]>;
  setWorkspace: (workspaceId: string | null, workspaceName?: string | null, workspaceSlug?: string | null) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [apiKey, setApiKey] = useState<string | null>(() => readStorage(API_KEY_STORAGE_KEY));
  const [auth, setAuth] = useState<AuthSmokeResponse | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(() => readStorage(WORKSPACE_ID_STORAGE_KEY));
  const [workspaceName, setWorkspaceName] = useState<string | null>(() => readStorage(WORKSPACE_NAME_STORAGE_KEY));
  const [workspaceSlug, setWorkspaceSlug] = useState<string | null>(() => readStorage(WORKSPACE_SLUG_STORAGE_KEY));
  const [isLoading, setIsLoading] = useState(Boolean(apiKey));
  const [authError, setAuthError] = useState<string | null>(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const retryAuth = useCallback(() => setRestoreAttempt((value) => value + 1), []);

  const setWorkspace = useCallback((nextWorkspaceId: string | null, nextWorkspaceName?: string | null, nextWorkspaceSlug?: string | null) => {
    setWorkspaceId(nextWorkspaceId);
    setWorkspaceName(nextWorkspaceName ?? null);
    setWorkspaceSlug(nextWorkspaceSlug ?? null);
    writeStorage(WORKSPACE_ID_STORAGE_KEY, nextWorkspaceId);
    writeStorage(WORKSPACE_NAME_STORAGE_KEY, nextWorkspaceName ?? null);
    writeStorage(WORKSPACE_SLUG_STORAGE_KEY, nextWorkspaceSlug ?? null);
  }, []);

  const refreshWorkspaces = useCallback(async () => {
    if (!apiKey) return [];
    const rows = await listWorkspaces(apiKey);
    setWorkspaces(rows);
    const selected = rows.find((workspace) => workspace.workspace_id === workspaceId) ?? rows[0];
    if (selected && selected.workspace_id !== workspaceId) {
      setWorkspace(selected.workspace_id, selected.name, selected.slug);
    }
    return rows;
  }, [apiKey, setWorkspace, workspaceId]);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      if (!apiKey) {
        setIsLoading(false);
        setAuth(null);
        return;
      }
      setIsLoading(true);
      setAuthError(null);
      try {
        const authenticated = await authenticateWithApiKey(apiKey);
        if (cancelled) return;
        setAuth(authenticated);
        const rows = await listWorkspaces(apiKey);
        if (cancelled) return;
        setWorkspaces(rows);
        const selected = rows.find((workspace) => workspace.workspace_id === workspaceId) ?? rows[0];
        if (selected) setWorkspace(selected.workspace_id, selected.name, selected.slug);
      } catch (error) {
        if (!cancelled) {
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            writeStorage(API_KEY_STORAGE_KEY, null);
            setApiKey(null);
            setAuth(null);
            setWorkspaces([]);
            setWorkspace(null);
          } else {
            setAuthError("The app could not reconnect. Your sign-in is saved. Try again when the service is available.");
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void restore();
    return () => { cancelled = true; };
  }, [apiKey, restoreAttempt]);

  const signInWithApiKey = useCallback(async (rawApiKey: string) => {
    const trimmed = rawApiKey.trim();
    const authenticated = await authenticateWithApiKey(trimmed);
    writeStorage(API_KEY_STORAGE_KEY, trimmed);
    setApiKey(trimmed);
    setAuth(authenticated);
    const rows = await listWorkspaces(trimmed);
    setWorkspaces(rows);
    const selected = rows[0];
    if (selected) setWorkspace(selected.workspace_id, selected.name, selected.slug);
    return authenticated;
  }, [setWorkspace]);

  const acceptEmailAuth = useCallback((response: EmailAuthResponse) => {
    writeStorage(API_KEY_STORAGE_KEY, response.api_key);
    setApiKey(response.api_key);
    setAuth(response);
    setAuthError(null);
    setWorkspace(response.workspace_id, response.workspace_name, response.workspace_slug);
  }, [setWorkspace]);

  const signOut = useCallback(() => {
    writeStorage(API_KEY_STORAGE_KEY, null);
    setApiKey(null);
    setAuth(null);
    setAuthError(null);
    setWorkspaces([]);
    setWorkspace(null);
  }, [setWorkspace]);

  const value = useMemo<AuthContextValue>(() => ({
    apiKey,
    auth,
    isLoading,
    authError,
    retryAuth,
    workspaces,
    workspaceId,
    workspaceName,
    workspaceSlug,
    signInWithApiKey,
    acceptEmailAuth,
    refreshWorkspaces,
    setWorkspace,
    signOut,
  }), [apiKey, auth, isLoading, authError, retryAuth, workspaces, workspaceId, workspaceName, workspaceSlug, signInWithApiKey, acceptEmailAuth, refreshWorkspaces, setWorkspace, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
