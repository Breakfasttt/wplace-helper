/** ApiManager class for handling API requests, responses, and interactions.
 * Note: Fetch spying is done in main.js, not here.
 * @class ApiManager
 * @since 0.11.1
 */

import TemplateManager from "./templateManager.js";
import { consoleCSS, consoleError, consoleWarn, escapeHTML, localizeNumber, numberToEncoded, serverTPtoDisplayTP } from "./utils.js";

export default class ApiManager {

  /** Constructor for ApiManager class
   * @param {string} name - The name of the userscript
   * @param {string} version - The version of the userscript
   * @param {TemplateManager} templateManager 
   * @since 0.11.34
   */
  constructor(name, version, templateManager) {

    this.name = name; // Name of userscript
    this.version = version; // Verison of userscript

    this.templateManager = templateManager;
    this.chargeRefillTimerID = ''; // Contains the Charge refill timer element ID attribute so we can update the timer.
    this.coordsTilePixel = []; // Contains the last detected tile/pixel coordinate pair requested
    this.templateCoordsTilePixel = []; // Contains the last "enabled" template coords
  }

  /** Determines if the spontaneously received response is something we want.
   * Otherwise, we can ignore it.
   * Note: Due to aggressive compression, make your calls like `data['jsonData']['name']` instead of `data.jsonData.name`
   * 
   * @param {Overlay} overlay - The Overlay class instance
   * @since 0.11.1
  */
  spontaneousResponseListener(overlay) {
    
    // Triggers whenever new information about Wplace is received.
    // These events do not need responses.
    document.addEventListener('BM_NEWS_STREAM', async (event) => {

      const data = event.detail; // The message body
      const dataJSON = data['jsonData']; // The JSON response, if any

      // If the message body does not exist, return early
      // If the message was NOT intended for Calquyt, or everyone, then return early
      if (!data || !(data['source']?.includes('blue-marble') || data['source']?.includes('*'))) {return;}

      // Return early if the message was not meant for this event listener
      if (!data['endpoint'] || !data['jsonData']) {return;}

      // Trims endpoint to the second to last non-number, non-null directory.
      // E.g. "wplace.live/api/pixel/0/0?payload" -> "pixel"
      // E.g. "wplace.live/api/files/s0/tiles/0/0/0.png" -> "tiles"
      const endpointText = data['endpoint']?.split('?')[0].split('/').filter(s => s && isNaN(Number(s))).filter(s => s && !s.includes('.')).pop();

      console.debug(`%c${this.name}%c: Received NEWS message about "%c${endpointText}%c"`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);

      // Each case contains information Calquyt can use, but does not require a event/message response
      switch (endpointText) {

        case 'me': // Request to retrieve user data

          // If the game can not retrieve the userdata...
          if (dataJSON['status'] && dataJSON['status']?.toString()[0] != '2') {
            // The server is probably down (NOT a 2xx status)
            
            overlay.handleDisplayError(`Impossible de lire ton compte : tu n'es pas connecté, ou wplace est hors ligne.`);
            return; // Returns early to avoid displaying null userdata
          }

          // Calculates pixels to the next level
          const nextLevelPixels = Math.ceil(Math.pow(Math.floor(dataJSON['level']) * Math.pow(30, 0.65), (1/0.65)) - dataJSON['pixelsPainted']);

          console.debug(`%c${this.name}%c: User reportedly has the User ID #${dataJSON['id']}`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
          if (!!dataJSON['id'] || dataJSON['id'] === 0) {
            console.debug(`%c${this.name}%c: User ID when encoded: "%c${numberToEncoded(dataJSON['id'])}%c"`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
          }
          this.templateManager.userID = dataJSON['id'];

          // Obtains the refill timer for charges
          if (this.chargeRefillTimerID.length != 0) {
            const chargeRefillTimer = document.querySelector('#' + this.chargeRefillTimerID);
            
            // If the refill timer exists...
            if (chargeRefillTimer) {
              
              /** Obtains the information about the user's charges @type {{cooldownMs: number, count: number, max: number}} */
              const chargeData = dataJSON['charges'];
  
              // Date that the user's charges will be refilled
              chargeRefillTimer.dataset['endDate'] = Date.now() + ((chargeData['max'] - chargeData['count']) * chargeData['cooldownMs']);
            }
          }

          // Updates displayed droplet information
          overlay.updateInnerHTML('bm-user-droplets', `<b>${localizeNumber(dataJSON['droplets'])}</b> gouttes`); // Updates the text content of the droplets field
          overlay.updateInnerHTML('bm-user-nextlevel', `Niveau suivant dans <b>${localizeNumber(nextLevelPixels)}</b> pixel${nextLevelPixels == 1 ? '' : 's'}`); // Updates the text content of the next level field
          break;

        case 'pixel': // Request to retrieve pixel data
          const coordsTile = data['endpoint'].split('?')[0].split('/').filter(s => s && !isNaN(Number(s))); // Retrieves the tile coords as [x, y]
          const payloadExtractor = new URLSearchParams(data['endpoint'].split('?')[1]); // Declares a new payload deconstructor and passes in the fetch request payload
          const coordsPixel = [payloadExtractor.get('x'), payloadExtractor.get('y')]; // Retrieves the deconstructed pixel coords from the payload
          
          // Are there two coordinates of each type, and are they within range?
          const coordsTileIsValid = ((coordsTile.length === 2) && (coordsTile.every((coord) => (Number(coord) <= 2047) && (Number(coord) >= 0) && (coord !== null) && (coord !== ''))));
          const coordsPixelIsValid = ((coordsPixel.length === 2) && (coordsPixel.every((coord) => (Number(coord) <= 999) && (Number(coord) >= 0) && (coord !== null) && (coord !== ''))));

          // Don't save the coords if there are previous coords that could be used
          if (this.coordsTilePixel.length && (!coordsTileIsValid || !coordsPixelIsValid)) {
            overlay.handleDisplayError(`Coordonnées du pixel cliqué illisibles (${coordsTile?.[0]}, ${coordsTile?.[1]}, ${coordsPixel?.[0]}, ${coordsPixel?.[1]}) : clique un autre pixel.`);
            return; // Returns early
          }
          
          this.coordsTilePixel = [...coordsTile, ...coordsPixel]; // Combines the two arrays such that [x, y, x, y]

          // Measure tool on: the clicked pixel is a corner of the measure, the calque stays where it is
          if (overlay.isMeasuring?.()) {
            overlay.addMeasureCorner(this.coordsTilePixel.map(Number));
          } else if (!this.templateManager?.calqueLocked && this.templateManager?.getActiveTemplate?.()) {
            // Unlocked calque: the clicked pixel becomes its top left corner
            overlay.placeCalqueAt?.(this.coordsTilePixel.map(Number));
          }
          
          const displayTP = serverTPtoDisplayTP(coordsTile, coordsPixel); // Retrieves the coordinates that Wplace displays for this region

          const spanElements = document.querySelectorAll('span'); // Retrieves all span elements

          // For every span element, find the one we want (pixel numbers when canvas clicked)
          for (const element of spanElements) {
            // We use the pixel numbers to find this element because it is the only identifiable piece of information, assuming the website can load in non-Engligh languages.

            const elementTextTrimmed = element.textContent.trim(); // Stores the text of the span element, without leading or trailing spaces

            // If the text content of the element includes both coordinates seperatly (avoids failure when the comma seperator changes due to localization)
            if (elementTextTrimmed.includes(displayTP[0]) && elementTextTrimmed.includes(displayTP[1])) {

              let displayCoords = document.querySelector('#bm-display-coords'); // Find the additional pixel coords span
              const displayCoordsStyle = 'display: flex; flex-wrap: wrap; gap: 0 1ch; font-size: small;';

              // If we could not find the addition coord span, we make it
              if (!displayCoords) {
                displayCoords = document.createElement('span');
                displayCoords.id = 'bm-display-coords';
                displayCoords.style = displayCoordsStyle;

                const ourSibling = element.closest(
                  'div.flex[class^="mt-"]:has(div[class*="md"][class*="hidden"]), div.flex[class*=" mt-"]:has(div[class*="md"][class*="hidden"])'
                )

                // Adds the display coordinate flexbox container to the pixel info menu.
                // wplace changes its markup: without the expected container, fall back to the coordinates' own parent
                const anchor = ourSibling ?? element.parentElement;
                if (!anchor) {break;}
                anchor.insertAdjacentElement('afterend', displayCoords);
              } else {
                // Else, we delete the current contents of the display coords
                displayCoords.innerHTML = '';
              }

              // All 4 coordinate labels, IDs, and values
              const coordsLabel = ['Tl X:', 'Tl Y:', 'Px X:', 'Px Y:'];
              const coordsID = ['bm-tile-x', 'bm-tile-y', 'bm-pixel-x', 'bm-pixel-y'];
              const coordsCombined = [...coordsTile, ...coordsPixel];

              const coordsTileContainer = document.createElement('span');
              const coordsPixelContainer = document.createElement('span');
              coordsTileContainer.style = displayCoordsStyle;
              coordsPixelContainer.style = displayCoordsStyle;

              // For each of the 4 coordinates...
              for (const [coordIndex, coordValue] of coordsCombined.entries()) {

                const coordElement = document.createElement('span'); // Creates a `<span>` element

                coordElement.id = coordsID[coordIndex]; // Applys the ID to the coord element

                // Outputs something like "Tl X: 483"
                coordElement.textContent = `${coordsLabel[coordIndex] ?? '??:'} ${coordValue}`;
                // Or if the amount of labels is less than the provided values, it outputs something like "??: 483" instead of failing

                // Adds the children to their containers (or fallback)
                if (coordIndex <= 1) {
                  coordsTileContainer.appendChild(coordElement);
                } else if (coordIndex <= 3) {
                  coordsPixelContainer.appendChild(coordElement);
                } else {
                  displayCoords.appendChild(coordElement); // Adds the span coordinate as a child for the flexbox container
                }
              }

              // Adds the containers to the display coordinate span
              displayCoords.appendChild(coordsTileContainer);
              displayCoords.appendChild(coordsPixelContainer);
            }
          }
          break;
      }
    });

    // Triggers whenever something needs Calquyt to do something.
    // These events need responses.
    document.addEventListener('BM_REQUEST_STREAM', async (event) => {

      const data = event.detail; // The message body

      // If the message body does not exist, return early
      // If the message was NOT intended for Calquyt, or everyone, then return early
      if (!data || !(data['source']?.includes('blue-marble') || data['source']?.includes('*'))) {return;}

      // Return early if the message was not meant for this event listener
      if (!data['endpoint'] || !data['blobID'] || !data['blobData']) {return;}

      // Trims endpoint to the second to last non-number, non-null directory.
      // E.g. "wplace.live/api/pixel/0/0?payload" -> "pixel"
      // E.g. "wplace.live/api/files/s0/tiles/0/0/0.png" -> "tiles"
      const endpointText = data['endpoint']?.split('?')[0].split('/').filter(s => s && isNaN(Number(s))).filter(s => s && !s.includes('.')).pop();

      console.debug(`%c${this.name}%c: Received REQUEST message about "%c${endpointText}%c"`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);

      // Each case is something that Calquyt can use from the fetch.
      // For instance, if the fetch was for "me", we can update the overlay stats
      switch (endpointText) {
        
        case 'tile':
        case 'tiles':

          // Retrieves the coordinates from the API endpoint name, and the URL payload
          let tileCoordsTile = data['endpoint'].split('/');
          tileCoordsTile = [parseInt(tileCoordsTile[tileCoordsTile.length - 2]), parseInt(tileCoordsTile[tileCoordsTile.length - 1].replace('.png', ''))];
          
          const blobUUID = data['blobID']; // Retrieves the UUID of the blob for this specific network request
          const blobData = data['blobData']; // Retrieves the blob of the tile
          const eventResponseUUID = data['eventNameUUID']; // Retrieves the name/UUID of the event we need to post a message as, for our response
          
          const timer = Date.now();

          // Attempts to draw templates on the tile, then return the modified tile image in a response
          try {

            // Draws the templates on the tile blob
            // The color picker reads tiles at 1x: it gets the template colors instead of the 3x overlay
            const templateBlob = (data['requestKind'] == 'picker')
              ? await this.templateManager.drawTemplateColorsOnTile(blobData, tileCoordsTile)
              : await this.templateManager.drawTemplateOnTile(blobData, tileCoordsTile);
            console.debug(`%c${this.name}%c: Finished drawing templates on tile blob (%c${blobUUID}%c) in %c${(Date.now() - timer) / 1000}%c seconds!`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

            // Sends a message on the window, which contains the processed tile blob.
            // This is more of a "yeet" since there is no established connection with...
            // ...the intended receiver, nor do we know if anyone will see it at all.
            document.dispatchEvent(new CustomEvent(eventResponseUUID, {
              detail: {
                source: 'blue-marble',
                blobID: blobUUID,
                blobData: templateBlob,
                blink: data['blink']
              }
            }));
            return;
          } catch (exception) {
            console.warn(`%c${this.name}%c: An error occured while modifying tile blob (%c${blobUUID}%c)! Returning original blob. Error: `, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET, exception);
          }
          document.dispatchEvent(new CustomEvent(eventResponseUUID, {
            detail: {
              source: 'blue-marble',
              blobID: blobUUID,
              blobData: blobData,
              blink: data['blink']
            }
          }));
          break;
      }
    });
  }

}
