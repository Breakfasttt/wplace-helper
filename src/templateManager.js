import SettingsManager from "./settingsManager";
import Template from "./Template";
import { base64ToUint8, colorpaletteForCalquyt, consoleCSS, consoleDebug, consoleError, consoleInfo, consoleLog, consoleWarn, localizeNumber, numberToEncoded, sleep, viewCanvasInNewTab } from "./utils";
import WindowMain from "./WindowMain";
import WindowWizard from "./WindowWizard";

/** Reads stored template coordinates.
 * @param {string | number[]} coords - E.g. "1043, 722, 120, 455"
 * @returns {number[] | null} [tile X, tile Y, pixel X, pixel Y], or null if malformed
 */
function parseTemplateCoords(coords) {
  const numbers = String(coords ?? '').split(/[^0-9]+/).filter(Boolean).map(Number);
  return (numbers.length == 4) ? numbers : null;
}

/** Manages the template system.
 * This class handles all external requests for template modification, creation, and analysis.
 * It serves as the central coordinator between template instances and the user interface.
 * @class TemplateManager
 * @since 0.55.8
 * @example
 * // JSON structure for a template made in schema version 2.0.0.
 * // Note: The pixel "colors" Object contains more than 2 keys.
 * // Note: The template tiles are stored as base64 PNG images.
 * {
 *   "whoami": "BlueMarble",
 *   "scriptVersion": "1.13.0",
 *   "schemaVersion": "2.0.0",
 *   "templates": {
 *     "0 $Z": {
 *       "name": "My Template",
 *       "enabled": true,
 *       "pixels": {
 *         "total": 40399,
 *         "colors": {
 *           "-2": 40000,
 *           "0": 399
 *         }
 *       }
 *       "tiles": {
 *         "1231,0047,183,593": "iVBORw0KGgoAAAANSUhEUgAA",
 *         "1231,0048,183,000": "AAAFCAYAAACNbyblAAAAHElEQVQI12P4"
 *       }
 *     },
 *     "1 $Z": {
 *       "name": "My Template",
 *       "URL": "https://github.com/SwingTheVine/Wplace-BlueMarble/blob/main/dist/assets/Favicon.png",
 *       "URLType": "template",
 *       "enabled": false,
 *       "pixels": {
 *         "total": 40399,
 *         "colors": {
 *           "-2": 40000,
 *           "0": 399
 *         }
 *       }
 *       "tiles": {
 *         "375,1846,276,188": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA",
 *         "376,1846,000,188": "data:image/png;AAAFCAYAAACNbyblAAAAHElEQVQI12P4"
 *       }
 *     }
 *   }
 * }
 * @example
 * // JSON structure for a template made in schema version 1.0.0.
 * // Note: The template tiles are stored as base64 PNG images.
 * {
 *   "whoami": "BlueMarble",
 *   "scriptVersion": "1.13.0",
 *   "schemaVersion": "1.0.0",
 *   "templates": {
 *     "0 $Z": {
 *       "name": "My Template",
 *       "enabled": true,
 *       "coords": "2000, 230, 45, 201"
 *       "palette": {
 *         "0,0,0": {
 *            "count": 123,
 *            "enabled": true
 *         },
 *         "255,255,255": {
 *            "count": 1315,
 *            "enabled": false
 *         }
 *       }
 *       "tiles": {
 *         "1231,0047,183,593": "iVBORw0KGgoAAAANSUhEUgAA",
 *         "1231,0048,183,000": "AAAFCAYAAACNbyblAAAAHElEQVQI12P4"
 *       }
 *     }
 *   }
 * }
 */
export default class TemplateManager {

  /** The constructor for the {@link TemplateManager} class.
   * @param {string} name - The name of the userscript
   * @param {string} version - The version of the userscript (SemVer as string)
   * @since 0.55.8
   */
  constructor(name, version) {

    // Meta
    this.name = name; // Name of userscript
    this.version = version; // Version of userscript
    this.windowMain = null; // The main instance of the Overlay class
    this.settingsManager = null; // The main instance of the SettingsManager class
    this.schemaVersion = '2.0.0'; // Version of JSON schema
    this.userID = null; // The ID of the current user
    this.tileSize = 1000; // The number of pixels in a tile. Assumes the tile is square
    this.drawMult = 3; // The enlarged size for each pixel. E.g. when "3", a 1x1 pixel becomes a 1x1 pixel inside a 3x3 area. MUST BE ODD
    this.paletteTolerance = 3; // Tolerance for how close an RGB value has to be in order to be considered a color. A tolerance of "3" means the sum of the RGB can be up to 3 away from the actual value.
    this.paletteBM = colorpaletteForCalquyt(this.paletteTolerance); // Retrieves the color palette BM will use as an Object containing multiple Uint32Arrays
    
    // Template
    this.template = null; // The template image.
    this.templateState = ''; // The state of the template ('blob', 'proccessing', 'template', etc.)
    /** An Array of Template classes @type {Array<Template>} */
    this.templatesArray = []; // All Template instnaces currently loaded (Template)
    this.templatesJSON = null; // All templates currently loaded (JSON)
    this.templatesShouldBeDrawn = true; // Should ALL templates be drawn to the canvas?
    this.activeTemplateKey = null; // Library key of the calque (the one template drawn)
    this.calqueLocked = true; // Unlocked: clicking a map pixel or the arrows moves the calque
    this.storeTimeout = null; // Pending library save
    this.templatePixelsCorrect = null; // An object where the keys are the tile coords, and the values are Maps (BM palette color IDs) containing the amount of correctly placed pixels for that tile in this template
    /** Will contain all color ID's to filter @type {Map<number, boolean>} */
    this.shouldFilterColor = new Map();

    // Rendered tile cache (wplace re-fetches the same tiles often)
    /** Rendered tiles, oldest first. Key = tile coords + input hash + render state @type {Map<string, {blob: Blob, correct: Array<[Object, Map<number, number>]>}>} */
    this.tileCache = new Map();
    this.tileCacheMaxSize = 64; // Rendered 3x tiles are mostly transparent PNGs: a few hundred KB each
    this.objectIDs = new WeakMap(); // Stable IDs for template instances, used in cache keys
    this.nextObjectID = 1;

    // Target rings around the last pixels to fill
    this.ringThreshold = 30; // Rings are drawn on a tile when it has this many pixels to fill, or fewer
  }

  /** Updates the stored instance of the main window.
   * @param {WindowMain} windowMain - The main window instance
   * @since 0.91.54
   */
  setWindowMain(windowMain) {
    this.windowMain = windowMain;
  }

  /** Updates the stored instance of the SettingsManager.
   * @param {SettingsManager} settingsManager - The settings manager instance
   * @since 0.91.54
   */
  setSettingsManager(settingsManager) {
    this.settingsManager = settingsManager;
  }

  /** Creates the JSON object to store templates in
   * @returns {{ whoami: string, scriptVersion: string, schemaVersion: string, templates: Object }} The JSON object
   * @since 0.65.4
   */
  async createJSON() {
    return {
      "whoami": 'BlueMarble', // Template storage format (Blue Marble's), not the script name: Calquyt reads and writes the same format
      "scriptVersion": this.version, // Version of userscript
      "schemaVersion": this.schemaVersion, // Version of JSON schema
      "templates": {} // The templates
    };
  }

