import Overlay from "./Overlay";
import { icons } from "./icons";

/** Manages the credits window for Calquyt.
 * @class WindowCredits
 * @since 0.90.9
 * @see {@link Overlay} for examples
 */
export default class WindowCredits extends Overlay {

  /** Constructor for the Credits window
   * @param {string} name - The name of the userscript
   * @param {string} version - The version of the userscript
   * @since 0.90.9
   * @see {@link Overlay#constructor} for examples
   */
  constructor(name, version) {
    super(name, version); // Executes the code in the Overlay constructor
    this.window = null; // Contains the *window* DOM tree
    this.windowID = 'bm-window-credits'; // The ID attribute for this window
    this.windowParent = document.body; // The parent of the window DOM tree

    this.settingsManager = null; // The settings manager

    // Enum for requesting window state variables from settingsManager
    this.WStateVariables = Object.freeze({
      DRAW_DEPTH: 0,
      WINDOW_EXISTS: 1,
      WINDOW_MINIMIZED: 2,
      WINDOW_MOVED: 3,
      X_TRANSLATION_IS_NEGATIVE: 4,
      Y_TRANSLATION_IS_NEGATIVE: 5,
      // Reserved for expansion: 6
      X_TRANSLATION: 7,
      Y_TRANSLATION: 8,
      // Bit flags: 9 - 21
    });
  }

  /** Spawns a Credits window.
   * If another credits window already exists, we DON'T spawn another!
   * Parent/child relationships in the DOM structure below are indicated by indentation.
   * @since 0.90.9
   */
  buildWindow() {

    // If a credits window already exists, close it
    if (document.querySelector(`#${this.windowID}`)) {
      document.querySelector(`#${this.windowID}`).remove();
      return;
    }

    // Should the window start off minimized?
    const wStartsExp = !this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.WINDOW_MINIMIZED);

    // Obtains if the window was in the DOM tree during the last cold save
    const windowWasInDOM = this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.WINDOW_EXISTS);

    // Obtains the draw depth from the last save
    const drawDepthOld = this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.DRAW_DEPTH);

    // If this window was open when the user left the page, we request the draw depth this window had when the page closed.
    // If this window was NOT open, then we put it on top
    const drawDepthNew = this.handleDrawDepth(windowWasInDOM ? drawDepthOld : undefined);

    // Raw translation coordinates
    let translateX = this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.X_TRANSLATION_IS_NEGATIVE) ? -1 * this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.X_TRANSLATION) : this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.X_TRANSLATION);
    let translateY = this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.Y_TRANSLATION_IS_NEGATIVE) ? -1 * this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.Y_TRANSLATION) : this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.Y_TRANSLATION);
    
    // Clampped coordinates, so you can't permanantly lose the window
    translateX = Math.max(-100, Math.min(window.innerWidth - 40, translateX));
    translateY = Math.max(-10, Math.min(window.innerHeight - 35, translateY));
    
    // If the window has NOT been moved, use the default starting location.
    const startingPosition = !this.settingsManager.getWindowStateVariable('crdt', this.WStateVariables.WINDOW_MOVED) ? '' : `top: 0px; left: 0px; transform: translate(${translateX}px, ${translateY}px);`;
    
    // If we don't call this, and the DOM tree loaded AFTER the class, but BEFORE the .buildWindow() call, BM will crash
    this.windowParent = document.body; // The parent of the window DOM tree

    // Creates a new credits window
    this.window = this.addDiv({'id': this.windowID, 'class': 'bm-window', 'style': `${startingPosition} z-index: ${9000 + drawDepthNew};`, 'data-draw-depth': drawDepthNew})
      .addDragbar()
        .addButton({'class': 'bm-button-circle', 'innerHTML': icons.chevron, 'aria-label': wStartsExp ? 'Réduire la fenêtre Crédits' : 'Déplier la fenêtre Crédits', 'data-button-status': wStartsExp ? 'expanded' : 'collapsed'}, (instance, button) => {
          button.onclick = () => instance.handleMinimization(button);
          button.ontouchend = () => {button.click()}; // Needed only to negate weird interaction with dragbar
        }).buildElement()
        .addDiv(undefined, (instance, div) => {
          instance.addSpan({'class': 'bm-dragbar-text', 'textContent': 'Crédits'}).buildElement(); // Window name, always in the band
          if (!wStartsExp) { // If we start collapsed, add the dragbar header
            instance.addHeader(1, {'class': 'bm-screenreader', 'textContent': 'Crédits'}).buildElement();
          }
        }).buildElement() // Contains the minimized h1 element
        .addButton({'class': 'bm-button-circle', 'innerHTML': icons.close, 'aria-label': 'Fermer la fenêtre Crédits'}, (instance, button) => {
          button.onclick = () => {document.querySelector(`#${this.windowID}`)?.remove();};
          button.ontouchend = () => {button.click();}; // Needed only to negate weird interaction with dragbar
        }).buildElement()
      .buildElement()
      .addDiv({'class': 'bm-window-content', 'style': wStartsExp ? '' : 'height: 0px; display: none;'})
        .addDiv({'class': 'bm-container bm-center-vertically'})
          .addHeader(1, {'class': 'bm-screenreader', 'textContent': 'Crédits'}).buildElement()
        .buildElement()
        .addDiv({'class': 'bm-container bm-scrollable bm-credits'})
          .addHeader(2, {'textContent': `${this.name} ${this.version}`}).buildElement()
          .addP({'innerHTML': 'Calque de template pour <a href="https://wplace.live" target="_blank" rel="noopener noreferrer">wplace.live</a>, par Breakfasttt. Code source et installation : <a href="https://github.com/Breakfasttt/wplace-helper" target="_blank" rel="noopener noreferrer">dépôt GitHub</a>.'}).buildElement()
          .addHeader(3, {'textContent': 'D\'après Blue Marble'}).buildElement()
          .addP({'innerHTML': 'Calquyt est un fork de <a href="https://github.com/SwingTheVine/Wplace-BlueMarble" target="_blank" rel="noopener noreferrer">Blue Marble</a>, le userscript créé par SwingTheVine, distribué sous licence <a href="https://www.mozilla.org/MPL/2.0/" target="_blank" rel="noopener noreferrer">MPL-2.0</a>. Merci à lui et aux contributeurs de Blue Marble : leurs noms sont sur le dépôt d\'origine.'}).buildElement()
          .addP({'innerHTML': 'Blue Marble s\'appuyait lui-même sur le calque de template de <a href="https://github.com/cfpwastaken" target="_blank" rel="noopener noreferrer">cfp</a>.'}).buildElement()
          .addHeader(3, {'textContent': 'Icône'}).buildElement()
          .addP({'textContent': 'L\'icône du script est la « Blue Marble », la photo de la Terre de la NASA.'}).buildElement()
        .buildElement()
      .buildElement()
    .buildElement().buildOverlay(this.windowParent);

    // Creates dragging capability on the drag bar for dragging the window
    this.handleDrag(`#${this.windowID}.bm-window`, `#${this.windowID} .bm-dragbar`);
  }

  /** Populates the settingsManager variable with the settingsManager class.
   * @param {SettingsManager} settingsManager - The settingsManager class instance
   * @since 0.94.19
   */
  setSettingsManager(settingsManager) {
    this.settingsManager = settingsManager;
  }
}