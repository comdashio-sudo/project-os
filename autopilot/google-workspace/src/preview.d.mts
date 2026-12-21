export declare const PREVIEW_MAX_BYTES: number;
export declare const PREVIEW_MAX_ROWS: number;
export declare const PREVIEW_TIMEOUT_MS: number;
export type AutopilotPreviewTab = { key: string; name: string; headers: string[]; rows: (string | number | boolean)[][]; totalRows: number };
export type AutopilotPreview = { ok: boolean; statusLabel: string; template: string; errors: number; warnings: number; tabs: AutopilotPreviewTab[]; draft: string | null };
export declare function previewAutopilotFile(input: { fileName: string; bytes: Uint8Array; contentType?: string; lang?: "ar" | "en" }): AutopilotPreview;
