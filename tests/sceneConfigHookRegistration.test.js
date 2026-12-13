import test from "node:test";
import assert from "node:assert/strict";

import { createSceneConfigHookRegistration } from "../scripts/ui/sceneConfigHookRegistration.js";

function tabIds(sheetClass) {
  return sheetClass.TABS.sheet.tabs.map((tab) => tab.id);
}

test("Scene sheet registration extends statics that shadow the Dynamic Webs tab or part", (t) => {
  class SceneConfig {
    static PARTS = { tabs: {}, basics: {}, footer: {} };
    static TABS = { sheet: { tabs: [{ id: "basics" }] } };

    async _preparePartContext(_partId, context) { return context; }
    _attachPartListeners() {}
  }

  class SystemSceneConfig extends SceneConfig {
    static TABS = { sheet: { tabs: [{ id: "basics" }, { id: "system" }] } };
  }

  class CustomPartsSceneConfig extends SceneConfig {
    static PARTS = { tabs: {}, basics: {}, custom: {}, footer: {} };
  }

  class InheritingSceneConfig extends SceneConfig {}

  class OtherLayoutSceneConfig extends SceneConfig {
    static TABS = { other: { tabs: [{ id: "other" }] } };
  }

  const sheetClasses = {
    base: { "core.SceneConfig": { cls: SceneConfig } },
    custom: { "module.CustomPartsSceneConfig": { cls: CustomPartsSceneConfig } }
  };
  const loadTemplates = t.mock.fn(async () => {});
  const registerAdditionalHooks = t.mock.fn();
  const originalFoundry = globalThis.foundry;
  const originalConfig = globalThis.CONFIG;
  t.after(() => {
    globalThis.foundry = originalFoundry;
    globalThis.CONFIG = originalConfig;
  });
  globalThis.foundry = { applications: { sheets: { SceneConfig }, handlebars: { loadTemplates } } };
  globalThis.CONFIG = { Scene: { sheetClasses } };

  const register = createSceneConfigHookRegistration({
    createTemplateContext: async () => ({}),
    activateControls: () => {},
    registerAdditionalHooks
  });

  assert.equal(register(), true);
  assert.deepEqual(Object.keys(CustomPartsSceneConfig.PARTS), ["tabs", "basics", "custom", "dynamicWebs", "footer"]);
  assert.equal(CustomPartsSceneConfig.TABS, SceneConfig.TABS);
  sheetClasses.base["system.SceneConfig"] = { cls: SystemSceneConfig };
  sheetClasses.base["system.OtherLayoutSceneConfig"] = { cls: OtherLayoutSceneConfig };
  sheetClasses.custom["module.InheritingSceneConfig"] = { cls: InheritingSceneConfig };

  assert.equal(register(), true);
  assert.deepEqual(tabIds(SystemSceneConfig), ["basics", "system", "dynamicWebs"]);
  assert.equal(SystemSceneConfig.PARTS, SceneConfig.PARTS);
  assert.equal(InheritingSceneConfig.TABS, SceneConfig.TABS);
  assert.deepEqual(tabIds(SceneConfig), ["basics", "dynamicWebs"]);

  assert.equal(register(), false);
  assert.deepEqual(tabIds(SystemSceneConfig), ["basics", "system", "dynamicWebs"]);
  assert.equal(registerAdditionalHooks.mock.callCount(), 1);
  assert.equal(loadTemplates.mock.callCount(), 1);
});