  /** Creates the template from the inputed file blob
   * @param {File} blob - The file blob to create a template from
   * @param {string} name - The display name of the template
   * @param {Array<number, number, number, number>} coords - The coordinates of the top left corner of the template
   * @since 0.65.77
   */
  async createTemplate(blob, name, coords) {

    // Creates the JSON object if it does not already exist
    if (!this.templatesJSON) {this.templatesJSON = await this.createJSON(); consoleDebug(`%c${this.name}%c: Creating %cJSON%c for templates...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);}

    this.windowMain.handleDisplayStatus(`Création du template en ${coords.join(', ')}…`);

    // Creates a new template instance
    const template = new Template({
      displayName: name,
      sortID: this.#nextSortID(), // Each template of the library gets its own key
      authorID: numberToEncoded(this.userID || 0),
      file: blob,
      coords: coords,
      scriptName: this.name,
    });

    // Does the user want to skip transparent tiles while creating templates?
    const shouldSkipTransTiles = !this.settingsManager?.userSettings?.flags?.includes('hl-noSkip');

    // Does the user want to aggressively skip transparent tiles while creating templates?
    const shouldAggSkipTransTiles = this.settingsManager?.userSettings?.flags?.includes('hl-agSkip');

    console.debug(`%c${this.scriptName}%c: User Settings:\nShould Skip: %c${shouldSkipTransTiles}%c;\nShould Agg Skip: %c${shouldAggSkipTransTiles}%c`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    const { templateTiles, templateTilesBuffers } = await template.createTemplateTiles(this.tileSize, this.paletteBM, shouldSkipTransTiles, shouldAggSkipTransTiles); // Chunks the tiles
    
    template.chunked = templateTiles; // Stores the chunked tile bitmaps

    // Converts total pixel Object/Map variables into JSON-ready format
    const _pixels = { "total": template.pixelCount.total, "colors": Object.fromEntries(template.pixelCount.colors) }

    // Appends a child into the templates object
    // The child's name is the number of templates already in the list (sort order) plus the encoded player ID
    const templateKey = `${template.sortID} ${template.authorID}`;
    template.templateKey = templateKey;

    // The new template becomes the only active one of the library
    for (const entry of Object.values(this.templatesJSON.templates)) {entry.enabled = false;}

    this.templatesJSON.templates[templateKey] = {
      "name": template.displayName, // Display name of template
      "coords": coords.join(', '), // The coords of the template
      "enabled": true,
      "pixels": _pixels, // The total pixels in the template
      "tiles": templateTilesBuffers // Stores the chunked tile buffers
    };

    this.templatesArray = [template]; // One active template at a time: the calque
    this.activeTemplateKey = templateKey;

    this.windowMain.handleDisplayStatus(`Calque « ${template.displayName} » posé en ${coords.join(', ')}. Parcours-le sur la carte pour compter les pixels.`);
    this.windowMain.onCalqueChanged?.();

    console.info(`%c${this.name}%c: There are now %c${Object.keys(this.templatesJSON.templates).length}%c templates loaded!`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
    console.debug(`%c${this.name}%c: Value of %ctemplatesJSON%c:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, this.templatesJSON);
    console.debug(`%c${this.name}%c: Value of %ctemplatesArray%c:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, this.templatesArray);
    console.debug(`%c${this.name}%c: Value of %ctemplatesJSON%c as a string:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET,JSON.stringify(this.templatesJSON));

    await this.#storeTemplates();
  }

  /** Generates a {@link Template} class instance from the JSON object template.
   * {@link createTemplate()} will create a class instance and save to template storage.
   * `#loadTemplate()` will create a class instance without saving to the template storage.
   * @param {Object} template - The template to load
   * @since 0.88.504
   * @deprecated since unspecified time
   */
  #loadTemplate(templateObject) {

    // Calculates the pixel count
    const pixelCount = {
      total: templateObject.pixels?.total,
      colors: new Map(Object.entries(templateObject.pixels?.colors || {}).map(([key, value]) => [Number(key), value]))
    };

    // Creates the template
    const template = new Template({
      displayName: templateObject.displayName,
      sortID: Object.keys(this.templatesJSON.templates).length || 0,
      authorID: numberToEncoded(this.userID || 0),
      pixelCount: pixelCount,
      chunked: templateObject.tiles,
      scriptName: this.name,
    });

    template.calculateCoordsFromChunked(); // Updates `Template.coords`

    this.templatesArray.push(template);
  }

