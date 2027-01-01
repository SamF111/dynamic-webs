import test from "node:test";
import assert from "node:assert/strict";
import { registerTokenConfigHooks } from "../scripts/ui/tokenConfigApplication.js";

function createTokenForm() {
  const controls = [];
  const pages = [];
  const fallbackTab = {
    classList: { active: true, remove(name) { this[name] = false; } },
    hasAttribute: name => name === "aria-selected",
    setAttribute(name, value) { this[name] = value; }
  };
  const navigation = {
    querySelector: () => controls[0],
    append: control => controls.push(control)
  };
  const nativePage = { parentElement: { append: page => pages.push(page) } };
  const form = {
    ownerDocument: {
      createElement(tagName) {
        return {
          tagName, dataset: {}, style: {}, classList: new Set(),
          setAttribute(name, value) { this[name] = value; },
          append() {},
          addEventListener() {},
          querySelector: () => ({})
        };
      }
    },
    querySelectorAll() { return [fallbackTab]; },
    querySelector(selector) {
      if (selector.startsWith(".tabs ")) return { closest: () => navigation };
      if (selector.includes(":not(")) return nativePage;
      return pages[0];
    }
  };
  return { form, controls, pages, fallbackTab };
}

test("placed and prototype Token tabs use Foundry's tab action without a hyperlink", async t => {
  const previous = globalThis.foundry;
  t.after(() => { globalThis.foundry = previous; });

  class TokenConfig {
    document = {};
    _onRender() {}
  }
  class PrototypeTokenConfig extends TokenConfig {
    isPrototype = true;
    token() { return {}; }
  }
  globalThis.foundry = { applications: { sheets: { TokenConfig, PrototypeTokenConfig } } };
  registerTokenConfigHooks();

  for (const Sheet of [TokenConfig, PrototypeTokenConfig]) {
    const sheet = new Sheet();
    sheet.changeTab = t.mock.fn();
    for (const active of ["identity", "dynamicWebs"]) {
      const { form, controls, pages, fallbackTab } = createTokenForm();
      sheet.form = form;
      sheet.tabGroups = { sheet: active };
      await sheet._onRender();
      await sheet._onRender();

      assert.equal(controls.length, 1);
      assert.equal(pages.length, 1);
      const [tab] = controls;
      assert.equal(tab.href, undefined, "Foundry opens a[href] in a new window");
      assert.deepEqual(tab.dataset, { action: "tab", tab: "dynamicWebs", group: "sheet" });
      assert.deepEqual(pages[0].dataset, { tab: tab.dataset.tab, group: tab.dataset.group });
      assert.equal(sheet.changeTab.mock.callCount(), 0, "v14 can defer a tab change until after close");
      assert.equal(tab.classList.has("active"), active === "dynamicWebs");
      assert.equal(pages[0].classList.has("active"), active === "dynamicWebs");
      assert.equal(fallbackTab.classList.active, active !== "dynamicWebs");
      if (active === "dynamicWebs") assert.equal(fallbackTab["aria-selected"], "false");
    }
  }
});
