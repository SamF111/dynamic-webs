// D:\FoundryVTT\Data\modules\dynamic-webs\scripts\dynamic-webs.js

import {
  MODULE_ID,
  MODULE_TITLE,
  RUNTIME_KEY
} from "./module/moduleConstants.js";

import {
  getDynamicWebsRuntime,
  initialiseRuntime
} from "./runtime/runtimeRegistry.js";

import {
  createPublicApi
} from "./api.js";

import {
  registerLifecycleHooks,
  disposeLifecycleHooks
} from "./lifecycle/sceneLifecycle.js";

import {
  registerSceneConfigHooks
} from "./ui/sceneConfigApplication.js";

import {
  registerRegionConfigHooks
} from "./ui/regionConfigApplication.js";

import { registerTokenConfigHooks } from "./ui/tokenConfigApplication.js";

import {
  reportDiagnostic
} from "./diagnostics/diagnosticReporter.js";

import {
  registerModuleSettings
} from "./config/moduleSettings.js";

import {
  getSceneWebLifecycleController
} from "./lifecycle/sceneLifecycle.js";

import {
  hasPersistedSceneWebPopulations
} from "./config/sceneWebPopulationConfiguration.js";

import {
  getSceneSpanWebBehaviourConfiguration
} from "./config/sceneSpanWebBehaviourConfiguration.js";

import {
  disposeWebMutableStateSocket,
  registerWebMutableStateSocket
} from "./networking/webMutableStateSocket.js";

import {
  cleanUpLingeringWebWallsAcrossWorld,
  prepareDynamicWebsForUninstall,
  restoreDestroyedSpanWebsAcrossWorld
} from "./maintenance/WebWallMaintenanceService.js";

import {showReleaseNotice} from "./ui/releaseNotice.js";

let initialisationPromise =
  null;

let namespace =
  null;


globalThis.Hooks.once(
  "init",
  () => {
    initialisationPromise =
      initialiseDynamicWebs();

    void initialisationPromise.catch(
      () => {
        // Detailed diagnostics are emitted by initialiseDynamicWebs().
      }
    );
  }
);

globalThis.Hooks.once(
  "ready",
  async () => {
    try {
      const runtime =
        await requireInitialisedRuntime();

      registerWebMutableStateSocket(
        runtime
      );

      registerOptionalGmHooks();

      runtime.ready =
        true;

      void showReleaseNotice();

      /**
       * canvasReady normally performs this synchronisation. The extra ready
       * check covers development reloads where the canvas was already ready
       * before this module entry point was evaluated.
       */
      if (
        globalThis.canvas?.ready ===
          true &&
        globalThis.canvas?.scene
      ) {
        const currentSceneId =
          String(
            globalThis.canvas.scene.id ??
            ""
          ).trim();

        const webState =
          runtime
            .getWebRuntimeService()
            .getState();

        if (
          webState?.sceneId !==
            currentSceneId
        ) {
          const controller =
            registerLifecycleHooks(
              runtime
            );

          controller.synchroniseActiveScene(
            "foundry-ready"
          );
        }
      }

      console.log(
        `${MODULE_TITLE} | Ready`
      );

      globalThis.Hooks.callAll(
        `${MODULE_ID}.ready`,
        namespace
      );
    } catch (error) {
      reportDiagnostic({
        code:
          "bootstrap.ready-failed",
        message:
          "Ready-phase initialisation failed.",
        context: {
          moduleId:
            MODULE_ID
        },
        nextAction:
          "Reload Foundry and inspect the original error stack.",
        error
      });
    }
  }
);

/**
 * Initialise the standalone Dynamic Webs module.
 *
 * @returns {Promise<object>} Initialised runtime.
 */
