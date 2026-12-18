import Overlay from "./Overlay";
import { colorpalette, consoleCSS, frenchColorName, getClipboardData, localizeNumber } from "./utils";
import { icons } from "./icons";
import WindowCredits from "./WindowCredits";
import WindowWizard from "./WindowWizard";

/** The overlay builder for the main Calquyt window.
 * @description This class handles the overlay UI for the main window of the Calquyt userscript.
 * @class WindowMain
 * @since 0.88.326
 * @see {@link Overlay} for examples
 */
export default class WindowMain extends Overlay {

  /** Constructor for the main Calquyt window
   * @param {string} name - The name of the userscript
   * @param {string} version - The version of the userscript
   * @since 0.88.326
   * @see {@link Overlay#constructor}
   */
  constructor(name, version) {
    super(name, version); // Executes the code in the Overlay constructor
    this.mainWindow = null; // Contains the *window* DOM tree
    this.windowID = 'bm-window-main'; // The ID attribute for this window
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
      TEMPLATE_COORDINATE_X: 22,
      TEMPLATE_COORDINATE_Y: 23,
    });
  }

  /** Creates the main Calquyt window.
   * Parent/child relationships in the DOM structure below are indicated by indentation.
   * @since 0.58.3
   */
  buildWindow() {

    // If the main window already exists, throw an error and return early
    if (document.querySelector(`#${this.windowID}`)) {
      this.handleDisplayError('Main window already exists!');
      return;
    }

    // Should the window start off minimized?
    const wStartsExp = !this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.WINDOW_MINIMIZED);

    // Obtains the initial template coordinates to display in the input fields
    const xTemplateCoord = this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.TEMPLATE_COORDINATE_X);
    const yTemplateCoord = this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.TEMPLATE_COORDINATE_Y);

    let initTemplateCoords = ['', '', '', '']; // Display nothing by default

    // If there is at least one non-zero number, display all numbers
    if (((xTemplateCoord + yTemplateCoord) != 0) && !isNaN(xTemplateCoord) && !isNaN(yTemplateCoord)) {
      initTemplateCoords = [Math.floor(xTemplateCoord / 1000), Math.floor(yTemplateCoord / 1000), xTemplateCoord % 1000, yTemplateCoord % 1000];
    }

    // Obtains if the window was in the DOM tree during the last cold save
    const windowWasInDOM = this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.WINDOW_EXISTS);

    // Obtains the draw depth from the last save
    const drawDepthOld = this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.DRAW_DEPTH);

    // If this window was open when the user left the page, we request the draw depth this window had when the page closed.
    // If this window was NOT open, then we put it on top
    const drawDepthNew = this.handleDrawDepth(windowWasInDOM ? drawDepthOld : undefined);

    // Raw translation coordinates
    let translateX = this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.X_TRANSLATION_IS_NEGATIVE) ? -1 * this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.X_TRANSLATION) : this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.X_TRANSLATION);
    let translateY = this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.Y_TRANSLATION_IS_NEGATIVE) ? -1 * this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.Y_TRANSLATION) : this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.Y_TRANSLATION);

    console.debug(`%c${this.name}%c: The X translation sign is %c${this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.X_TRANSLATION_IS_NEGATIVE)}%c.\nThe Y translation sign is %c${this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.Y_TRANSLATION_IS_NEGATIVE)}%c`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
    console.debug(`%c${this.name}%c: The raw translation coordinates are (%c${this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.X_TRANSLATION)}%c, %c${this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.Y_TRANSLATION)}%c)`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    console.debug(`%c${this.name}%c: The %cinnerWidth%c of the window is %c${window.innerWidth}%cpx, and the %cinnerHeight%c is %c${window.innerHeight}%cpx.`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    // Clampped coordinates, so you can't permanantly lose the main window
    translateX = Math.max(-100, Math.min(window.innerWidth - 40, translateX));
    translateY = Math.max(-10, Math.min(window.innerHeight - 35, translateY));

    // If the window has NOT been moved, use the default starting location.
    const startingPosition = !this.settingsManager.getWindowStateVariable('bm', this.WStateVariables.WINDOW_MOVED) ? 'top: 10px; left: 10px; right: unset;' : `top: 0px; left: 0px; transform: translate(${translateX}px, ${translateY}px);`;

    // If we don't call this, and the DOM tree loaded AFTER the class, but BEFORE the .buildWindow() call, BM will crash
    this.windowParent = document.body; // The parent of the window DOM tree

    // Creates the window
    this.mainWindow = this.addDiv({'id': this.windowID, 'class': 'bm-window bm-windowed', 'style': `${startingPosition} z-index: ${9000 + drawDepthNew};`, 'data-draw-depth': drawDepthNew}).addDragbar()
        .addButton({'class': 'bm-button-circle', 'innerHTML': icons.chevron, 'aria-label': wStartsExp ? 'Réduire la fenêtre Calquyt' : 'Déplier la fenêtre Calquyt', 'data-button-status': wStartsExp ? 'expanded' : 'collapsed'}, (instance, button) => {
          button.onclick = () => instance.handleMinimization(button);
          button.ontouchend = () => {button.click();}; // Needed ONLY to negate weird interaction with dragbar
        }).buildElement()
        .addDiv({'class': 'bm-dragbar-title'})
          .addSpan({'class': 'bm-dragbar-text', 'textContent': this.name}).buildElement()
          .addSpan({'id': 'bm-band-percent', 'class': 'bm-band-percent', 'title': 'Progression du calque'}).buildElement()
        .buildElement() // Receives the hidden h1 clone while minimized
        .addButton({'class': 'bm-switch', 'role': 'switch', 'aria-checked': 'true', 'title': 'Afficher ou masquer le calque sur la carte'}, (instance, button) => {
          button.innerHTML = '<span class="bm-switch-label">Calque</span><span class="bm-switch-track" aria-hidden="true"><span class="bm-switch-thumb"></span></span>';
          button.onclick = () => {
            const shouldBeShown = button.getAttribute('aria-checked') != 'true';
            instance.apiManager?.templateManager?.setTemplatesShouldBeDrawn(shouldBeShown);
            button.setAttribute('aria-checked', String(shouldBeShown));
            instance.handleDisplayStatus(shouldBeShown ? 'Calque affiché.' : 'Calque masqué : la carte est visible telle quelle.');
          };
          button.ontouchend = () => {button.click();};
        }).buildElement()
        .addButton({'class': 'bm-button-circle', 'innerHTML': icons.recenter, 'aria-label': 'Replacer la fenêtre à sa position de départ', 'title': 'Replacer la fenêtre'}, (instance, button) => {
          button.onclick = () => {
            const thisWindow = document.querySelector('#' + this.windowID);
            thisWindow.style.top = '10px';
            thisWindow.style.left = '10px';
            thisWindow.style.right = 'unset';
            thisWindow.style.transform = '';
          };
          button.ontouchend = () => {button.click();};
        }).buildElement()
      .buildElement()
    .addDiv({'class': 'bm-window-content', 'style': wStartsExp ? '' : 'height: 0px; display: none;'})
      .addHeader(1, {'class': 'bm-screenreader', 'textContent': this.name}).buildElement()

      // Progress of every template, across all loaded tiles
      .addDiv({'class': 'bm-progress'})
        .addDiv({'class': 'bm-progress-figures'})
          .addSpan({'id': 'bm-progress-count', 'class': 'bm-progress-count', 'textContent': 'Aucun calque', 'aria-live': 'polite'}).buildElement()
          .addSpan({'id': 'bm-progress-percent', 'class': 'bm-progress-percent'}).buildElement()
        .buildElement()
        .addDiv({'class': 'bm-progress-bar', 'aria-hidden': 'true'})
          .addSpan({'id': 'bm-progress-fill', 'class': 'bm-progress-fill'}).buildElement()
        .buildElement()
        .addDiv({'class': 'bm-progress-meta'})
          .addSpan({'id': 'bm-progress-left', 'aria-live': 'polite'}).buildElement()
          .addSpan({'class': 'bm-charges', 'textContent': 'Charges '})
            .addTimer(Date.now(), 1000, {'class': 'bm-charges-timer'}, (instance, timer) => {
              instance.apiManager.chargeRefillTimerID = timer.id; // Store the timer ID in apiManager so we can update the timer automatically
            }).buildElement()
          .buildElement()
        .buildElement()
        .addP({'id': 'bm-progress-tiles', 'class': 'bm-progress-note'}).buildElement()
      .buildElement()

      // Remaining paint per color: one pot per template color
      .addUl({'id': 'bm-pots', 'class': 'bm-pots', 'aria-label': 'Couleurs restantes'}).buildElement()
      .addP({'id': 'bm-pots-empty', 'class': 'bm-pots-empty', 'textContent': 'Pose un calque pour voir ici les couleurs à poser.'}).buildElement()
      .addButton({'id': 'bm-pots-show-all', 'class': 'bm-pots-show-all', 'hidden': true}, (instance, button) => {
        button.onclick = () => this.#toggleAllColors();
      }).buildElement()

      // Fresh status or error message (cleared after a while)
      .addP({'id': this.outputStatusId, 'class': 'bm-status', 'role': 'status'}).buildElement()

      // The calque: which template, where, locked or movable
      .addDetails({'id': 'bm-calque', 'class': 'bm-section'})
        .addSummary({'textContent': 'Calque'}).buildElement()
        .addDiv({'class': 'bm-field'})
          .addSelect({'id': 'bm-calque-select', 'textContent': 'Template'}, (instance, label, select) => {
            label.className = 'bm-field-label';
            select.onchange = () => this.#activateSelectedTemplate(select.value);
          }).buildElement()
        .buildElement()
        .addDiv({'class': 'bm-field'})
          .addSpan({'class': 'bm-field-label', 'id': 'bm-pivot-label', 'textContent': 'Pivot (coin haut-gauche)'}).buildElement()
          .addDiv({'class': 'bm-coords-labels', 'aria-hidden': 'true'})
            .addSpan({'textContent': 'Tuile X'}).buildElement()
            .addSpan({'textContent': 'Tuile Y'}).buildElement()
            .addSpan({'textContent': 'Pixel X'}).buildElement()
            .addSpan({'textContent': 'Pixel Y'}).buildElement()
          .buildElement()
          .addDiv({'class': 'bm-coords', 'role': 'group', 'aria-labelledby': 'bm-pivot-label'})
            .addButton({'class': 'bm-button-circle bm-button-pin', 'innerHTML': icons.pin, 'aria-label': 'Prendre le dernier pixel cliqué comme pivot', 'title': 'Prendre le dernier pixel cliqué sur la carte'}, (instance, button) => {
              button.onclick = () => {
                const coords = (instance.apiManager?.coordsTilePixel ?? []).map(Number);
                if ((coords.length != 4) || coords.some(coord => !Number.isInteger(coord))) {
                  instance.handleDisplayError('Aucun pixel cliqué pour l\'instant : clique un pixel sur la carte, puis réessaie.');
                  return;
                }
                this.#writePivot(coords);
                if (!this.#templateManager()?.calqueLocked) {this.#moveCalque(coords);}
              };
            }).buildElement()
            .addInput({'type': 'number', 'id': 'bm-input-tx', 'class': 'bm-input-coords', 'placeholder': 'Tuile X', 'aria-label': 'Tuile X', 'value': initTemplateCoords?.[0], 'min': 0, 'max': 2047, 'step': 1, 'required': true}, (instance, input) => {
              input.addEventListener("paste", event => this.#coordinateInputPaste(instance, input, event));
              input.addEventListener("change", () => this.#pivotEdited());
            }).buildElement()
            .addInput({'type': 'number', 'id': 'bm-input-ty', 'class': 'bm-input-coords', 'placeholder': 'Tuile Y', 'aria-label': 'Tuile Y', 'value': initTemplateCoords?.[1], 'min': 0, 'max': 2047, 'step': 1, 'required': true}, (instance, input) => {
              input.addEventListener("paste", event => this.#coordinateInputPaste(instance, input, event));
              input.addEventListener("change", () => this.#pivotEdited());
            }).buildElement()
            .addInput({'type': 'number', 'id': 'bm-input-px', 'class': 'bm-input-coords', 'placeholder': 'Pixel X', 'aria-label': 'Pixel X', 'value': initTemplateCoords?.[2], 'min': 0, 'max': 999, 'step': 1, 'required': true}, (instance, input) => {
              input.addEventListener("paste", event => this.#coordinateInputPaste(instance, input, event));
              input.addEventListener("change", () => this.#pivotEdited());
            }).buildElement()
            .addInput({'type': 'number', 'id': 'bm-input-py', 'class': 'bm-input-coords', 'placeholder': 'Pixel Y', 'aria-label': 'Pixel Y', 'value': initTemplateCoords?.[3], 'min': 0, 'max': 999, 'step': 1, 'required': true}, (instance, input) => {
              input.addEventListener("paste", event => this.#coordinateInputPaste(instance, input, event));
              input.addEventListener("change", () => this.#pivotEdited());
            }).buildElement()
          .buildElement()
        .buildElement()
        .addDiv({'class': 'bm-calque-actions'})
          .addButton({'id': 'bm-calque-lock', 'class': 'bm-calque-lock', 'aria-pressed': 'true', 'title': 'Déverrouillé, le calque se déplace au clic sur la carte et aux flèches'}, (instance, button) => {
            button.onclick = () => this.#setLocked(button.getAttribute('aria-pressed') != 'true');
          }).buildElement()
          .addInputFile({'class': 'bm-input-file', 'textContent': 'Ajouter une image', 'accept': 'image/png, image/jpeg, image/webp, image/bmp, image/gif'}) // Closes its own container
          .addButton({'id': 'bm-calque-remove', 'class': 'bm-button-danger', 'textContent': 'Retirer'}, (instance, button) => {
            button.onclick = () => this.#removeCalque();
          }).buildElement()
        .buildElement()
        .addDiv({'id': 'bm-calque-move', 'class': 'bm-calque-move', 'hidden': true})
          .addDiv({'class': 'bm-nudge', 'role': 'group', 'aria-label': 'Décaler le calque d\'un pixel'})
            .addButton({'class': 'bm-button-circle bm-nudge-up', 'innerHTML': icons.arrowUp, 'aria-label': 'Décaler d\'un pixel vers le haut'}, (instance, button) => {button.onclick = () => this.#nudge(0, -1);}).buildElement()
            .addButton({'class': 'bm-button-circle bm-nudge-left', 'innerHTML': icons.arrowLeft, 'aria-label': 'Décaler d\'un pixel vers la gauche'}, (instance, button) => {button.onclick = () => this.#nudge(-1, 0);}).buildElement()
            .addButton({'class': 'bm-button-circle bm-nudge-down', 'innerHTML': icons.arrowDown, 'aria-label': 'Décaler d\'un pixel vers le bas'}, (instance, button) => {button.onclick = () => this.#nudge(0, 1);}).buildElement()
            .addButton({'class': 'bm-button-circle bm-nudge-right', 'innerHTML': icons.arrowRight, 'aria-label': 'Décaler d\'un pixel vers la droite'}, (instance, button) => {button.onclick = () => this.#nudge(1, 0);}).buildElement()
          .buildElement()
          .addP({'class': 'bm-calque-hint', 'textContent': 'Clique un pixel de la carte (hors mode peinture) : le coin haut-gauche s\'y pose. Ajuste aux flèches, ou au clavier.'}).buildElement()
        .buildElement()
        .addP({'class': 'bm-account'})
          .addSpan({'id': 'bm-user-droplets'}).buildElement()
          .addSpan({'id': 'bm-user-nextlevel'}).buildElement()
        .buildElement()
      .buildElement()

      // Measure: two clicked pixels give a rectangle, its size and its pixel count
      .addDetails({'id': 'bm-measure', 'class': 'bm-section'})
        .addSummary({'textContent': 'Mesure'}).buildElement()
        .addDiv({'class': 'bm-measure-actions'})
          .addButton({'id': 'bm-measure-toggle', 'class': 'bm-measure-toggle', 'aria-pressed': 'false', 'innerHTML': `${icons.ruler}<span>Mesurer</span>`, 'title': 'Clique deux pixels sur la carte pour mesurer le rectangle entre eux'}, (instance, button) => {
            button.onclick = () => this.#setMeasuring(button.getAttribute('aria-pressed') != 'true');
          }).buildElement()
          .addButton({'id': 'bm-measure-clear', 'textContent': 'Effacer', 'disabled': true}, (instance, button) => {
            button.onclick = () => this.#clearMeasure();
          }).buildElement()
        .buildElement()
        .addP({'id': 'bm-measure-result', 'class': 'bm-measure-result', 'aria-live': 'polite'}).buildElement()
        .addP({'id': 'bm-measure-corners', 'class': 'bm-measure-corners'}).buildElement()
      .buildElement()

      // Rare actions
      .addDiv({'class': 'bm-kit-footer'})
        .addButton({'class': 'bm-button-primary', 'textContent': 'Templates', 'title': 'Gérer les templates enregistrés'}, (instance, button) => {
          button.onclick = () => {
            const templateManager = instance.apiManager?.templateManager;
            const wizard = new WindowWizard(this.name, this.version, templateManager?.schemaVersion, templateManager);
            wizard.setSettingsManager(this.settingsManager);
            this.settingsManager.setWindowWizard(wizard);
            wizard.buildWindow();
          }
        }).buildElement()
        .addButton({'textContent': 'Réglages'}, (instance, button) => {
          button.onclick = () => {
            // `settingsManager` extends `WindowSettings`: both classes are used through `instance.settingsManager`
            instance.settingsManager.setSettingsManager(instance.settingsManager); // Gives Settings Window access to the settings manager
            instance.settingsManager.buildWindow(); // Builds the settings window
          }
        }).buildElement()
        .addButton({'textContent': 'Crédits'}, (instance, button) => {
          button.onclick = () => {
            const credits = new WindowCredits(this.name, this.version);
            credits.setSettingsManager(this.settingsManager);
            this.settingsManager.setWindowCredits(credits);
            credits.buildWindow();
          }
        }).buildElement()
      .buildElement()
    .buildElement()
  .buildElement().buildOverlay(this.windowParent);

    // Creates dragging capability on the drag bar for dragging the window
    this.handleDrag(`#${this.windowID}.bm-window`, `#${this.windowID} .bm-dragbar`);

    // Adding an image creates a template at the pivot, and makes it the calque
    document.querySelector(`#${this.windowID} .bm-input-file`)?.addEventListener('change', (event) => this.#addImage(event.target));

    // Arrow keys move the unlocked calque while focus is in this window (and not in a field)
    document.querySelector(`#${this.windowID}`)?.addEventListener('keydown', (event) => this.#handleNudgeKey(event));

    // Status messages fade out; errors stay until the next message
    const status = document.querySelector(`#${this.outputStatusId}`);
    if (status) {
      new MutationObserver(() => {
        clearTimeout(this.#statusTimeout);
        status.classList.toggle('bm-status-error', status.textContent.startsWith('Erreur'));
        if (status.textContent && !status.textContent.startsWith('Erreur')) {
          this.#statusTimeout = setTimeout(() => {status.textContent = '';}, 8000);
        }
      }).observe(status, { childList: true, characterData: true, subtree: true });
    }

    this.#setLocked(true);
    this.onCalqueChanged(); // Library may already be loaded
    this.#renderProgress(); // Empty state until templates and tiles arrive
  }

  /** Pending status clearing @type {number | undefined} */
  #statusTimeout;

  /** Pending pivot move (nudges come in bursts) @type {number | undefined} */
  #moveTimeout;

  /** Measure tool on: map clicks give its corners instead of moving the calque */
  #measuring = false;

  /** Measure corners, global wplace pixels: [] or [[x, y]] or [[x, y], [x, y]] */
  #measureCorners = [];

  /** @returns {boolean} Is the measure tool waiting for map clicks? Read by the API manager */
  isMeasuring() {
    return this.#measuring;
  }

  /** Turns the measure tool on or off. Off clears the rectangle.
   * @param {boolean} measuring - On or off
   */
  #setMeasuring(measuring) {
    this.#measuring = measuring;
    const button = document.querySelector('#bm-measure-toggle');
    button?.setAttribute('aria-pressed', String(measuring));
    if (button) {button.querySelector('span').textContent = measuring ? 'Mesure en cours' : 'Mesurer';}
    if (measuring) {
      this.#measureCorners = [];
      this.#renderMeasure();
      this.handleDisplayStatus('Mesure : clique le premier coin sur la carte (hors mode peinture).');
    } else {
      this.#clearMeasure();
    }
  }

  /** A map pixel was clicked while measuring. Called by the API manager.
   * The first click is corner A, the second corner B; a third starts a new measure.
   * @param {number[]} coords - [tile X, tile Y, pixel X, pixel Y]
   */
  addMeasureCorner(coords) {
    const tileSize = 1000;
    const corner = [(coords[0] * tileSize) + coords[2], (coords[1] * tileSize) + coords[3]];
    this.#measureCorners = (this.#measureCorners.length == 1) ? [this.#measureCorners[0], corner] : [corner];
    this.#renderMeasure();
    this.#sendMeasure();
    if (this.#measureCorners.length == 1) {this.handleDisplayStatus('Mesure : clique le coin opposé.');}
  }

  /** Forgets the corners and removes the rectangle from the map (the tool stays on if it was) */
  #clearMeasure() {
    this.#measureCorners = [];
    this.#renderMeasure();
    this.#sendMeasure();
  }

  /** Writes the measure in the window */
  #renderMeasure() {
    const result = document.querySelector('#bm-measure-result');
    const cornersLine = document.querySelector('#bm-measure-corners');
    const clearButton = document.querySelector('#bm-measure-clear');
    if (clearButton) {clearButton.disabled = !this.#measureCorners.length;}
    if (!result || !cornersLine) {return;}

    const formatCorner = ([x, y]) => `${Math.floor(x / 1000)}, ${Math.floor(y / 1000)} · ${x % 1000}, ${y % 1000}`;
    const corners = this.#measureCorners;

    if (corners.length == 2) {
      const [[ax, ay], [bx, by]] = corners;
      const width = Math.abs(bx - ax) + 1;
      const height = Math.abs(by - ay) + 1;
      const count = width * height;
      result.innerHTML = `<b>${localizeNumber(width)} × ${localizeNumber(height)}</b> · ${localizeNumber(count)} pixel${count == 1 ? '' : 's'}`;
      cornersLine.textContent = `A ${formatCorner(corners[0])}  →  B ${formatCorner(corners[1])}`;
    } else if (corners.length == 1) {
      result.textContent = 'Clique le coin opposé…';
      cornersLine.textContent = `A ${formatCorner(corners[0])}`;
    } else {
      result.textContent = this.#measuring ? 'Clique le premier coin sur la carte…' : '';
      cornersLine.textContent = '';
    }
  }

  /** Draws (or removes) the measured rectangle on the map */
  #sendMeasure() {
    const onStatus = (event) => {
      clearTimeout(noAnswer);
      document.removeEventListener('BM_MEASURE_STATUS', onStatus);
      let status = null;
      try {status = JSON.parse(event.detail);} catch (ignored) {}
      if (!status?.['ok']) {this.handleDisplayError('carte wplace introuvable, le rectangle ne peut pas être tracé. La mesure reste juste.');}
    };
    const noAnswer = setTimeout(() => document.removeEventListener('BM_MEASURE_STATUS', onStatus), 1000);
    document.addEventListener('BM_MEASURE_STATUS', onStatus);
    document.dispatchEvent(new CustomEvent('BM_MEASURE', {detail: JSON.stringify({'corners': this.#measureCorners.length ? this.#measureCorners.flat() : null})}));
  }

  /** Hides or shows a color on the calque (it changes when wplace reloads the tiles).
   * @param {number} colorID - Palette color ID
   * @param {string} name - Color name, for the status line
   */
  #toggleColor(colorID, name) {
    const hiddenColors = this.#templateManager()?.shouldFilterColor;
    if (!hiddenColors) {return;}
    if (hiddenColors.get(colorID)) {
      hiddenColors.delete(colorID);
      this.handleDisplayStatus(`${name} réaffiché sur le calque.`);
    } else {
      hiddenColors.set(colorID, true);
      this.handleDisplayStatus(`${name} masqué sur le calque : les autres couleurs restent. Effet au prochain rechargement des tuiles.`);
    }
    this.#renderProgress();
  }

  /** Color IDs of the pots on screen @type {number[]} */
  #potColorIDs = [];

  /** Hides every pot color on the calque, or shows them all again when they are all hidden. */
  #toggleAllColors() {
    const hiddenColors = this.#templateManager()?.shouldFilterColor;
    if (!hiddenColors || !this.#potColorIDs.length) {return;}
    const allHidden = this.#potColorIDs.every(colorID => hiddenColors.get(colorID));
    if (allHidden) {
      for (const colorID of this.#potColorIDs) {hiddenColors.delete(colorID);}
      this.handleDisplayStatus('Toutes les couleurs sont réaffichées. Effet au prochain rechargement des tuiles.');
    } else {
      for (const colorID of this.#potColorIDs) {hiddenColors.set(colorID, true);}
      this.handleDisplayStatus('Toutes les couleurs sont masquées : clique l\'œil d\'un pot pour en réafficher une seule.');
    }
    this.#renderProgress();
  }

  /** Makes the pixels left of a color blink on the map for a few seconds.
   * Pixel positions come from the tiles drawn this session; the map code draws them (see `mapCodeInjection` in main.js).
   * @param {number} colorID - Palette color ID
   * @param {string} name - Color name, for the status line
   * @param {number[]} rgb - Color, for the blink
   * @since 1.1.0
   */
  #highlightColor(colorID, name, rgb) {

    const templates = this.#templateManager()?.templatesArray ?? [];
    const pixels = [];
    let tilesSeen = 0;
    let tilesTotal = 0;

    for (const template of templates) {
      tilesTotal += Object.keys(template.chunked ?? {}).length;
      for (const [tileKey, pixelsLeft] of Object.entries(template.pixelCount?.remaining ?? {})) {
        tilesSeen++;
        const tilePixels = pixelsLeft?.get(colorID);
        if (!tilePixels?.length) {continue;}
        const [tileX, tileY] = tileKey.split(',').map(Number);
        for (const tileIndex of tilePixels) {
          pixels.push((tileX * 1000) + (tileIndex % 1000), (tileY * 1000) + Math.floor(tileIndex / 1000));
        }
      }
    }

    const unseenNote = (tilesSeen < tilesTotal) ? ` ${tilesTotal - tilesSeen} tuile${(tilesTotal - tilesSeen) == 1 ? '' : 's'} pas encore vue${(tilesTotal - tilesSeen) == 1 ? '' : 's'} : parcours le template pour les inclure.` : '';
    if (!pixels.length) {
      this.handleDisplayStatus(`${name} : aucun pixel restant sur les tuiles vues.${unseenNote}`);
      return;
    }

    // The map code answers at once; no answer means it is not running on this page
    const onStatus = (event) => {
      clearTimeout(noAnswer);
      document.removeEventListener('BM_HIGHLIGHT_STATUS', onStatus);
      let status = null;
      try {status = JSON.parse(event.detail);} catch (ignored) {}
      if (status?.['ok']) {
        const count = pixels.length / 2;
        this.handleDisplayStatus(`${name} : ${localizeNumber(count)} pixel${count == 1 ? '' : 's'} restant${count == 1 ? '' : 's'} clignote${count == 1 ? '' : 'nt'} sur la carte.${unseenNote}`);
      } else {
        this.handleDisplayError('carte wplace introuvable, impossible de surligner. Recharge la page wplace.');
      }
    };
    const noAnswer = setTimeout(() => {
      document.removeEventListener('BM_HIGHLIGHT_STATUS', onStatus);
      this.handleDisplayError('la surbrillance ne répond pas. Recharge la page wplace.');
    }, 1000);
    document.addEventListener('BM_HIGHLIGHT_STATUS', onStatus);

    const [red, green, blue] = (colorID == -1) ? [255, 43, 214] : rgb; // Pixels to erase blink in magenta
    document.dispatchEvent(new CustomEvent('BM_HIGHLIGHT', {detail: JSON.stringify({'pixels': pixels, 'rgb': [red, green, blue], 'durationMs': 3000})}));
  }

  /** @returns {Object | undefined} The template manager */
  #templateManager() {
    return this.apiManager?.templateManager;
  }

  /** Refreshes everything that depends on the library and the calque: select, pivot, buttons, progress.
   * Called by the template manager after any change.
   * @since 0.97.3
   */
  onCalqueChanged() {

    const templateManager = this.#templateManager();
    const select = document.querySelector('#bm-calque-select');
    if (!templateManager || !select) {return;}

    const library = templateManager.getLibrary();
    const options = [new Option(library.length ? 'Aucun calque' : 'Aucun template enregistré', '')];
    for (const entry of library) {
      options.push(new Option(`${entry.name} · ${localizeNumber(entry.total)} px`, entry.key, false, entry.active));
    }
    select.replaceChildren(...options);
    select.value = templateManager.activeTemplateKey ?? '';

    const active = templateManager.getActiveTemplate();
    if (active?.coords) {this.#writePivot(active.coords);}

    const removeButton = document.querySelector('#bm-calque-remove');
    if (removeButton) {removeButton.disabled = !active;}

    const calque = document.querySelector('#bm-calque');
    if (calque && !active) {calque.open = true;}

    this.updateProgress();
  }

  /** Places the unlocked calque at a clicked map pixel. Called by the API manager.
   * @param {number[]} coords - [tile X, tile Y, pixel X, pixel Y]
   * @since 0.97.3
   */
  placeCalqueAt(coords) {
    this.#writePivot(coords);
    this.#moveCalque(coords);
  }

  /** Reads the pivot fields.
   * @returns {number[] | null} [tile X, tile Y, pixel X, pixel Y], or null if a field is invalid
   */
  #readPivot() {
    const inputs = ['#bm-input-tx', '#bm-input-ty', '#bm-input-px', '#bm-input-py'].map(selector => document.querySelector(selector));
    if (inputs.some(input => !input || (input.value === '') || !input.checkValidity())) {return null;}
    return inputs.map(input => Number(input.value));
  }

  /** Writes the pivot fields.
   * @param {number[]} coords - [tile X, tile Y, pixel X, pixel Y]
   */
  #writePivot(coords) {
    ['bm-input-tx', 'bm-input-ty', 'bm-input-px', 'bm-input-py'].forEach((id, index) => this.updateInnerHTML(id, String(coords[index])));
  }

  /** A pivot field was edited by hand: the unlocked calque follows. */
  #pivotEdited() {
    const pivot = this.#readPivot();
    if (pivot && !this.#templateManager()?.calqueLocked) {this.#moveCalque(pivot);}
  }

  /** Moves the calque a moment after the last request (arrows and clicks come in bursts).
   * @param {number[]} coords - [tile X, tile Y, pixel X, pixel Y]
   */
  #moveCalque(coords) {
    const templateManager = this.#templateManager();
    if (!templateManager?.getActiveTemplate()) {
      this.handleDisplayError('Aucun calque à déplacer : choisis un template ou ajoute une image.');
      return;
    }
    clearTimeout(this.#moveTimeout);
    this.#moveTimeout = setTimeout(() => templateManager.moveActiveTemplate(coords), 250);
  }

  /** Shifts the pivot by whole pixels, across tile borders.
   * @param {number} deltaX - Pixels to the right
   * @param {number} deltaY - Pixels down
   */
  #nudge(deltaX, deltaY) {

    const pivot = this.#readPivot();
    if (!pivot) {this.handleDisplayError('Pivot incomplet : clique un pixel sur la carte pour en poser un.'); return;}

    const tileSize = 1000;
    const maxPixel = (2048 * tileSize) - 1;
    const globalX = Math.min(Math.max((pivot[0] * tileSize) + pivot[2] + deltaX, 0), maxPixel);
    const globalY = Math.min(Math.max((pivot[1] * tileSize) + pivot[3] + deltaY, 0), maxPixel);
    const coords = [Math.floor(globalX / tileSize), Math.floor(globalY / tileSize), globalX % tileSize, globalY % tileSize];

    this.#writePivot(coords);
    this.#moveCalque(coords);
  }

  /** Arrow keys nudge the unlocked calque. Keys are kept from wplace (no map pan) only in that case.
   * @param {KeyboardEvent} event - The key pressed
   */
  #handleNudgeKey(event) {
    if (this.#templateManager()?.calqueLocked) {return;}
    if (event.target.closest?.('input, select, textarea')) {return;}
    const deltas = {'ArrowUp': [0, -1], 'ArrowDown': [0, 1], 'ArrowLeft': [-1, 0], 'ArrowRight': [1, 0]};
    const delta = deltas[event.key];
    if (!delta) {return;}
    event.preventDefault();
    event.stopPropagation();
    this.#nudge(...delta);
  }

  /** Locks or unlocks the calque.
   * @param {boolean} locked - True to lock
   */
  #setLocked(locked) {
    const templateManager = this.#templateManager();
    if (templateManager) {templateManager.calqueLocked = locked;}

    const button = document.querySelector('#bm-calque-lock');
    if (button) {
      button.setAttribute('aria-pressed', String(locked));
      button.innerHTML = `${locked ? icons.lock : icons.unlock}<span>${locked ? 'Verrouillé' : 'Déverrouillé'}</span>`;
    }

    const movePanel = document.querySelector('#bm-calque-move');
    if (movePanel) {movePanel.hidden = locked;}
  }

  /** The select picked a template: it becomes the calque, at the indicated pivot.
   * @param {string} key - Library key, or '' for no calque
   */
  async #activateSelectedTemplate(key) {
    await this.#templateManager()?.activateTemplate(key || null, key ? this.#readPivot() : null);
  }

  /** An image was chosen: it becomes a new template of the library, placed at the pivot.
   * @param {HTMLInputElement} input - The file input
   */
  async #addImage(input) {
    const file = input.files?.[0];
    if (!file) {return;}
    const pivot = this.#readPivot();
    if (!pivot) {
      this.handleDisplayError('Pivot incomplet : clique le pixel de départ sur la carte, prends-le avec le bouton repère, puis ajoute l\'image.');
      return;
    }
    await this.#templateManager()?.createTemplate(file, file.name.replace(/\.[^/.]+$/, ''), pivot);
    input.value = ''; // The same image can be added again
    const button = input.nextElementSibling;
    if (button) {button.textContent = 'Ajouter une image'; button.style.maxWidth = '';}
  }

  /** Deletes the calque from the library, after confirmation. */
  async #removeCalque() {
    const templateManager = this.#templateManager();
    const active = templateManager?.getActiveTemplate();
    if (!active) {return;}
    if (!window.confirm(`Supprimer le calque « ${active.displayName} » ? Il sera retiré de la carte et de la bibliothèque, définitivement.`)) {return;}
    await templateManager.deleteTemplate(active.templateKey);
  }

  /** Asks for a progress refresh. Tiles arrive in bursts: refreshes are grouped every 250 ms.
   * @since 0.97.2
   */
  updateProgress() {
    if (this.#progressTimeout) {return;}
    this.#progressTimeout = setTimeout(() => {
      this.#progressTimeout = null;
      this.#renderProgress();
    }, 250);
  }

  /** Pending progress refresh, if any @type {number | null} */
  #progressTimeout = null;

  /** Draws the progress block and the paint pots from the templates' pixel counts.
   * Correct counts only exist for tiles seen this session, so the note says when some are missing.
   * @since 0.97.2
   */
  #renderProgress() {

    const templates = this.apiManager?.templateManager?.templatesArray ?? [];

    let pixelsTotal = 0;
    let pixelsCorrect = 0;
    let tilesSeen = 0;
    let tilesTotal = 0;
    const totalPerColor = new Map();
    const correctPerColor = new Map();

    for (const template of templates) {
      pixelsTotal += Number(template.pixelCount?.total) || 0;

      for (const [colorID, count] of template.pixelCount?.colors ?? new Map()) {
        totalPerColor.set(colorID, (totalPerColor.get(colorID) ?? 0) + (Number(count) || 0));
      }

      const correctPerTile = template.pixelCount?.correct ?? {};
      tilesSeen += Object.keys(correctPerTile).length;
      tilesTotal += Object.keys(template.chunked ?? {}).length;

      for (const tileCounts of Object.values(correctPerTile)) {
        for (const [colorID, count] of tileCounts) {
          if (colorID == 0) {continue;} // Transparent never counts as painted
          const correct = Number(count) || 0;
          pixelsCorrect += correct;
          correctPerColor.set(colorID, (correctPerColor.get(colorID) ?? 0) + correct);
        }
      }
    }

    const hasTemplates = pixelsTotal > 0;
    const pixelsLeft = Math.max(pixelsTotal - pixelsCorrect, 0);
    const percent = hasTemplates ? Math.min(pixelsCorrect / pixelsTotal, 1) : 0;

    this.updateInnerHTML('bm-progress-count', hasTemplates ? `${localizeNumber(pixelsCorrect)} / ${localizeNumber(pixelsTotal)}` : 'Aucun calque', true);
    this.updateInnerHTML('bm-progress-percent', hasTemplates ? `${Math.floor(percent * 100)} %` : '', true);
    this.updateInnerHTML('bm-band-percent', hasTemplates ? `${Math.floor(percent * 100)} %` : '', true);
    this.updateInnerHTML('bm-progress-left', hasTemplates ? (pixelsLeft == 0 ? 'Template terminé' : `${localizeNumber(pixelsLeft)} pixel${pixelsLeft == 1 ? '' : 's'} à poser`) : '', true);
    this.updateInnerHTML('bm-progress-tiles', (hasTemplates && (tilesSeen < tilesTotal)) ? `${tilesSeen} / ${tilesTotal} tuiles vues : parcours le template sur la carte pour compléter les compteurs.` : '', true);

    const fill = document.querySelector('#bm-progress-fill');
    if (fill) {fill.style.width = `${(percent * 100).toFixed(2)}%`;}

    // Paint pots: the most paint left first, finished colors last
    const pots = document.querySelector('#bm-pots');
    const potsEmpty = document.querySelector('#bm-pots-empty');
    if (!pots) {return;}

    if (potsEmpty) {potsEmpty.hidden = hasTemplates;}

    const hiddenColors = this.#templateManager()?.shouldFilterColor ?? new Map();

    const colors = [...totalPerColor]
      .filter(([colorID, total]) => (colorID != 0) && (colorID != -2) && (total > 0))
      .map(([colorID, total]) => {
        const correct = Math.min(correctPerColor.get(colorID) ?? 0, total);
        return { colorID, total, correct, left: total - correct };
      })
      .sort((a, b) => ((a.left == 0) - (b.left == 0)) || (b.left - a.left) || (a.colorID - b.colorID));

    const potElements = colors.map(({ colorID, total, correct, left }) => {
      const paletteColor = colorpalette.find(color => color.id == colorID);
      const name = (colorID == -1) ? 'Pixels à effacer' : (paletteColor ? frenchColorName(paletteColor.name) : `Couleur ${colorID}`);
      const rgb = paletteColor?.rgb ?? [222, 250, 206];

      const isHidden = !!hiddenColors.get(colorID);

      const pot = document.createElement('li');
      pot.className = 'bm-pot';
      if (left == 0) {pot.classList.add('bm-pot-done');}
      if (colorID == -1) {pot.classList.add('bm-pot-erase');}
      if (isHidden) {pot.classList.add('bm-pot-hidden');}
      pot.style.setProperty('--bm-pot-color', `rgb(${rgb.join(' ')})`);
      pot.style.setProperty('--bm-pot-level', String(total ? left / total : 0));

      // The pot makes its pixels left blink on the map
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'bm-pot-toggle';
      toggle.title = `${name} : ${localizeNumber(correct)} / ${localizeNumber(total)} posés. Clic : faire clignoter les pixels restants sur la carte`;
      toggle.onclick = () => this.#highlightColor(colorID, name, rgb);

      // The eye shows or hides the color on the calque
      const visibility = document.createElement('button');
      visibility.type = 'button';
      visibility.className = 'bm-pot-visibility';
      visibility.setAttribute('aria-pressed', String(isHidden));
      visibility.setAttribute('aria-label', `${isHidden ? 'Réafficher' : 'Masquer'} ${name} sur le calque`);
      visibility.title = `${isHidden ? 'Réafficher' : 'Masquer'} sur le calque`;
      visibility.innerHTML = isHidden ? icons.eyeOff : icons.eye;
      visibility.onclick = () => this.#toggleColor(colorID, name);

      const jar = document.createElement('span');
      jar.className = 'bm-pot-jar';
      jar.setAttribute('aria-hidden', 'true');
      jar.appendChild(document.createElement('span')).className = 'bm-pot-paint';

      const label = document.createElement('span');
      label.className = 'bm-pot-id';
      label.textContent = (colorID == -1) ? 'Eff.' : `#${String(colorID).padStart(2, '0')}`;

      const remaining = document.createElement('span');
      remaining.className = 'bm-pot-left';
      remaining.textContent = (left == 0) ? 'fini' : localizeNumber(left);

      const screenReaderText = document.createElement('span');
      screenReaderText.className = 'bm-screenreader';
      screenReaderText.textContent = `${name}, ${left == 0 ? 'terminée' : `${localizeNumber(left)} restants`}${isHidden ? ', masquée sur le calque' : ''}`;

      toggle.append(jar, label, remaining, screenReaderText);
      pot.append(toggle, visibility);
      return pot;
    });

    pots.replaceChildren(...potElements);

    // One switch for every pot: hide all while some color shows, show all once every one is hidden
    this.#potColorIDs = colors.map(({ colorID }) => colorID);
    const hiddenCount = this.#potColorIDs.filter(colorID => hiddenColors.get(colorID)).length;
    const allHidden = (this.#potColorIDs.length > 0) && (hiddenCount == this.#potColorIDs.length);
    const toggleAll = document.querySelector('#bm-pots-show-all');
    if (toggleAll) {
      toggleAll.hidden = !hasTemplates || (this.#potColorIDs.length == 0);
      toggleAll.setAttribute('aria-pressed', String(allHidden));
      toggleAll.textContent = allHidden
        ? 'Tout réafficher'
        : `Tout masquer${hiddenCount ? ` (${hiddenCount} déjà masquée${hiddenCount == 1 ? '' : 's'})` : ''}`;
    }
  }

  /** Handles pasting into the coordinate input boxes in the main Calquyt window.
   * @param {Overlay} instance - The Overlay class instance
   * @param {HTMLInputElement} input - The input element that was pasted into
   * @param {ClipboardEvent} event - The event that triggered this
   * @since 0.88.426
   */
  async #coordinateInputPaste(instance, input, event) {

    event.preventDefault(); // Stops the paste so we can process it

    const data = await getClipboardData(event); // Obtains the clipboard text

    const coords = data.split(/[^a-zA-Z0-9]+/) // Split. Delimiter to split on is "alphanumeric" `f00 bar 4` -> `['f00', 'bar', '4', '']`
      .filter(index => index) // Only preserves non-empty indexes `['f00', 'bar', '4']`
      .map(Number) // Converts every index to a number `[NaN, NaN, 4]`
      .filter(number => !isNaN(number) // Removes NaN `[4]`
    );

    // If there are only two coordinates, and they were pasted into the pixel coords...
    if ((coords.length == 2) && (input.id == 'bm-input-px')) {
      // ...then paste into the pixel inputs

      instance.updateInnerHTML('bm-input-px', coords?.[0] ?? '');
      instance.updateInnerHTML('bm-input-py', coords?.[1] ?? '');
    } else if ((coords.length == 1)) {
      // Else if there is only 1 coordinate, we paste into the input like normal

      instance.updateInnerHTML(input.id, coords?.[0] ?? '');
    } else {
      // Else we paste like normal

      instance.updateInnerHTML('bm-input-tx', coords?.[0] ?? '');
      instance.updateInnerHTML('bm-input-ty', coords?.[1] ?? '');
      instance.updateInnerHTML('bm-input-px', coords?.[2] ?? '');
      instance.updateInnerHTML('bm-input-py', coords?.[3] ?? '');
    }
  }

  /** Populates the settingsManager variable with the settingsManager class.
   * @param {SettingsManager} settingsManager - The settingsManager class instance
   * @since 0.92.67
   */
  setSettingsManager(settingsManager) {
    this.settingsManager = settingsManager;
  }
}