  /** Stores the JSON object of the loaded templates into TamperMonkey (GreaseMonkey) storage.
   * @since 0.72.7
   */
  async #storeTemplates() {
    await GM.setValue('bmTemplates', JSON.stringify(this.templatesJSON));
  }

  /** Lists the templates of the library (every stored template, active or not).
   * @returns {Array<{key: string, name: string, coords: number[] | null, total: number, active: boolean}>} The library, in creation order
   * @since 0.97.3
   */
  getLibrary() {
    return Object.entries(this.templatesJSON?.templates ?? {})
      .map(([key, entry]) => ({
        key: key,
        name: entry.name || 'Sans nom',
        coords: parseTemplateCoords(entry.coords),
        total: Number(entry.pixels?.total) || 0,
        active: key == this.activeTemplateKey
      }))
      .sort((a, b) => (Number(a.key.split(' ')[0]) || 0) - (Number(b.key.split(' ')[0]) || 0));
  }

  /** The active template (the calque), if any.
   * @returns {Template | undefined} The active template
   * @since 0.97.3
   */
  getActiveTemplate() {
    return this.templatesArray.find(template => template.templateKey == this.activeTemplateKey);
  }

  /** Makes a template of the library the calque, and optionally places it at a pivot.
   * @param {string | null} key - The library key, or null to show no calque
   * @param {number[] | null} pivot - Top left coordinates [tile X, tile Y, pixel X, pixel Y] to place it at, or null to keep its own
   * @since 0.97.3
   */
  async activateTemplate(key, pivot = null) {

    const templates = this.templatesJSON?.templates ?? {};
    for (const [entryKey, entry] of Object.entries(templates)) {entry.enabled = (entryKey == key);}

    if (!key || !templates[key]) {
      this.templatesArray = [];
      this.activeTemplateKey = null;
      this.#scheduleStore();
      this.windowMain?.handleDisplayStatus('Aucun calque affiché.');
      this.windowMain?.onCalqueChanged?.();
      return;
    }

    const template = await this.#instantiateTemplate(key, templates[key]);
    this.templatesArray = [template];
    this.activeTemplateKey = key;

    // Placed at the indicated pivot when it differs from the stored one
    if (pivot && (pivot.join(',') != template.coords?.join(','))) {
      await this.moveActiveTemplate(pivot);
      return;
    }

    this.#scheduleStore();
    this.windowMain?.handleDisplayStatus(`Calque « ${template.displayName} » affiché en ${template.coords?.join(', ')}.`);
    this.windowMain?.onCalqueChanged?.();
  }

  /** Moves the calque to new top left coordinates.
   * The template image is rebuilt from its chunks, then chunked again at the new place.
   * @param {number[]} coords - New top left coordinates [tile X, tile Y, pixel X, pixel Y]
   * @returns {Promise<boolean>} True if the calque moved
   * @since 0.97.3
   */
  async moveActiveTemplate(coords) {

    const current = this.getActiveTemplate();
    const entry = this.templatesJSON?.templates?.[this.activeTemplateKey];
    if (!current || !entry || !current.coords) {return false;}

    const image = await this.#rebuildTemplateImage(current);

    const template = new Template({
      displayName: current.displayName,
      sortID: current.sortID,
      authorID: current.authorID,
      file: image,
      coords: coords,
      scriptName: this.name,
    });

    const shouldSkipTransTiles = !this.settingsManager?.userSettings?.flags?.includes('hl-noSkip');
    const shouldAggSkipTransTiles = this.settingsManager?.userSettings?.flags?.includes('hl-agSkip');
    const { templateTiles, templateTilesBuffers } = await template.createTemplateTiles(this.tileSize, this.paletteBM, shouldSkipTransTiles, shouldAggSkipTransTiles);
    template.chunked = templateTiles;
    template.templateKey = this.activeTemplateKey;

    entry.coords = coords.join(', ');
    entry.tiles = templateTilesBuffers;
    entry.pixels = { "total": template.pixelCount.total, "colors": Object.fromEntries(template.pixelCount.colors) };

    this.templatesArray = [template];
    this.#scheduleStore();
    this.windowMain?.handleDisplayStatus(`Calque déplacé en ${coords.join(', ')}. Il se redessine quand wplace recharge les tuiles : bouge un peu la carte.`);
    this.windowMain?.onCalqueChanged?.();
    return true;
  }

  /** Deletes a template from the library, and from the map if it is the calque.
   * @param {string} key - The library key
   * @since 0.97.3
   */
  async deleteTemplate(key) {

    const entry = this.templatesJSON?.templates?.[key];
    if (!entry) {return;}

    delete this.templatesJSON.templates[key];

    if (key == this.activeTemplateKey) {
      this.templatesArray = [];
      this.activeTemplateKey = null;
    }

    await this.#storeTemplates();
    this.windowMain?.handleDisplayStatus(`Calque « ${entry.name || 'Sans nom'} » supprimé.`);
    this.windowMain?.onCalqueChanged?.();
  }

  /** Next free sort ID in the library.
   * @returns {number} The sort ID
   * @since 0.97.3
   */
  #nextSortID() {
    const sortIDs = Object.keys(this.templatesJSON?.templates ?? {}).map(key => Number(key.split(' ')[0]) || 0);
    return sortIDs.length ? Math.max(...sortIDs) + 1 : 0;
  }

  /** Saves the library a moment after the last change (moves come in bursts).
   * @since 0.97.3
   */
  #scheduleStore() {
    clearTimeout(this.storeTimeout);
    this.storeTimeout = setTimeout(() => this.#storeTemplates(), 1000);
  }

  /** Rebuilds the 1x template image from its 3x chunks: each pixel is the center of its 3x3 block.
   * @param {Template} template - The template to rebuild
   * @returns {Promise<Blob>} The template image as a PNG
   * @since 0.97.3
   */
  async #rebuildTemplateImage(template) {

    const mult = this.drawMult;
    const center = Math.floor(mult / 2);
    const [originTileX, originTileY, originPixelX, originPixelY] = template.coords.map(Number);
    const originX = (originTileX * this.tileSize) + originPixelX;
    const originY = (originTileY * this.tileSize) + originPixelY;

    let width = 0;
    let height = 0;
    const chunks = [];

    for (const [key, chunk32] of Object.entries(template.chunked32 ?? {})) {
      const [tileX, tileY, pixelX, pixelY] = key.split(',').map(Number);
      const chunkWidth3x = template.chunked[key].width;
      const chunkHeight3x = template.chunked[key].height;
      const offsetX = (tileX * this.tileSize) + pixelX - originX;
      const offsetY = (tileY * this.tileSize) + pixelY - originY;
      chunks.push({ chunk32, chunkWidth3x, chunkHeight3x, offsetX, offsetY });
      width = Math.max(width, offsetX + Math.floor(chunkWidth3x / mult));
      height = Math.max(height, offsetY + Math.floor(chunkHeight3x / mult));
    }

    const image = new ImageData(Math.max(width, 1), Math.max(height, 1));
    const image32 = new Uint32Array(image.data.buffer);

    for (const { chunk32, chunkWidth3x, chunkHeight3x, offsetX, offsetY } of chunks) {
      for (let y = 0; y < Math.floor(chunkHeight3x / mult); y++) {
        for (let x = 0; x < Math.floor(chunkWidth3x / mult); x++) {
          image32[((offsetY + y) * image.width) + offsetX + x] = chunk32[(((y * mult) + center) * chunkWidth3x) + (x * mult) + center];
        }
      }
    }

    const canvas = new OffscreenCanvas(image.width, image.height);
    canvas.getContext('2d').putImageData(image, 0, 0);
    return await canvas.convertToBlob({ type: 'image/png' });
  }

  /** Builds a {@link Template} instance from a library entry (its stored chunks).
   * @param {string} key - The library key, e.g. "0 $Z"
   * @param {Object} entry - The stored template
   * @returns {Promise<Template>} The template instance
   * @since 0.97.3
   */
  async #instantiateTemplate(key, entry) {

    const [sortID, authorID] = key.split(' ');
    const actualTileSize = this.tileSize * this.drawMult;
    const templateTiles = {};
    const templateTiles32 = {};

    for (const [tile, encodedTile] of Object.entries(entry.tiles ?? {})) {
      const templateBlob = new Blob([base64ToUint8(encodedTile)], { type: "image/png" });
      const templateBitmap = await createImageBitmap(templateBlob);
      templateTiles[tile] = templateBitmap;

      const canvas = new OffscreenCanvas(actualTileSize, actualTileSize);
      const context = canvas.getContext('2d');
      context.drawImage(templateBitmap, 0, 0);
      templateTiles32[tile] = new Uint32Array(context.getImageData(0, 0, templateBitmap.width, templateBitmap.height).data.buffer);
    }

    const template = new Template({
      displayName: entry.name || 'Sans nom',
      sortID: Number(sortID) || 0,
      authorID: authorID || '',
      scriptName: this.name,
    });
    template.pixelCount = {
      total: entry.pixels?.total,
      colors: new Map(Object.entries(entry.pixels?.colors || {}).map(([colorID, count]) => [Number(colorID), count]))
    };
    template.chunked = templateTiles;
    template.chunked32 = templateTiles32;
    template.templateKey = key;
    template.coords = parseTemplateCoords(entry.coords);
    if (!template.coords) {template.calculateCoordsFromChunked();}

    return template;
  }

  /** Disables the template from view
   */
  async disableTemplate() {

    // Creates the JSON object if it does not already exist
    if (!this.templatesJSON) {this.templatesJSON = await this.createJSON(); consoleDebug(`%c${this.name}%c: Creating %cJSON%c for templates...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);}


  }

  /** Downloads all templates loaded.
   * Specifically, this downloads all templates LOADED in memory (hot storage).
   * This is NOT the templates saved in user storage (cold storage).
   * If a template is too big to store in user-storage, then this is the only way to download the template.
   * @since 0.88.499
   * @see {@link downloadAllTemplatesFromStorage()}
   */
  async downloadAllTemplates() {

    consoleInfo(`%c${this.name}%c: Downloading all templates...`, consoleCSS.BLUE, consoleCSS.RESET);
    consoleDebug(`%c${this.name}%c: Templates to download: `, consoleCSS.BLUE, consoleCSS.RESET, this.templatesArray);

    // For each template loaded...
    for (const template of this.templatesArray) {

      await this.downloadTemplate(template); // Downloads the template

      await sleep(500); // Avoids download throttling from the browser
    }
  }

  /** Downloads all templates from Calquyt's template storage.
   * Specifically, it downloads all templates from cold storage.
   * These templates may NOT be loaded in memory (hot storage).
   * @since 0.88.474
   * @see {@link downloadAllTemplates()}
   */
  async downloadAllTemplatesFromStorage() {

    // Templates in user storage
    const templates = JSON.parse(await GM.getValue('bmTemplates', '{}'))?.templates;

    console.debug(`%c${this.name}%c: Templates in user storage: `, consoleCSS.BLUE, consoleCSS.RESET, templates);

    // If there is at least one template loaded...
    if (Object.keys(templates).length > 0) {

      // For each template loaded...
      for (const [key, template] of Object.entries(templates)) {

        // If the template is a direct child of the templates Object...
        if (templates.hasOwnProperty(key)) {
          
          // Downloads the template using a dummy Template instance
          await this.downloadTemplate(new Template({
            displayName: template.name,
            sortID: key.split(' ')?.[0],
            authorID: key.split(' ')?.[1],
            chunked: template.tiles,
            scriptName: this.name,
          }));

          await sleep(500); // Avoids download throttling from the browser
        }
      }
    }
  }

  /** Downloads the template passed-in.
   * @param {Template} template - The template class instance to download
   * @since 0.88.499
   */
  async downloadTemplate(template) {

    template.calculateCoordsFromChunked(); // Updates `Template.coords`

    // Constructs the file name to download as
    const templateFileName = `${template.coords.join('-')}_${template.displayName.replaceAll(' ', '-')}`;

    // Converts `Template.chunked` to a blob
    const blob = await this.convertTemplateToBlob(template);

    // Downloads the template
    await GM.download({
      url: URL.createObjectURL(blob),
      name: templateFileName + '.png',
      conflictAction: 'uniquify',
      onload: () => {consoleInfo(`%c${this.name}%c: Download of template '%c${templateFileName}%c' complete!`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);},
      onerror: (error, details) => {consoleError(`%c${this.name}%c: Download of template '%c${templateFileName}%c' failed because ${error}! Details: ${details}`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);},
      ontimeout: () => {consoleWarn(`%c${this.name}%c: Download of template '%c${templateFileName}%c' has timed out!`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);}
    });
  }

  /** Converts a Template class instance into a Blob. 
   * Specifically, this takes `Template.chunked` and converts it to a Blob.
   * @since 0.88.504
   * @returns {Promise<Blob>} A Promise of a Blob PNG image of the template
   */
  async convertTemplateToBlob(template) {

    console.debug(`%c${this.name}%c: Template to convert to a blob: `, consoleCSS.BLUE, consoleCSS.RESET, template);

    const templateTiles64 = template.chunked; // Tiles of template image as base 64

    // Sorts the keys of the tiles (Object -> Array)
    const templateTileKeysSorted = Object.keys(templateTiles64).sort();

    // Turns the base64 tiles into Images
    const templateTilesImageSorted = await Promise.all(templateTileKeysSorted.map(tileKey => convertBase64ToImage(templateTiles64[tileKey])));

    // Absolute pixel coordinates for smallest (top left) and largest (bottom right) pixel coordinates
    let absoluteSmallestX = Infinity;
    let absoluteSmallestY = Infinity;
    let absoluteLargestX = 0;
    let absoluteLargestY = 0;

    // Calculates the minimum and maximum (X, Y) absolute coordinates
    templateTileKeysSorted.forEach((key, index) => {

      // Deconstructs the tile coordinates
      const [tileX, tileY, pixelX, pixelY] = key.split(',').map(Number);

      const tileImage = templateTilesImageSorted[index]; // Obtains the image for this tile

      // Calculates the absolute pixel coordinates for this tile
      const absoluteX = (tileX * this.tileSize) + pixelX;
      const absoluteY = (tileY * this.tileSize) + pixelY;

      // Record the smallest/largest absolute coordinates if and only if this tile is the smallest/largest. Otherwise, use previous best
      absoluteSmallestX = Math.min(absoluteSmallestX, absoluteX);
      absoluteSmallestY = Math.min(absoluteSmallestY, absoluteY);
      absoluteLargestX = Math.max(absoluteLargestX, absoluteX + (tileImage.width / this.drawMult));
      absoluteLargestY = Math.max(absoluteLargestY, absoluteY + (tileImage.height / this.drawMult));
    })

    console.debug(`%c${this.name}%c: Absolute coordinates: (%c${absoluteSmallestX}%c, %c${absoluteSmallestY}%c) and (%c${absoluteLargestX}%c, %c${absoluteLargestY}%c)`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    // Calculates the template/canvas width and height
    const templateWidth = absoluteLargestX - absoluteSmallestX;
    const templateHeight = absoluteLargestY - absoluteSmallestY;
    const canvasWidth = templateWidth * this.drawMult;
    const canvasHeight = templateHeight * this.drawMult;

    console.debug(`%c${this.name}%c: Template Width: %c${templateWidth}%cpx\nTemplate Height: %c${templateHeight}%cpx\nCanvas Width: %c${canvasWidth}%cpx\nCanvas Height: %c${canvasHeight}%cpx`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    // Creates a new canvas the size of the template
    const canvas = new OffscreenCanvas(canvasWidth, canvasHeight);
    const context = canvas.getContext('2d');

    // For each tile...
    templateTileKeysSorted.forEach((key, index) => {

      // Deconstructs the tile coordinates
      const [tileX, tileY, pixelX, pixelY] = key.split(',').map(Number);

      const tileImage = templateTilesImageSorted[index]; // Obtains the image for this tile

      // Calculates the absolute pixel coordinates for this tile
      const absoluteX = (tileX * this.tileSize) + pixelX;
      const absoluteY = (tileY * this.tileSize) + pixelY;

      console.debug(`%c${this.name}%c: Drawing tile (%c${tileX}%c, %c${tileY}%c, %c${pixelX}%c, %c${pixelY}%c) (%c${absoluteX}%c, %c${absoluteY}%c) at (%c${absoluteX - absoluteSmallestX}%c, %c${absoluteY - absoluteSmallestY}%c) on the canvas...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

      // Draws the tile to the canvas
      context.drawImage(tileImage, (absoluteX - absoluteSmallestX) * this.drawMult, (absoluteY - absoluteSmallestY) * this.drawMult, tileImage.width, tileImage.height);
    })

    // The expanded template is now on the canvas

    context.globalCompositeOperation = "destination-over"; // Draw under the canvas (new draws only show in place of transparent pixels)

    // Extends the template vertically to create columns
    context.drawImage(canvas, 0, -1);
    context.drawImage(canvas, 0, 1);

    // Extends the columns horizontally to become a solid template
    context.drawImage(canvas, -1, 0);
    context.drawImage(canvas, 1, 0);

    const smallCanvas = new OffscreenCanvas(templateWidth, templateHeight);
    const smallContext = smallCanvas.getContext("2d");

    smallContext.imageSmoothingEnabled = false; // Forces nearest neighbor scaling algorithm

    // Downscale the template
    smallContext.drawImage(
      canvas,
      0, 0, templateWidth * this.drawMult, templateHeight * this.drawMult, // Source image size
      0, 0, templateWidth, templateHeight // Small canvas size
    );

    // Returns a blob
    return smallCanvas.convertToBlob({ type: 'image/png' });

    /** Turns a chunked base 64 string template tile into an Image template tile
     * @param {string} base64 - Base64 string of image data (without URI header)
     * @since 0.88.474
     * @returns {Promise} Promise to load a new Image()
     */
    function convertBase64ToImage(base64) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = "data:image/png;base64," + base64;
      });
    }
  }

  /** Draws all templates on the specified tile.
   * This method handles the rendering of template overlays on individual tiles.
   * @param {File} tileBlob - The pixels that are placed on a tile
   * @param {Array<number>} tileCoords - The tile coordinates [x, y]
   * @since 0.65.77
   */
  async drawTemplateOnTile(tileBlob, tileCoords) {

    // Returns early if no templates should be drawn
    if (!this.templatesShouldBeDrawn) {return tileBlob;}

    const drawSize = this.tileSize * this.drawMult; // Calculate draw multiplier for scaling

    // Format tile coordinates with proper padding for consistent lookup
    tileCoords = tileCoords[0].toString().padStart(4, '0') + ',' + tileCoords[1].toString().padStart(4, '0');

    console.debug(`%c${this.name}%c: Searching for templates in tile: "%c${tileCoords}%c"`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    const templateArray = this.templatesArray; // Stores a copy for sorting
    console.debug(`%c${this.name}%c: %ctemplateArray%c before sorting: `, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, templateArray);

    // Sorts the array of Template class instances. 0 = first = lowest draw priority
    templateArray.sort((a, b) => {return a.sortID - b.sortID;});

    console.debug(`%c${this.name}%c: %ctemplateArray%c after sorting: `, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, templateArray);

    // Retrieves the relavent template tile blobs
    const templatesToDraw = templateArray
      .map(template => {
        const matchingTiles = Object.keys(template.chunked).filter(tile =>
          tile.startsWith(tileCoords)
        );

        if (matchingTiles.length === 0) {return null;} // Return null when nothing is found

        // Retrieves the blobs of the templates for this tile
        const matchingTileBlobs = matchingTiles.map(tile => {

          const coords = tile.split(','); // [x, y, x, y] Tile/pixel coordinates
          
          return {
            instance: template,
            bitmap: template.chunked[tile],
            chunked32: template.chunked32?.[tile],
            tileCoords: [coords[0], coords[1]],
            pixelCoords: [coords[2], coords[3]]
          }
        });

        return matchingTileBlobs?.[0];
      })
    .filter(Boolean);

    console.debug(`%c${this.name}%c: Templates to draw on tile "%c${tileCoords}%c": `, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, templatesToDraw);

    const templateCount = templatesToDraw?.length || 0; // Number of templates to draw on this tile
    console.debug(`%c${this.name}%c: %ctemplateCount%c = %c${templateCount}%c`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    // No templates on this tile: return the original tile early.
    // Progress is shown by the main window's progress block (see `WindowMain#updateProgress`)
    if (templateCount == 0) {return tileBlob;}
    
    // Obtains the highlight pattern
    const highlightPattern = this.settingsManager?.userSettings?.highlight || [[2, 0, 0], [2, -1, 0], [2, 1, 0], [2, 0, -1], [2, 0, 1]]; // Default: template-colored "+" cross on pixels to fill

    // Returns the cached render if neither the tile nor the render state changed since last time
    const cacheKey = await this.#buildTileCacheKey(tileBlob, tileCoords, templatesToDraw, highlightPattern);
    const cachedTile = this.#readTileCache(cacheKey);
    if (cachedTile) {
      for (const [instance, pixelsCorrect] of cachedTile.correct) {
        instance.pixelCount['correct'] ??= {};
        instance.pixelCount['correct'][tileCoords] = pixelsCorrect;
      }
      this.windowMain?.updateProgress?.();
      return cachedTile.blob;
    }
    const correctForCache = [];

    const tileBitmap = await createImageBitmap(tileBlob);

    // A wplace tile is 1000x1000: a bigger one was already enlarged and drawn on by another overlay script
    if (this.#isTileFromAnotherOverlay(tileBitmap)) {
      tileBitmap.close();
      return tileBlob;
    }

    // The tile is read at 1x: the correct pixel calculation only needs one value per pixel (4 MB instead of 36 MB)
    const tileReadCanvas = new OffscreenCanvas(this.tileSize, this.tileSize);
    const tileReadContext = tileReadCanvas.getContext('2d', { willReadFrequently: true });
    tileReadContext.drawImage(tileBitmap, 0, 0, this.tileSize, this.tileSize);
    const tileBeforeTemplates32 = new Uint32Array(tileReadContext.getImageData(0, 0, this.tileSize, this.tileSize).data.buffer);

    const canvas = new OffscreenCanvas(drawSize, drawSize);
    const context = canvas.getContext('2d');

    context.imageSmoothingEnabled = false; // Nearest neighbor

    // Tells the canvas to ignore anything outside of this area
    context.beginPath();
    context.rect(0, 0, drawSize, drawSize);
    context.clip();

    context.clearRect(0, 0, drawSize, drawSize); // Draws transparent background
    context.drawImage(tileBitmap, 0, 0, drawSize, drawSize); // Draw tile to canvas
    tileBitmap.close();

    const pixelsToFill = []; // Centers (3x coords) of the pixels still to fill on this tile, for all templates (first few only)
    let pixelsToFillCount = 0; // How many pixels are still to fill on this tile, for all templates
    // The code demands that a highlight pattern always exists.
    // Therefore, to disable highlighting, the highlight pattern is `[[2, 0, 0]]`.
    // `[[2, 0, 0]]` is special, and will skip the highlighting code altogether.
    // As a side-effect, the template will always display while enabled.
    // You can't disable all sub-pixels in order to hide the template.

    // Contains the first index of the highlight pattern.
    const highlightPatternIndexZero = highlightPattern?.[0];
    // This is so we can later determine if the pattern is the preset "None"

    // Should highlighting be disabled?
    const highlightDisabled = (
      (highlightPattern?.length == 1)
      && (highlightPatternIndexZero?.[0] == 2)
      && (highlightPatternIndexZero?.[1] == 0)
      && (highlightPatternIndexZero?.[2] == 0)
    )
    
    // For each template in this tile, draw them.
    for (const template of templatesToDraw) {
      console.debug(`%c${this.name}%c: Template to draw on tile "%c${tileCoords}%c": `, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, template);

      const templateHasErased = !!template.instance.pixelCount?.colors?.get(-1); // Does this template have Erased (#deface) pixels?

      // Obtains the template (for only this tile) as a Uint32Array
      let templateBeforeFilter32 = template.chunked32.slice();
      // Remove the `.slice()` and colors, once disabled, can never be re-enabled

      const coordXtoDrawAt = Number(template.pixelCoords[0]) * this.drawMult;
      const coordYtoDrawAt = Number(template.pixelCoords[1]) * this.drawMult;

      // Condition for fastest template render (template is never modified)
      // Draws the template to the tile if there are no colors to filter, and there are no Erased pixels
      if ((this.shouldFilterColor.size == 0) && !templateHasErased && highlightDisabled) {
        // Since we are not manipulating the stored template in ANY way, we draw the image directly
        context.drawImage(template.bitmap, coordXtoDrawAt, coordYtoDrawAt);
        // Don't return early, because we still gotta calculate correct pixels 'n stuff
      }

      // If we failed to get the template for this tile, we use a shoddy, buggy, failsafe
      if (!templateBeforeFilter32) {
        const templateBeforeFilter = context.getImageData(coordXtoDrawAt, coordYtoDrawAt, template.bitmap.width, template.bitmap.height);
        templateBeforeFilter32 = new Uint32Array(templateBeforeFilter.data.buffer);
      }

      // Take the pre-filter template ImageData + the pre-filter tile ImageData, and use that to calculate the correct pixels
      const timer = performance.now();
      const {
        correctPixels: pixelsCorrect,
        filteredTemplate: templateAfterFilter,
        pixelsToFill: templatePixelsToFill,
        pixelsToFillCount: templatePixelsToFillCount
      } = this.#calculateCorrectPixelsOnTile_And_FilterTile({
        tile: tileBeforeTemplates32,
        template: templateBeforeFilter32,
        templateInfo: [coordXtoDrawAt, coordYtoDrawAt, template.bitmap.width, template.bitmap.height],
        highlightPattern: highlightPattern,
        highlightDisabled: highlightDisabled
      });
      pixelsToFillCount += templatePixelsToFillCount;
      if (pixelsToFill.length <= this.ringThreshold) {pixelsToFill.push(...templatePixelsToFill);}
      correctForCache.push([template.instance, pixelsCorrect]);

      let pixelsCorrectTotal = 0;
      const transparentColorID = 0;

      // For each color with correct pixels placed for this template...
      for (const [color, total] of pixelsCorrect) {

        if (color == transparentColorID) {continue;} // Skip Transparent color

        pixelsCorrectTotal += total; // Add the current total for this color to the summed total of all correct
      }

      // Condition for slowest template render (template must be modified)
      // If there are colors to filter, then we draw the filtered template on the canvas
      // Or, if there are Erased (#deface) pixels, then we draw the modified template on the canvas
      // Or, if the user has enabled highlighting, then we draw the modified template on the canvas
      if ((this.shouldFilterColor.size != 0) || templateHasErased || !highlightDisabled) {
        console.debug(`%c${this.name}%c: Colors to filter: `, consoleCSS.BLUE, consoleCSS.RESET, this.shouldFilterColor);
        //context.putImageData(new ImageData(new Uint8ClampedArray(templateAfterFilter.buffer), template.bitmap.width, template.bitmap.height), coordXtoDrawAt, coordYtoDrawAt);
        context.drawImage(await createImageBitmap(new ImageData(new Uint8ClampedArray(templateAfterFilter.buffer), template.bitmap.width, template.bitmap.height)), coordXtoDrawAt, coordYtoDrawAt);
      }

      console.debug(`%c${this.name}%c: Finished calculating %ccorrect pixels & filtering colors%c for the tile "%c${tileCoords}%c" in %c${(performance.now() - timer).toFixed(3) / 1000}%c seconds!\nThere are %c${pixelsCorrectTotal}%c correct pixels.`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA,consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

      // If "correct" does not exist as a key of the object "pixelCount", we create it
      if (typeof template.instance.pixelCount['correct'] == 'undefined') {
        template.instance.pixelCount['correct'] = {};
      }

      // Adds the correct pixel Map to the template instance
      template.instance.pixelCount['correct'][tileCoords] = pixelsCorrect;
    }

    // Target rings: when only a few pixels are left on this tile, circle them so they can be found while zoomed out
    const ringsEnabled = !this.settingsManager?.userSettings?.flags?.includes('rg-off');
    if (ringsEnabled && (pixelsToFillCount > 0) && (pixelsToFillCount <= this.ringThreshold)) {
      this.#drawTargetRings(context, pixelsToFill);
    }

    const renderedBlob = await canvas.convertToBlob({ type: 'image/png' });
    this.#writeTileCache(cacheKey, { blob: renderedBlob, correct: correctForCache });
    this.windowMain?.updateProgress?.();
    return renderedBlob;
  }

  /** Tells whether a tile was already enlarged by another overlay script (Blue Marble, another Calquyt...).
   * Its pixels then include that script's template, so every count would be wrong: Calquyt leaves it alone and says why.
   * @param {ImageBitmap} tileBitmap - The tile received
   * @returns {boolean} True if the tile is not a plain wplace tile
   * @since 0.97.5
   */
  #isTileFromAnotherOverlay(tileBitmap) {
    if ((tileBitmap.width <= this.tileSize) && (tileBitmap.height <= this.tileSize)) {return false;} // Plain tile (or a tiny placeholder for an empty area)
    if (!this.anotherOverlayReported) {
      this.anotherOverlayReported = true;
      this.windowMain?.handleDisplayError?.('Un autre script de calque (Blue Marble ?) modifie déjà les tuiles, les compteurs seraient faux. Désactive-le dans Tampermonkey, puis recharge wplace.');
    }
    return true;
  }

  /** Draws a target ring around each pixel to fill.
   * @param {OffscreenCanvasRenderingContext2D} context - The 3x tile context
   * @param {Array<[number, number]>} pixelsToFill - Pixel centers, in 3x tile coordinates
   * @since 0.97.1
   */
  #drawTargetRings(context, pixelsToFill) {

    const radius = this.drawMult * 8; // 8 pixels around the target pixel

    context.save();
    context.beginPath();
    for (const [centerX, centerY] of pixelsToFill) {
      context.moveTo(centerX + 0.5 + radius, centerY + 0.5);
      context.arc(centerX + 0.5, centerY + 0.5, radius, 0, Math.PI * 2);
    }

    // Dark outline then bright core: readable on any background
    context.lineWidth = 6;
    context.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    context.stroke();
    context.lineWidth = 3;
    context.strokeStyle = '#ff2bd6';
    context.stroke();
    context.restore();
  }

  /** Builds the cache key of a rendered tile.
   * Any change to the tile pixels, the templates on it, the hidden colors or the highlight settings gives another key.
   * @param {Blob} tileBlob - The original tile
   * @param {string} tileCoords - The padded tile coordinates
   * @param {Array<Object>} templatesToDraw - The templates drawn on this tile
   * @param {Array<number[]>} highlightPattern - The highlight pattern in use
   * @returns {Promise<string>} The cache key
   * @since 0.97.1
   */
  async #buildTileCacheKey(tileBlob, tileCoords, templatesToDraw, highlightPattern) {

    const digest = await crypto.subtle.digest('SHA-1', await tileBlob.arrayBuffer());
    const tileHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');

    const objectID = (object) => {
      if (!object) {return 0;}
      if (!this.objectIDs.has(object)) {this.objectIDs.set(object, this.nextObjectID++);}
      return this.objectIDs.get(object);
    };

    // Instance + chunk identity + position: a moved or re-imported template never hits an old render
    const templateIDs = templatesToDraw.map(template =>
      `${objectID(template.instance)}:${objectID(template.chunked32)}:${template.instance.sortID}:${template.pixelCoords.join(',')}`
    );

    const hiddenColors = [...this.shouldFilterColor].filter(([, hidden]) => hidden).map(([colorID]) => colorID).sort((a, b) => a - b);

    return JSON.stringify([tileCoords, tileHash, templateIDs, hiddenColors, highlightPattern, this.settingsManager?.userSettings?.flags ?? []]);
  }

  /** Reads a rendered tile from the cache, and marks it as recently used.
   * @param {string} key - The cache key
   * @returns {{blob: Blob, correct: Array} | undefined} The cached render
   * @since 0.97.1
   */
  #readTileCache(key) {
    const entry = this.tileCache.get(key);
    if (!entry) {return undefined;}
    this.tileCache.delete(key);
    this.tileCache.set(key, entry); // Moves it to the most recent end
    return entry;
  }

  /** Stores a rendered tile in the cache, dropping the least recently used ones.
   * @param {string} key - The cache key
   * @param {{blob: Blob, correct: Array}} entry - The render to keep
   * @since 0.97.1
   */
  #writeTileCache(key, entry) {
    this.tileCache.set(key, entry);
    while (this.tileCache.size > this.tileCacheMaxSize) {
      this.tileCache.delete(this.tileCache.keys().next().value);
    }
  }

  /** Draws the template colors on the specified tile, at 1x scale.
   * Used to answer wplace's color picker: the picker reads the tile at its native size,
   * so every template pixel replaces the canvas pixel below it.
   * Erased (#deface) template pixels become transparent. Hidden colors are ignored.
   * @param {Blob} tileBlob - The pixels that are placed on a tile
   * @param {Array<number>} tileCoords - The tile coordinates [x, y]
   * @returns {Promise<Blob>} The 1x tile with template colors on top
   * @since 0.96.1
   */
  async drawTemplateColorsOnTile(tileBlob, tileCoords) {

    if (!this.templatesShouldBeDrawn) {return tileBlob;}

    const tileKey = tileCoords[0].toString().padStart(4, '0') + ',' + tileCoords[1].toString().padStart(4, '0');

    // Template tiles for this tile, lowest draw priority first
    const templateTiles = [...this.templatesArray]
      .sort((a, b) => a.sortID - b.sortID)
      .flatMap(template => Object.keys(template.chunked)
        .filter(tile => tile.startsWith(tileKey))
        .map(tile => ({
          bitmap: template.chunked[tile],
          template32: template.chunked32?.[tile],
          pixelCoords: tile.split(',').slice(2).map(Number)
        }))
      )
      .filter(templateTile => !!templateTile.template32);

    if (templateTiles.length == 0) {return tileBlob;}

    const tileBitmap = await createImageBitmap(tileBlob);
    if (this.#isTileFromAnotherOverlay(tileBitmap)) {
      tileBitmap.close();
      return tileBlob;
    }
    const size = tileBitmap.width; // Native tile size, as the caller expects it
    const canvas = new OffscreenCanvas(size, size);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingEnabled = false;
    context.drawImage(tileBitmap, 0, 0, size, size);

    const tileData = context.getImageData(0, 0, size, size);
    const tile32 = new Uint32Array(tileData.data.buffer);
    const mult = this.drawMult;
    const center = Math.floor(mult / 2);
    const erasedRGB = 0xCEFADE; // #deface, as stored in a little-endian Uint32 (ABGR)

    for (const { bitmap, template32, pixelCoords } of templateTiles) {

      const templateWidth = bitmap.width; // Width of the 3x template tile
      const pixelsWide = Math.floor(templateWidth / mult);
      const pixelsHigh = Math.floor(bitmap.height / mult);
      const [originX, originY] = pixelCoords;

      for (let y = 0; y < pixelsHigh; y++) {

        const tileY = originY + y;
        if (tileY >= size) {break;}

        for (let x = 0; x < pixelsWide; x++) {

          const tileX = originX + x;
          if (tileX >= size) {break;}

          // The template color sits in the center sub-pixel of each 3x3 block
          const templatePixel = template32[((y * mult) + center) * templateWidth + (x * mult) + center];
          if ((templatePixel >>> 24) == 0) {continue;} // Transparent template pixel: keep the canvas

          tile32[tileY * size + tileX] = ((templatePixel & 0xFFFFFF) == erasedRGB) ? 0 : templatePixel;
        }
      }
    }

    context.putImageData(tileData, 0, 0);
    return await canvas.convertToBlob({ type: 'image/png' });
  }

  /** Imports the JSON object, and appends it to any JSON object already loaded
   * @param {string} json - The JSON string to parse
   */
  async importJSON(json) {

    consoleDebug(`%c${this.name}%c: Importing %cJSON%c for templates...\nJSON:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, json);

    // If the passed in JSON is a Calquyt template object...
    // 'Calquyt' was written by versions 0.97.x to 1.0.1 (the script name leaked into the format name): still readable
    if ((json?.whoami == 'BlueMarble') || (json?.whoami == 'Calquyt')) {
      await this.#parseBlueMarble(json); // ...parse the template object as Calquyt
    }
  }

  /** Parses the Calquyt JSON object
   * @param {string} json - The JSON string to parse
   * @since 0.72.13
   */
  async #parseBlueMarble(json) {

    consoleDebug(`%c${this.name}%c: Parsing %cBlueMarble%c template JSON...\nJSON:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, json);

    const templates = json.templates;

    console.debug(`%c${this.name}%c: Number of templates: %c${Object.keys(templates).length}%c`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

    const schemaVersion = json?.schemaVersion;
    const schemaVersionArray = schemaVersion.split(/[-\.\+]/); // SemVer -> string[]
    const schemaVersionBleedingEdge = this.schemaVersion.split(/[-\.\+]/); // SemVer -> string[]
    const scriptVersion = json?.scriptVersion;

    console.debug(`%c${this.name}%c: BlueMarble %cTemplate Schema%c: ${schemaVersion}; %cScript Version%c: ${scriptVersion}`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);

    // If MAJOR version is up-to-date...
    if (schemaVersionArray[0] == schemaVersionBleedingEdge[0]) {

      // If MINOR version is NOT up-to-date...
      if (schemaVersionArray[1] != schemaVersionBleedingEdge[1]) {

        // Spawns a new Template Wizard
        const windowWizard = new WindowWizard(this.name, this.version, this.schemaVersion, this);
        await windowWizard.buildWindow();
      }

      // Keeps the stored library: new templates are added to it instead of replacing it
      this.templatesJSON = json;
      this.templatesJSON.whoami = 'BlueMarble'; // Normalizes the 0.97.x - 1.0.1 'Calquyt' format name on the next save
      this.templatesJSON.templates ??= {};

      // One calque at a time: the first enabled template of the library
      const activeKey = Object.keys(this.templatesJSON.templates).find(key => this.templatesJSON.templates[key].enabled !== false) ?? null;
      for (const [key, entry] of Object.entries(this.templatesJSON.templates)) {entry.enabled = (key == activeKey);}

      this.templatesArray = activeKey ? [await this.#instantiateTemplate(activeKey, this.templatesJSON.templates[activeKey])] : [];
      this.activeTemplateKey = activeKey;
      this.windowMain?.onCalqueChanged?.();

    } else if (schemaVersionArray[0] < schemaVersionBleedingEdge[0]) {
      // Else if the MAJOR version is out-of-date

      // Spawns a new Template Wizard
      const windowWizard = new WindowWizard(this.name, this.version, this.schemaVersion, this);
      await windowWizard.buildWindow();
    
    } else {
      // We don't know what the schema is. Unsupported?

      this.windowMain.handleDisplayError(`Format de template ${schemaVersion} non pris en charge par Calquyt ${scriptVersion} : recrée le template depuis son image.`);
    }
  }

  /** Parses the OSU! Place JSON object
   */
  #parseOSU() {

  }

  /** Sets the `templatesShouldBeDrawn` boolean to a value.
   * @param {boolean} value - The value to set the boolean to
   * @since 0.73.7
   */
  setTemplatesShouldBeDrawn(value) {
    this.templatesShouldBeDrawn = value;
  }

  /** Calculates the correct pixels on this tile.
   * In addition, this function filters colors based on user input.
   * In addition, this function modifies colors to properly display (#deface).
   * In addition, this function modifies incorrect pixels to display highlighting.
   * This function has multiple purposes only to reduce iterations of scans over every pixel on the template.
   * @param {Object} params - Object containing all parameters
   * @param {Uint32Array} params.tile - The tile without templates as a Uint32Array
   * @param {Uint32Array} params.template - The template without filtering as a Uint32Array
   * @param {Array<Number, Number, Number, Number>} params.templateInfo - Information about template location and size
   * @param {Array<number[]>} params.highlightPattern - The highlight pattern selected by the user
   * @param {boolean} params.highlightDisabled - Should highlighting be disabled?
   * @returns {{correctPixels: Map<number, number>, filteredTemplate: Uint32Array, pixelsToFill: Array<[number, number]>, pixelsToFillCount: number}} A Map containing the color IDs (keys) and how many correct pixels there are for that color (values)
   */
  #calculateCorrectPixelsOnTile_And_FilterTile({
    tile: tile32, 
    template: template32, 
    templateInfo: templateInformation,
    highlightPattern: highlightPattern,
    highlightDisabled: highlightDisabled
  }) {

    // Size of a pixel in actuality
    const pixelSize = this.drawMult;

    // Tile information
    const tilePixelOffsetY = -1; // Shift off of target template pixel to target on tile. E.g. "-1" would be the pixel above the template pixel on the tile
    const tilePixelOffsetX = 0; // Shift off of target template pixel to target on tile. E.g. "-1" would be the pixel to the left of the template pixel on the tile

    // Template information
    const templateCoordX = templateInformation[0];
    const templateCoordY = templateInformation[1];
    const templateWidth = templateInformation[2];
    const templateHeight = templateInformation[3];
    const tolerance = this.paletteTolerance;

    //console.log(`TemplateX: ${templateCoordX}\nTemplateY: ${templateCoordY}\nStarting Row:${templateCoordY+tilePixelOffsetY}\nStarting Column:${templateCoordX+tilePixelOffsetX}`);

    // Obtains if the user wants to highlight tile pixels that are transparent, but the template pixel is not
    const shouldTransparentTilePixelsBeHighlighted = !this.settingsManager?.userSettings?.flags?.includes('hl-noTrans');
    // The actual logic of this boolean is "should all pixels be highlighted"

    const { palette: _, LUT: lookupTable } = this.paletteBM; // Obtains the palette and LUT

    // Makes a copy of the color palette Calquyt uses, turns it into a Map, and adds data to count the amount of each color
    const _colorpalette = new Map(); // Temp color palette

    const pixelsToFill = []; // Centers (3x tile coords) of template pixels that are not placed correctly yet (first few only)
    let pixelsToFillCount = 0; // How many template pixels are not placed correctly yet

    // For each center pixel...
    for (let templateRow = 1; templateRow < templateHeight; templateRow += pixelSize) {
      for (let templateColumn = 1; templateColumn < templateWidth; templateColumn += pixelSize) {
        // ROWS ARE VERTICAL. "ROWS" AS IN, LIKE ON A SPREADSHEET
        // COLUMNS ARE HORIZONTAL. "COLUMNS" AS IN, LIKE ON A SPREADSHEET
        // THE FIFTH ROW IS FIVE DOWN FROM THE ZEROTH ROW
        // THE THIRD COLUMN IS TO THE RIGHT OF THE FIRST COLUMN

        // The pixel on the tile to target (1 pixel above the template)
        const tileRow = (templateCoordY + templateRow) + tilePixelOffsetY; // (Template offset + current row) - 1
        const tileColumn = (templateCoordX + templateColumn) + tilePixelOffsetX; // Template offset + current column
        
        // Retrieves the targeted pixels
        // The tile is read at 1x: the 3x sub-pixel maps back to its source pixel
        const tilePixelAbove = tile32[(Math.floor(tileRow / pixelSize) * this.tileSize) + Math.floor(tileColumn / pixelSize)];
        const templatePixel = template32[(templateRow * templateWidth) + templateColumn];

        // Obtains the alpha channel of the targeted pixels
        const templatePixelAlpha = (templatePixel >>> 24) & 0xFF;
        const tilePixelAlpha = (tilePixelAbove >>> 24) & 0xFF;

        // Finds the best matching color ID for the template pixel. If none is found, default to "-2"
        const bestTemplateColorID = lookupTable.get(templatePixel) ?? -2;

        // Finds the best matching color ID for the tile pixel. If none is found, default to "-2"
        const bestTileColorID = lookupTable.get(tilePixelAbove) ?? -2;

        // -----     COLOR FILTER      -----
        // If this pixel on the template is a color the user wants to hide on the canvas...
        if (this.shouldFilterColor.get(bestTemplateColorID)) {

          // Sets template pixel to match tile background (which removes the template pixel from the user's view)
          template32[(templateRow * templateWidth) + templateColumn] = tilePixelAbove;
        }
        // -----  END OF COLOR FILTER  -----

        // -----        ERASED         -----
        // If this pixel on the template is the Erased (#deface) color...
        if (bestTemplateColorID == -1) {

          const blackTrans = 0x20000000; // Black translucent color for Erased pixels

          // If Erased color should be filtered
          if (this.shouldFilterColor.get(bestTemplateColorID)) {
            template32[(templateRow * templateWidth) + templateColumn] = 0x00000000; // Center (black, 0% opacity)
          } else {
            // Don't filter Erased color

            // If the tile row and tile column are even,
            // Or the tile row and tile column are odd...
            if (((tileRow / pixelSize) & 1) == ((tileColumn / pixelSize) & 1)) {

              // Sets the template pixels to be a semi-transparent, black grid
              template32[(templateRow * templateWidth) + templateColumn] = blackTrans; // Center
              template32[((templateRow - 1) * templateWidth) + (templateColumn - 1)] = blackTrans; // Top Left
              template32[((templateRow - 1) * templateWidth) + (templateColumn + 1)] = blackTrans; // Top Right
              template32[((templateRow + 1) * templateWidth) + (templateColumn - 1)] = blackTrans; // Bottom Left
              template32[((templateRow + 1) * templateWidth) + (templateColumn + 1)] = blackTrans; // Bottom Right
            } else {
              // Else, either the row or column is odd, and the other is even.

              // Sets the template pixels to the the inverse of a semi-transparent, black grid
              template32[(templateRow * templateWidth) + templateColumn] = 0x00000000; // Center (black, 0% opacity)
              template32[((templateRow - 1) * templateWidth) + (templateColumn)] = blackTrans; // Top Center
              template32[((templateRow + 1) * templateWidth) + (templateColumn)] = blackTrans; // Bottom Center
              template32[((templateRow) * templateWidth) + (templateColumn - 1)] = blackTrans; // Middle Left
              template32[((templateRow) * templateWidth) + (templateColumn + 1)] = blackTrans; // Middle Right
            }
          }
        }
        // -----     END OF ERASED     -----

        // -----    PIXELS TO FILL     -----
        // Template pixel shown to the user, and not placed correctly yet (an Erased pixel is done once the tile is transparent)
        if ((templatePixelAlpha > tolerance) && !this.shouldFilterColor.get(bestTemplateColorID)) {
          const isPixelDone = (bestTemplateColorID == -1) ? (tilePixelAlpha <= tolerance) : (bestTileColorID == bestTemplateColorID);
          if (!isPixelDone) {
            pixelsToFillCount++;
            // Only the first few are kept: rings are drawn when few pixels are left
            if (pixelsToFill.length <= this.ringThreshold) {pixelsToFill.push([templateCoordX + templateColumn, templateCoordY + templateRow]);}
          }
        }
        // ----- END OF PIXELS TO FILL  -----

        // -----     HIGHLIGHTING      -----

        // If highlighting is enabled...
        // ...AND the template pixel is NOT transparent...
        // ...AND the template pixel does NOT match the tile pixel...
        // ...AND the template pixel is NOT filtered
        if (!highlightDisabled && (templatePixelAlpha > tolerance) && (bestTileColorID != bestTemplateColorID) && !this.shouldFilterColor.get(bestTemplateColorID)) {

          // If the tile pixel is NOT transparent, OR the user wants to highlight transparent pixels
          if (shouldTransparentTilePixelsBeHighlighted || (tilePixelAlpha > tolerance)) {

            // Obtains the template color of this pixel
            const templatePixelColor = template32[(templateRow * templateWidth) + templateColumn];
            // This will retrieve the tile background instead if the color is filtered!

            // For each of the 9 subpixels inside the pixel...
            for (const subpixelPattern of highlightPattern) {

              // Deconstructs the sub pixel
              const [subpixelState, subpixelColumnDelta, subpixelRowDelta] = subpixelPattern;
              // "Delta" because the coordinate of the sub-pixel is relative to the center of the pixel

              // Obtains the subpixel color to use
              const subpixelColor = (subpixelState != 0) ? ((subpixelState != 1) ? templatePixelColor : 0xFF0000FF) : 0x00000000;
              // 0 = Transparent (black)
              // 1 = Red (#FF0000)
              // 2 = Template (matches template or hides if filtered)

              // Sets the subpixel to match the color on the highlight pattern
              template32[((templateRow + subpixelRowDelta) * templateWidth) + (templateColumn + subpixelColumnDelta)] = subpixelColor;
            }
          }
        }
        // -----  END OF HIGHLIGHTING  -----

        // If the template pixel is Erased, and the tile pixel is transparent...
        if ((bestTemplateColorID == -1) && (tilePixelAbove <= tolerance)) {

          // Increments the count by 1 for the Erased (#deface) color.
          // If the color ID has not been counted yet, default to 1
          const colorIDcount = _colorpalette.get(bestTemplateColorID);
          _colorpalette.set(bestTemplateColorID, colorIDcount ? colorIDcount + 1 : 1);
          continue;
        }
        // If the code passes this point, the pixel is not a correct Erased color.

        // If either pixel is transparent...
        if ((templatePixelAlpha <= tolerance) || (tilePixelAlpha <= tolerance)) {
          continue; // ...we skip it. We can't match the RGB color of transparent pixels.
        }
        // If the code passes this point, both pixels are opaque & not Erased.

        // If the template pixel does not match the tile pixel, then the pixel is skipped after highlighting.
        if (bestTileColorID != bestTemplateColorID) {
          continue;
        }
        // If the code passes this point, the template pixel matches the tile pixel.

        // Increments the count by 1 for the best matching color ID (which can be negative).
        // If the color ID has not been counted yet, default to 1
        const colorIDcount = _colorpalette.get(bestTemplateColorID);
        _colorpalette.set(bestTemplateColorID, colorIDcount ? colorIDcount + 1 : 1);
      }
    }

    console.debug(`%c${this.name}%c: List of template pixels that match the tile: `, consoleCSS.BLUE, consoleCSS.RESET, _colorpalette);
    return { correctPixels: _colorpalette, filteredTemplate: template32, pixelsToFill: pixelsToFill, pixelsToFillCount: pixelsToFillCount };
  }
}
