import { PRESERVE_WEBS_FIELD, preservesWebsOnCrossing } from "../config/tokenWebConfiguration.js";
import { reportDiagnostic } from "../diagnostics/diagnosticReporter.js";
import { MODULE_TITLE } from "../module/moduleConstants.js";

const TAB_ID = "dynamicWebs";
const TAB_GROUP = "sheet";
const patchedClasses = new WeakSet();

export function registerTokenConfigHooks() {
  const sheets = globalThis.foundry?.applications?.sheets;
  let registered = false;

  for (const sheet of new Set([sheets?.TokenConfig, sheets?.PrototypeTokenConfig])) {
    const prototype = sheet?.prototype;
    const onRender = prototype?._onRender;
    if (typeof onRender !== "function" || patchedClasses.has(sheet)) continue;

    // Let Foundry submit the direct token flag for either sheet.
    prototype._onRender = async function (...args) {
      await onRender.apply(this, args);
      try {
        const token = this.isPrototype
          ? await (typeof this.token === "function" ? this.token() : this.token) ?? this.actor?.prototypeToken
          : this.document ?? this.token;
        injectTokenConfigPage(this, token);
      } catch (error) {
        reportDiagnostic({
          code: "ui.token-config.inject-failed",
          severity: "warn",
          message: "Dynamic Webs could not add its Token Configuration page.",
          error
        });
      }
    };

    patchedClasses.add(sheet);
    registered = true;
  }

  return registered;
}

function injectTokenConfigPage(application, token) {
  const form = application.form;
  const navigation = form?.querySelector('.tabs [data-group="sheet"][data-tab]')?.closest(".tabs");
  const nativePage = form?.querySelector('.tab[data-group="sheet"][data-tab]:not([data-tab="dynamicWebs"])');
  if (!navigation || !nativePage || !token) return;

  const oldControl = navigation.querySelector('[data-tab="dynamicWebs"]');
  const oldPage = form.querySelector('.tab[data-tab="dynamicWebs"]');
  if (oldControl && oldPage) return;
  oldControl?.remove();
  oldPage?.remove();

  const document = form.ownerDocument;
  // Match native tabs. Foundry opens every a[href] in a separate window.
  const control = document.createElement("a");
  control.style.textDecoration = "none";
  control.dataset.action = "tab";
  control.dataset.tab = TAB_ID;
  control.dataset.group = TAB_GROUP;

  const icon = document.createElement("i");
  icon.className = "fa-solid fa-spider";
  icon.inert = true;
  const label = document.createElement("span");
  label.textContent = MODULE_TITLE;
  label.style.whiteSpace = "nowrap";
  // Keep a break opportunity between the icon and the full label, as in Foundry's tabs.
  control.append(icon, " ", label);

  const page = document.createElement("section");
  page.className = "tab";
  page.dataset.tab = TAB_ID;
  page.dataset.group = TAB_GROUP;
  const controlId = `${application.id}-preserve-webs`;
  page.innerHTML = `
    <div class="form-group">
      <label>Don’t break webs on movement</label>
      <div class="form-fields">
        <input type="checkbox">
      </div>
      <p class="hint">This token leaves span webs intact. Closed web barriers still block its movement.</p>
    </div>`;
  const input = page.querySelector("input");
  input.id = controlId;
  input.name = PRESERVE_WEBS_FIELD;
  input.checked = preservesWebsOnCrossing(token);
  input.disabled = application.isEditable === false;
  page.querySelector("label").htmlFor = controlId;

  // Mirror Foundry's current selection on re-render. Calling changeTab here
  // can queue a v14 tab change that runs after the sheet closes on save.
  if (application.tabGroups?.[TAB_GROUP] === TAB_ID) {
    // A tab injected earlier may have made itself active while ours was absent.
    for (const sibling of form.querySelectorAll('.tabs [data-tab][data-group="sheet"].active, .tab[data-group="sheet"].active')) {
      sibling.classList.remove("active");
      if (sibling.hasAttribute("aria-selected")) sibling.setAttribute("aria-selected", "false");
    }
    control.classList.add("active");
    page.classList.add("active");
  }
  navigation.append(control);
  nativePage.parentElement.append(page);
}
