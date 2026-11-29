import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs, notices } from "./vmLoad";

const { PaperReaderView } = loadTs("src/pdfview/PaperReaderView.ts");

test("each missing AI field opens settings before reading context or starting an answer", async () => {
	for (const missing of ["llmBaseUrl", "llmApiKey", "llmModel"]) {
		let opened = 0, prepared = 0, contexts = 0;
		const settings = { llmBaseUrl: "https://example.test/v1", llmApiKey: "test", llmModel: "test", [missing]: " " };
		const view = Object.create(PaperReaderView.prototype);
		Object.assign(view, {
			plugin: { settings, openSettings: () => opened++ },
			panel: { prepareContext: () => prepared++ },
			contextTextFor: () => { contexts++; },
		});
		for (const mode of ["translate", "explain", "ask"]) await view.openAiPanel(mode, { text: "sample" });
		assert.equal(opened, 3);
		assert.equal(prepared, 0);
		assert.equal(contexts, 0);
		assert.match(notices.at(-1)!, /AI 尚未配置/);
	}
});

test("configured AI retains the answer flow without opening settings", async () => {
	let explained = 0;
	const view = Object.create(PaperReaderView.prototype);
	Object.assign(view, {
		plugin: { settings: { llmBaseUrl: "https://example.test/v1", llmApiKey: "test", llmModel: "test" },
			openSettings: () => { throw Error("must not open settings"); } },
		panel: { isOpen: true, prepareContext() {}, openExplain: () => explained++ },
		contextTextFor: async () => "context", aiPanelToken: 0, documentToken: 1, closed: false,
	});
	await view.openAiPanel("explain", { text: "sample" });
	assert.equal(explained, 1);
});