async function initialiseDynamicWebs() {
  try {
    registerModuleSettings({
      onLevelProviderChanged:
        () =>
          getSceneWebLifecycleController()
            ?.synchroniseActiveScene(
              "world-level-provider-update"
            ),
      onCarpetTextureCacheClearRequested:
        () =>
          globalThis[
            RUNTIME_KEY
          ]
            ?.getWebRuntimeService?.()
            ?.clearCarpetTextureCache?.({
              redraw:
                true,
              reason:
                "world-settings-clear-carpet-texture-cache"
            }),
      onMaximumSpanWidthChanged:
        () => {
          const scene =
            globalThis.canvas?.scene ??
            null;

          if (!scene) {
            return null;
          }

          const behaviour =
            getSceneSpanWebBehaviourConfiguration(
              scene
            );

          if (
            behaviour.usesWorldMaximumSpanWidth !==
              true
          ) {
            return null;
          }

          return getSceneWebLifecycleController()
            ?.scheduleRebuild(
              "world-maximum-span-width-update"
            ) ??
            null;
        },
      onDefaultWebPopulationSettingsChanged:
        () => {
          const scene =
            globalThis.canvas?.scene ??
            null;

          if (
            !scene ||
            hasPersistedSceneWebPopulations(
              scene
            )
          ) {
            return null;
          }

          return getSceneWebLifecycleController()
            ?.scheduleRebuild(
              "world-default-web-population-update"
            ) ??
            null;
        },
      onDefaultSpanWebBehaviourSettingsChanged:
        () => {
          const scene =
            globalThis.canvas?.scene ??
            null;

          if (!scene) {
            return null;
          }

          const behaviour =
            getSceneSpanWebBehaviourConfiguration(
              scene
            );

          if (
            behaviour.hasPersistedConfiguration ===
              true
          ) {
            return null;
          }

          return getSceneWebLifecycleController()
            ?.scheduleRebuild(
              "world-default-span-web-behaviour-update"
            ) ??
            null;
        },
      onRestoreDestroyedSpanWebsRequested:
        () =>
          restoreDestroyedSpanWebsAcrossWorld({
            runtime:
              getDynamicWebsRuntime()
          }),
      onCleanupLingeringWebWallsRequested:
        () =>
          cleanUpLingeringWebWallsAcrossWorld({
            runtime:
              getDynamicWebsRuntime()
          }),
      onPrepareUninstallRequested:
        () =>
          prepareDynamicWebsForUninstall({
            runtime:
              getDynamicWebsRuntime()
          })
    });

    const runtime =
      initialiseRuntime();

    registerLifecycleHooks(
      runtime
    );

    const api =
      createPublicApi(
        runtime
      );

    namespace =
      Object.freeze({
        id:
          MODULE_ID,
        title:
          MODULE_TITLE,
        api
      });

    exposePublicNamespace(
      namespace
    );

    const moduleRecord =
      globalThis.game
        ?.modules
        ?.get?.(
          MODULE_ID
        );

    if (moduleRecord) {
      moduleRecord.api =
        api;
    }

    registerOptionalGmHooks();

    console.log(
      `${MODULE_TITLE} | Initialised`
    );

    globalThis.Hooks.callAll(
      `${MODULE_ID}.init`,
      namespace
    );

    return runtime;
  } catch (error) {
    disposeWebMutableStateSocket();
    disposeLifecycleHooks();

    if (
      Object.prototype.hasOwnProperty.call(
        globalThis,
        RUNTIME_KEY
      )
    ) {
      delete globalThis[
        RUNTIME_KEY
      ];
    }

    namespace =
      null;

    reportDiagnostic({
      code:
        "bootstrap.init-failed",
      message:
        "Init-phase initialisation failed.",
      context: {
        moduleId:
          MODULE_ID
      },
      nextAction:
        "Reload Foundry and inspect the original error stack.",
      error
    });

    throw error;
  }
}

function registerOptionalGmHooks() {
  if (globalThis.game?.user?.isGM !== true) return false;

  let registered = false;

  for (const [label, register] of [
    ["Scene Configuration", registerSceneConfigHooks],
    ["Region Configuration", registerRegionConfigHooks],
    ["Token Configuration", registerTokenConfigHooks]
  ]) {
    try {
      registered = register() || registered;
    } catch (error) {
      reportDiagnostic({
        code: "bootstrap.optional-gm-hook-failed",
        severity: "warn",
        message: `${label} integration could not be registered.`,
        context: { subsystem: label },
        nextAction: "Other Dynamic Webs systems remain available. Reload Foundry and inspect the original error if this configuration UI is missing.",
        error
      });
    }
  }

  return registered;
}

async function requireInitialisedRuntime() {
  if (!initialisationPromise) {
    throw new Error(
      `${MODULE_TITLE} | The init-phase bootstrap was not started.`
    );
  }

  return initialisationPromise;
}

function exposePublicNamespace(
  value
) {
  const descriptor =
    Object.getOwnPropertyDescriptor(
      globalThis,
      RUNTIME_KEY
    );

  if (
    descriptor &&
    descriptor.configurable !==
      true
  ) {
    throw new Error(
      `${MODULE_TITLE} | globalThis.${RUNTIME_KEY} is already owned by a non-configurable value.`
    );
  }

  Object.defineProperty(
    globalThis,
    RUNTIME_KEY,
    {
      value,
      enumerable:
        true,
      configurable:
        true,
      writable:
        false
    }
  );
}

function handleClientUnload() {
  try {
    disposeWebMutableStateSocket();
    disposeLifecycleHooks();
  } finally {
    if (
      Object.prototype.hasOwnProperty.call(
        globalThis,
        RUNTIME_KEY
      )
    ) {
      delete globalThis[
        RUNTIME_KEY
      ];
    }
  }
}

globalThis.addEventListener?.(
  "beforeunload",
  handleClientUnload
);

globalThis.addEventListener?.(
  "pagehide",
  handleClientUnload
);


