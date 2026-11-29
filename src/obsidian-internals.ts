import { TFile } from "obsidian";

/** Undocumented host APIs are optional and validated in this adapter only. */
export interface ExtensionViewRegistry {
	typeByExtension: Record<string, string>;
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

export function getExtensionViewRegistry(app: unknown): ExtensionViewRegistry | null {
	if (!isObject(app) || !isObject(app.viewRegistry)) return null;
	const mapping = app.viewRegistry.typeByExtension;
	if (!isObject(mapping) || Array.isArray(mapping)) return null;
	if (!Object.values(mapping).every(value => typeof value === "string")) return null;
	return { typeByExtension: mapping as Record<string, string> };
}

export function getViewFile(view: unknown): TFile | null {
	return isObject(view) && view.file instanceof TFile ? view.file : null;
}

/** Settings navigation is not part of the public SDK. Keep a safe fallback. */
export function openPluginSettings(app: unknown, id: string): boolean {
	if (!isObject(app) || !isObject(app.setting)) return false;
	const setting = app.setting;
	if (typeof setting.open !== "function" || typeof setting.openTabById !== "function") return false;
	try {
		setting.open.call(setting);
		setting.openTabById.call(setting, id);
		return true;
	} catch { return false; }
}

export function refreshLeafHeader(leaf: unknown): void {
	if (!isObject(leaf) || typeof leaf.updateHeader !== "function") return;
	// Header updates are cosmetic. A changed internal API must not break PDF opening.
	try { leaf.updateHeader.call(leaf); } catch { /* Unsupported host internals. */ }
}
