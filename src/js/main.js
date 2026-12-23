// Harborlight entry point: wires modules together and boots the game.
import { applyLanguage, setUiRefresher } from './core/i18n.js';
import { resize } from './game/layout.js';
import { resetTitle } from './game/flow.js';
import { startLoop } from './game/loop.js';
import { bindInput } from './ui/input.js';
import { updateMuteBtn, updateHud } from './ui/hud.js';
import { updateAccountUi, updateBoardUi, updateCloudStatus } from './platform/ui.js';
import { initPlatform } from './platform/actions.js';
import { installDebugHooks } from './debug/hooks.js';

setUiRefresher(() => {
  updateMuteBtn();
  updateHud();
  updateAccountUi();
  updateBoardUi();
  updateCloudStatus();
});

bindInput();
installDebugHooks();
applyLanguage();
resize();
resetTitle(false);
startLoop();
initPlatform();
