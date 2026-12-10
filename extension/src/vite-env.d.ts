/*
 * Purpose: TypeScript ambient type reference enabling Vite asset and client environment types.
 * Main exports/functions: None (triple-slash directive only).
 * Connections: Referenced by TypeScript during `tsc` and Vite builds across extension/src/.
 * Assumptions/risks: Standard Vite client types declaration.
 */
// @ts-nocheck

// 

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPPORT_FORM_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
