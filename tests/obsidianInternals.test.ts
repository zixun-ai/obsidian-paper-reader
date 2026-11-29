import { test } from "node:test";
import assert from "node:assert/strict";
import { TFile } from "obsidian";
import { getExtensionViewRegistry, getViewFile, openPluginSettings, refreshLeafHeader } from "../src/obsidian-internals";

test("extension registry adapter validates host shape and keeps the mutable original map", () => {
	const mapping = { pdf: "pdf" };
	const registry = getExtensionViewRegistry({ viewRegistry: { typeByExtension: mapping } });
	assert.equal(registry?.typeByExtension, mapping);
	assert.equal(getExtensionViewRegistry({}), null);
	assert.equal(getExtensionViewRegistry({ viewRegistry: { typeByExtension: [] } }), null);
	assert.equal(getExtensionViewRegistry({ viewRegistry: { typeByExtension: { pdf: 42 } } }), null);
});

test("file adapter requires a real host TFile", () => {
	const file = new TFile();
	assert.equal(getViewFile({ file }), file);
	assert.equal(getViewFile({ file: { path: "paper.pdf" } }), null);
	assert.equal(getViewFile(null), null);
});

test("settings navigation opens the plugin tab with its host receiver and tolerates unavailable APIs", () => {
	const settings = { opened: false, id: "", open() { this.opened = true; }, openTabById(id: string) { this.id = id; } };
	assert.equal(openPluginSettings({ setting: settings }, "paper-reader"), true);
	assert.equal(settings.opened, true);
	assert.equal(settings.id, "paper-reader");
	assert.equal(openPluginSettings({}, "paper-reader"), false);
	assert.equal(openPluginSettings({ setting: { open() {} } }, "paper-reader"), false);
	assert.equal(openPluginSettings({ setting: { open() { throw Error("changed API"); }, openTabById() {} } }, "paper-reader"), false);
});

test("optional header adapter keeps receiver and tolerates absent or throwing host APIs", () => {
	const leaf = { calls: 0, updateHeader() { this.calls++; } };
	refreshLeafHeader(leaf);
	assert.equal(leaf.calls, 1);
	assert.doesNotThrow(() => refreshLeafHeader({}));
	assert.doesNotThrow(() => refreshLeafHeader({ updateHeader: true }));
	assert.doesNotThrow(() => refreshLeafHeader({ updateHeader() { throw Error("changed host API"); } }));
});
