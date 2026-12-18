/** @file The main file. Everything in the userscript is executed from here.
 * @since 0.0.0
 */

import Observers from './observers.js';
import ApiManager from './apiManager.js';
import TemplateManager from './templateManager.js';
import { consoleLog, consoleWarn, consoleInfo, waitForDOMReady, consoleCSS } from './utils.js';
import WindowMain from './WindowMain.js';
import SettingsManager from './settingsManager.js';
import WindowCredits from './WindowCredits.js';
import WindowWizard from './WindowWizard.js';

const name = GM_info.script.name.toString(); // Name of userscript
const version = GM_info.script.version.toString(); // Version of userscript

console.debug(`%c${name}%c: Top of top-level execution.`, consoleCSS.BLUE, consoleCSS.RESET);

/** What code to execute instantly in the client (webpage) to spy on fetch calls.
 * This code will execute outside of TamperMonkey's sandbox.
 * @since 0.11.15
 */
const spyCodeInjection = () => {

  const script = document.currentScript; // Gets the current script HTML Script Element
  const name = script?.getAttribute('bm-name') || 'Calquyt'; // Gets the name value that was passed in. Defaults to "Calquyt" if nothing was found
  const consoleStyle = script?.getAttribute('bm-cStyle') || ''; // Gets the console style value that was passed in. Defaults to no styling if nothing was found
  const fetchedBlobQueue = new Map(); // Blobs being processed

  console.debug(`%c${name} Thread%c: (1/3) Starting spy code initialization...`, consoleStyle, '');

  // Spys on "spontaneous" fetch requests made by the client
  //const originalFetch = window.fetch; // Saves a copy of the original fetch

  console.debug(`%c${name} Thread%c: (2/3) Spy code finished retrieving window.fetch`, consoleStyle, '');

  /** Tells who requested a tile image, so that each caller gets a tile it can read.
   * - 'render': MapLibre's image queue, which always sets `accept: image/webp,*\/*`. Gets the 3x overlay.
   * - 'picker': wplace's color picker, which calls `fetch(url, {})`. Gets a 1x tile with template colors.
   * - null: any other tile reader (export, template analysis...). Gets the original tile.
   * @param {Array} args - The arguments given to `fetch`
   * @returns {'render' | 'picker' | null} The kind of request
   */
  function getTileRequestKind(args) {
    try {
      const [input, init] = args;
      const headers = new Headers((input instanceof Request) ? input.headers : undefined);
      new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
      if ((headers.get('accept') || '').includes('image/webp')) {return 'render';}

      const isEmptyInit = (args.length == 2) && (init?.constructor == Object) && (Object.keys(init).length == 0);
      if ((typeof input == 'string') && isEmptyInit) {return 'picker';}

      return null;
    } catch (exception) {
      return 'render'; // Unknown shape: keep the previous behaviour (process the tile)
    }
  }

  // Overrides the fetch function on the window
  /** Responses already handled by a Calquyt hook. When the hook is re-applied over another fetch hook, the
   * older Calquyt hook sits inside the new one: without this, every tile would be enlarged and drawn on twice,
   * and the outer pass would count the template it finds drawn on the tile as painted pixels.
   * @type {WeakSet<Object>}
   */
  const handledResponses = new WeakSet();

  function fetchHookFactory_Build(possiblyHookedFetch) {
    // This function assignment is specifically referred to as a "fetch hook"
    // It contains Calquyt's code to filter which network requests are sent to Calquyt.
    // It contains the code that *receives* pixel tiles.
    // It contains the code that sends the pixel tiles to Calquyt.
    // However, it does NOT contains the code that *resolves* the pixel tile network requests.
    // All other types of network requests are resolved here though.

    //const context = this || window; // Contains the context this code is running in, or if undefined, the window.
    // If we are the first/outside fetch hook, then the context is the window/document.
    // However, if we are the last/inside fetch hook (in a sequence of hooks)...
    // ...then the context will be whatever fetch hook this fetch hook is running in.
    // We can't use another fetch hook as our context, so we fallback to the window itself.
    // Ultimately, this code is executing inside the DOM, so `window` is the context regardless.

    const boundPossiblyHookedFetch = possiblyHookedFetch.bind(window);

    // Every response this hook returns is marked, so an outer Calquyt hook passes it through untouched
    return async function(...args) {
      const handled = await hookBody(...args);
      if (handled && (typeof handled == 'object')) {handledResponses.add(handled);}
      return handled;
    };

    async function hookBody(...args) {

      // Attempts to make a fetch request
      let response = undefined;
      try {
        response = await boundPossiblyHookedFetch(...args);
      } catch (exception) {
        // We are not running inside the sandbox, so we don't have access to `consoleError`
        console.error(`%c${name} Opener%c: Failed to make a fetch request! Error: `, consoleStyle, '', exception);
        throw exception; // There was no response, so we can't `return` anything expected.
        // The exception will spread up through all layers (the stack) of all fetch hooks, since a Promise is expected to be returned.
      }

      // Already handled by an inner Calquyt hook: pass it through
      if (response && handledResponses.has(response)) {return response;}

      const cloned = response.clone(); // Makes a copy of the response
      
      // Retrieves the endpoint name. Unknown endpoint = "ignore"
      const endpointName = ((args[0] instanceof Request) ? args[0]?.url : args[0]) || 'ignore';

      // Check Content-Type to only process JSON
      const contentType = cloned.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {

        // Since this code does not run in the userscript, we can't use consoleLog().
        console.debug(`%c${name} Opener%c: Sending %cJSON%c message about endpoint "${endpointName}"`, consoleStyle, '', 'color: magenta;', '');

        // Sends a message about the endpoint it spied on
        cloned.json()
          .then(jsonData => {
            document.dispatchEvent(new CustomEvent('BM_NEWS_STREAM', {
              detail: {
                source: 'blue-marble',
                endpoint: endpointName,
                jsonData: jsonData,
              }
            }));
          })
          .catch(err => {
            console.error(`%c${name} Opener%c: Failed to send %cJSON%c message about endpoint: "${endpointName}"! Error: `, consoleStyle, '', 'color: magenta;', '', err);
          });
      }
      if (contentType.includes('image/') && (!endpointName.includes('openfreemap') && !endpointName.includes('maps')) && getTileRequestKind(args)) {
        // Fetch custom for all images but opensourcemap.
        // Callers other than the map renderer read the tile at 1x: they must never get the 3x overlay
        // (see `getTileRequestKind`).
        const requestKind = getTileRequestKind(args);

        const blink = Date.now(); // Current time

        // Attempts to run the code to manipulate the blob/image, then return it
        try {

          const blob = await cloned.blob(); // The original blob
          const blobUUID = crypto.randomUUID(); // Generates a random UUID
          let watchdog = undefined; // Watchdog timer ID
          const timeoutMs = 15000; // Timeout in miliseconds

          // Name of the event to watch for a response on
          const responseNameUUID = `BM_SPY_RESPONSE_${blobUUID}`;

          const handleResponse = (event) => {
            commonResolutionCode(responseNameUUID, handleResponse); // Close down everything else, so we don't somehow execute the same request/response multiple times

            const { source, endpoint, blobID, blobData, blink } = event.detail; // Deconstructs the message information

            // Throw a warning if the message did not match the expected format. Then, wait for timeout or another message
            if ((source == 'blue-marble') && !!blobID && !!blobData && !endpoint) {

              // Since this code does not run in the userscript, we can't use consoleLog().
              const elapsed = Date.now() - blink; // Calculates the time it took to process the pixel tile image
              console.debug(`%c${name} Closer%c: %c${fetchedBlobQueue.size}%c Received %cIMAGE%c message about blob "%c${blobID}%c"`, consoleStyle, '', 'color: deepskyblue;', '', 'color: magenta;', '', 'color: deepskyblue;', '');
              console.debug(`%c${name} Closer%c: Blob (%c${blobID}%c) fetch took %c${String(Math.floor(elapsed/60000)).padStart(2,'0')}:${String(Math.floor(elapsed/1000) % 60).padStart(2,'0')}.${String(elapsed % 1000).padStart(3,'0')}%c MM:SS.mmm`, consoleStyle, '', 'color: deepskyblue;', '', 'color: deepskyblue;', '');
              console.debug(fetchedBlobQueue);

              // Attempts to return the processed blob
              try {

                // Creates a new response
                const responseProcessed = new Response(blobData, {
                  headers: cloned.headers,
                  status: cloned.status,
                  statusText: cloned.statusText
                });

                // Since we cloned the original response, the reported origin changed.
                // So, we change the origin back to what it originally was.
                try {
                  Object.defineProperties(responseProcessed, 'url', {
                    value: response.url,
                    writable: false,
                  });
                } catch (ignored) {}

                // Since this code does not run in the userscript, we can't use consoleLog().
                console.debug(`%c${name} Closer%c: %c${fetchedBlobQueue.size}%c The blob "%c${blobUUID}%c" has now been processed.`, consoleStyle, '', 'color: deepskyblue;', '', 'color: deepskyblue;', '');
                return responseProcessed; // Returns the processed blob
              } catch (exception) {

                console.warn(`%c${name} Closer%c: %c${fetchedBlobQueue.size}%c Failed to resolve image blob request related to endpoint "${endpointName}" (%c${blobUUID}%c)!\nThe original blob will be returned. Error: `, consoleStyle, '', 'color: deepskyblue;', '', 'color: magenta;', '', 'color: deepskyblue;', '', exception);
                return response; // Returns the original response (a Response, never a bare Blob)
              }
            } else {
              console.warn(`%c${name} Closer%c: %c${fetchedBlobQueue.size}%c The recieved message for the blob related to the endpoint "${endpointName}" (%c${blobUUID}%c) does not match the expected format! Waiting until a proper message is sent...`, consoleStyle, '', 'color: deepskyblue;', '', 'color: magenta;', '', 'color: deepskyblue;', '');
              return response; // The listener is already removed: answer with the original tile
            }
          };

          // Code to execute when the script resolves, regardless of how it resolves
          const commonResolutionCode = (responseNameUUID, handleResponse) => {
            // If there is a watchdog timer, clear the status, and delete the timer.
            if (watchdog) {
              clearTimeout(watchdog);
              watchdog = null;
            }
            document.removeEventListener(responseNameUUID, handleResponse); // Removes the event listener
            fetchedBlobQueue.delete(blobUUID); // Deletes the blob from the queue
          }

          // Since this code does not run in the userscript, we can't use consoleLog().
          console.debug(`%c${name} Opener%c: %c${fetchedBlobQueue.size}%c Sending %cIMAGE%c message about endpoint "${endpointName}" with blob UUID "%c${blobUUID}%c"`, consoleStyle, '', 'color: deepskyblue;', '', 'color: magenta;', '', 'color: deepskyblue;', '');

          // Returns the manipulated blob as a Promise
          // The Promise will wait X finite time to resolve, before returning the original response.
          // Otherwise, the spy code will wait for a message on the window that matches the UUID of the blob (main scenario).
          // It is expected that Calquyt is the sender of the message on the window, but it does not *have* to be Calquyt.
          // When the spy code receives the message, the Promise is fufilled (elsewhere in the code).
          return new Promise((resolve) => {

            // What to do (executes) if the Promise ages older than the timeout length
            watchdog = setTimeout(() => {
              // By this point, the queue will probably be full...
              // ...and the code will be failing & throwing errors elsewhere...
              // ...but this is just in case the other boilerplates fail...
              // ...we don't want the queue to infinitely bloat, after all, and...
              // ...I would rather instantly fail the "Two Generals' Problem"...
              // ...instead of having the script completely fail instead.

              commonResolutionCode(responseNameUUID, handleResponse);
              console.warn(`%c${name} Opener%c: %c${fetchedBlobQueue.size}%c Failed to return manipulated blob related to endpoint "${endpointName}" with blob ID "%c${blobUUID}%c"!\nThe blob took longer than ${timeoutMs} miliseconds to process! Returning original blob...`, consoleStyle, '', 'color: deepskyblue;', '', 'color: deepskyblue;', '');
              resolve(response); // Returns the original blob
            }, timeoutMs);

            // Store the blob in a queue while we wait for somebody else to process the blob.
            // The key is the UUID of the blob.
            // The value is a callback, which contains the code to generate the response.
            // When (elsewhere in the code) the spy code receives the processed blob...
            // ...it combines the UUID, and the processed blob, then uses **this callback** to create the response.
            fetchedBlobQueue.set(blobUUID, handleResponse);

            document.addEventListener(responseNameUUID, (event) => {
              resolve(handleResponse(event));
            });

            // Sends a message on the window.
            // This contains the original blob image to be processed, as well as the UUID for the blob.
            // This is more of a "yeet" since there is no established connection with...
            // ...the intended receiver, nor do we know if anyone will see it at all.
            document.dispatchEvent(new CustomEvent('BM_REQUEST_STREAM', {
              detail: {
                source: 'blue-marble',
                endpoint: endpointName,
                eventNameUUID: responseNameUUID,
                blobID: blobUUID,
                blobData: blob,
                blink: blink,
                requestKind: requestKind,
              }
            }))
            
          }).catch(exception => {
            commonResolutionCode(responseNameUUID, handleResponse); // Ensure we don't process this blob again
            console.warn(`%c${name} Opener%c: An error occured while resolving the Promise for blob "%c${blobUUID}%c"! The original blob will be returned. Error: `, consoleStyle, '', 'color: deepskyblue;', '', exception);
            return response; // Returns the original blob
          });

        } catch (exception) {
          const elapsed = Date.now() - blink;
          console.warn(`%c${name} Opener%c: An error occured before the blob could be queued! Returning original blob...\nDetails of failed blob Promise are below: `, consoleStyle, '');
          // Since we don't have a blob UUID to identify the blob with, report as much useful information as possible
          console.info(`%c${name} Opener%c: Endpoint: ${endpointName}\nThere are %c${fetchedBlobQueue.size}%c blobs processing.\nBlink: %c${new Date(blink).toLocaleString()}%c\nTime Since Blink: %c${String(Math.floor(elapsed/60000)).padStart(2,'0')}:${String(Math.floor(elapsed/1000) % 60).padStart(2,'0')}.${String(elapsed % 1000).padStart(3,'0')}%c (MM:SS.mmm)`, consoleStyle, '', 'color: deepskyblue;', '', 'color: deepskyblue;', '', 'color: deepskyblue;', '');
          console.warn(`%c${name} Opener%c: Error: `, consoleStyle, '', exception);
          return response; // Returns the original blob
        }
      }

      // If you are looking for the piece of code that uses the processed blob to resolve...
      // ...the network request, then look elsewhere in the Spy Code. It is not in the fetch hook.
      // However, the code to create the Response is in here.

      return response; // Returns the original response, because it did not match anything Calquyt uses
    }
  }

  // Wraps whatever window.fetch currently exists, with the spy code fetch hook
  let spyCodeFetch = fetchHookFactory_Build(window.fetch);
  window.fetch = spyCodeFetch;

  console.debug(`%c${name} Thread%c: (3/3) Spy code finished initializing!`, consoleStyle, '');

  const mercyPeriodMs = 5000; // How long after the page finishes loading, should we keep trying to override window.fetch

  const fetchHookID = setInterval(() => {
    const currentFetch = window.fetch;
    if (currentFetch === spyCodeFetch) {return;}

    if (typeof currentFetch !== 'function') {
      console.warn(`%c${name}%c: window.fetch was overwritten with a non-function (${typeof currentFetch})! Waiting for it to recover before re-applying the spy hook...`, consoleStyle, '');
      return;
    }
    
    console.warn(`%c${name} Opener%c: Another window.fetch hook has been created! Reapplying spy code fetch hook...`, consoleStyle, '');
    spyCodeFetch = fetchHookFactory_Build(window.fetch);
    window.fetch = spyCodeFetch;
  }, 100);

  const stopFetchHookFactory_Build = () => {
    setTimeout(() => {
      clearInterval(fetchHookID);
      console.debug(`%c${name}%c: Stopping fetch hook factory...`, consoleStyle, '');
    }, mercyPeriodMs);
  };

  if (document.readyState === 'complete') {
    stopFetchHookFactory_Build();
  } else {
    window.addEventListener('load', stopFetchHookFactory_Build, { once: true });
  }
};

/** What code to execute instantly in the client (webpage) to find wplace's map, and highlight pixels on it.
 * This code will execute outside of TamperMonkey's sandbox.
 * The map (MapLibre) is not exposed by wplace: it is caught when MapLibre stores it on another object
 * (`handler._map = map`, `event.target = map`), through setters on `Object.prototype` removed as soon as the map is found.
 * Calquyt then asks for a highlight with a `BM_HIGHLIGHT` event, whose detail is a JSON string
 * `{pixels: [x, y, x, y...] (global wplace pixels), rgb: [r, g, b], durationMs}`, and gets a `BM_HIGHLIGHT_STATUS` event back.
 * The measure tool draws its rectangle the same way, with `BM_MEASURE` (see below).
 * Only reads the map: no event is ever dispatched to wplace.
 * @since 1.1.0
 */
const mapCodeInjection = () => {

  const name = document.currentScript?.getAttribute('bm-name') || 'Calquyt';
  const worldPixels = 2048 * 1000; // wplace: 2048 x 2048 tiles of 1000 x 1000 pixels, in Web Mercator

  let map = null;
  // MapLibre's API and the message fields are written in quotes: the build renames every unquoted property (terser, keep_quoted)

  // ----- Map capture -----
  // Two properties are watched:
  // - `_map`: set on MapLibre's handlers while the map is built. Only works if this code runs before wplace's.
  // - `target`: set on every event the map fires (`event.target = map`: render, move, mouse moves...).
  //   Catches the map even when this code runs late, as Tampermonkey on Firefox may do.
  const trapNames = ['_map', 'target'];
  const trapSetters = new Map();
  const removeTraps = () => {
    for (const [trapName, setter] of trapSetters) {
      if (Object.getOwnPropertyDescriptor(Object.prototype, trapName)?.set === setter) {delete Object.prototype[trapName];}
    }
    trapSetters.clear();
  };
  for (const trapName of trapNames) {
    const setter = function(value) {
      // Whatever was set stays a plain property of its object (a frozen object refuses it, as it would have anyway)
      try {
        Object.defineProperty(this, trapName, {value: value, writable: true, configurable: true, enumerable: true});
      } catch (ignored) {}
      try {
        if (!map && value && (typeof value['project'] == 'function') && (typeof value['getZoom'] == 'function') && (typeof value['getCanvas'] == 'function')) {
          map = value;
          removeTraps();
          console.debug(`${name}: map found (${trapName}).`);
        }
      } catch (ignored) {}
    };
    try {
      if (Object.getOwnPropertyDescriptor(Object.prototype, trapName)) {continue;} // Never replace someone else's property
      Object.defineProperty(Object.prototype, trapName, {set: setter, configurable: true});
      trapSetters.set(trapName, setter);
    } catch (exception) {
      console.warn(`${name}: could not watch for the map.`, exception);
    }
  }
  setTimeout(removeTraps, 600000); // Never left in place for long, even if the map never shows

  // ----- Highlight -----
  let canvas = null;
  let frameID = 0;
  let current = null; // {pixels: Int32Array, rgb, endsAt}
  let measure = null; // {minX, minY, maxX, maxY, ax, ay, bx, by}: measured rectangle and its clicked corners, global pixels, corners included

  const stop = () => {
    cancelAnimationFrame(frameID);
    frameID = 0;
    current = null;
    if (measure) {frameID = requestAnimationFrame(draw); return;} // The measured rectangle stays
    if (canvas) {canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); canvas.hidden = true;}
  };

  /** Puts the canvas on the map and starts drawing, if not already */
  const startDrawing = () => {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'bm-highlight-canvas';
      canvas.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1;';
    }
    const container = map['getContainer']();
    if (canvas.parentElement !== container) {container.appendChild(canvas);}
    canvas.hidden = false;
    if (!frameID) {frameID = requestAnimationFrame(draw);}
  };

  /** Global wplace pixel (its top-left corner) to a map coordinate */
  const toLngLat = (x, y) => ({
    'lng': (x / worldPixels) * 360 - 180,
    'lat': Math.atan(Math.sinh(Math.PI * (1 - 2 * (y / worldPixels)))) * 180 / Math.PI
  });

  const draw = (now) => {
    frameID = 0;
    if ((!current && !measure) || !map) {return;}
    if (current && (now >= current.endsAt)) {stop(); return;}

    const container = map['getContainer']();
    const width = container.clientWidth;
    const height = container.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    if ((canvas.width != Math.round(width * ratio)) || (canvas.height != Math.round(height * ratio))) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    // Pixels are a regular grid in Web Mercator: the screen position is affine in the pixel coordinates.
    // Three projected points around the view center give it (rotation included), exact enough at any zoom
    const center = map['getCenter']();
    const originX = Math.floor((center['lng'] + 180) / 360 * worldPixels);
    const originY = Math.floor((1 - Math.log(Math.tan(Math.PI / 4 + center['lat'] * Math.PI / 360)) / Math.PI) / 2 * worldPixels);
    const origin = map['project'](toLngLat(originX, originY));
    const stepX = map['project'](toLngLat(originX + 1, originY));
    const stepY = map['project'](toLngLat(originX, originY + 1));
    const ax = stepX['x'] - origin['x'], ay = stepX['y'] - origin['y']; // Screen move for one pixel right
    const bx = stepY['x'] - origin['x'], by = stepY['y'] - origin['y']; // Screen move for one pixel down
    const pixelSize = Math.hypot(ax, ay);
    const toScreen = (x, y) => {
      const dx = x - originX;
      const dy = y - originY;
      return [origin['x'] + dx * ax + dy * bx, origin['y'] + dx * ay + dy * by];
    };

    if (measure) {drawMeasure(context, toScreen, pixelSize);}
    if (current) {drawHighlight(context, now, toScreen, pixelSize, width, height);}

    frameID = requestAnimationFrame(draw);
  };

  /** Draws the measured rectangle: a light veil, a dashed black and white border, its size in a tag above it */
  const drawMeasure = (context, toScreen, pixelSize) => {
    const corners = [
      toScreen(measure.minX, measure.minY),
      toScreen(measure.maxX + 1, measure.minY),
      toScreen(measure.maxX + 1, measure.maxY + 1),
      toScreen(measure.minX, measure.maxY + 1)
    ];
    const outline = new Path2D();
    outline.moveTo(...corners[0]);
    for (const corner of corners.slice(1)) {outline.lineTo(...corner);}
    outline.closePath();

    context.fillStyle = 'rgba(37, 99, 235, 0.18)';
    context.fill(outline);
    context.setLineDash([]);
    context.lineWidth = 4;
    context.strokeStyle = '#16130f';
    context.stroke(outline);
    context.setLineDash([6, 6]);
    context.lineWidth = 2;
    context.strokeStyle = '#ffffff';
    context.stroke(outline);
    context.setLineDash([]);

    // The two clicked corners, so they can be checked when zoomed in
    if (pixelSize >= 4) {
      context.lineWidth = 2;
      context.strokeStyle = '#ffffff';
      for (const [x, y] of [[measure.ax, measure.ay], [measure.bx, measure.by]]) {
        if (!Number.isFinite(x)) {continue;}
        const [screenX, screenY] = toScreen(x, y);
        context.strokeRect(screenX, screenY, pixelSize, pixelSize);
      }
    }

    const label = `${measure.maxX - measure.minX + 1} × ${measure.maxY - measure.minY + 1}`;
    context.font = 'bold 13px sans-serif';
    const textWidth = context.measureText(label).width;
    const top = Math.min(...corners.map(corner => corner[1]));
    const left = Math.min(...corners.map(corner => corner[0]));
    const tagX = left;
    const tagY = Math.max(top - 22, 2);
    context.fillStyle = '#16130f';
    context.fillRect(tagX, tagY, textWidth + 12, 20);
    context.fillStyle = '#ffffff';
    context.textBaseline = 'middle';
    context.fillText(label, tagX + 6, tagY + 10);
  };

  /** Draws the blinking pixels of a color */
  const drawHighlight = (context, now, toScreen, pixelSize, width, height) => {

    // Blinks twice a second: the pixel takes its color, framed in black and white a little wider than itself.
    // A pixel too small to see (zoomed out) still gets a 12 px frame
    const phase = (Math.sin(now / 1000 * Math.PI * 2 * 2) + 1) / 2;
    const frameSize = Math.max(pixelSize + 8, 12);
    const frameOffset = (frameSize - pixelSize) / 2;
    const [red, green, blue] = current.rgb;
    const margin = frameSize + 4;

    const fill = new Path2D();
    const frame = new Path2D();
    const pixels = current.pixels;
    for (let index = 0; index < pixels.length; index += 2) {
      const [screenX, screenY] = toScreen(pixels[index], pixels[index + 1]);
      if ((screenX < -margin) || (screenY < -margin) || (screenX > width + margin) || (screenY > height + margin)) {continue;}
      fill.rect(screenX, screenY, Math.max(pixelSize, 1), Math.max(pixelSize, 1));
      frame.rect(screenX - frameOffset, screenY - frameOffset, frameSize, frameSize);
    }
    context.fillStyle = `rgba(${red}, ${green}, ${blue}, ${phase})`;
    context.fill(fill);
    context.globalAlpha = 0.45 + 0.55 * phase;
    context.lineWidth = 4;
    context.strokeStyle = '#16130f';
    context.stroke(frame);
    context.lineWidth = 2;
    context.strokeStyle = '#ffffff';
    context.stroke(frame);
    context.globalAlpha = 1;
  };

  const sendStatus = (status) => document.dispatchEvent(new CustomEvent('BM_HIGHLIGHT_STATUS', {detail: JSON.stringify(status)}));

  document.addEventListener('BM_HIGHLIGHT', (event) => {
    let request;
    try {request = JSON.parse(event.detail);} catch (ignored) {return;}

    if (!map) {sendStatus({'ok': false, 'reason': 'no-map'}); return;}

    stop();
    if (!request?.['pixels']?.length) {sendStatus({'ok': true}); return;}

    current = {
      pixels: Int32Array.from(request['pixels']),
      rgb: request['rgb'] ?? [255, 43, 214],
      endsAt: performance.now() + (Number(request['durationMs']) || 3000)
    };
    startDrawing();
    sendStatus({'ok': true});
  });

  // ----- Measure -----
  // `BM_MEASURE` detail: `{corners: [x, y, x, y]}` (global wplace pixels, one or two corners), or `{corners: null}` to clear.
  // Answers with `BM_MEASURE_STATUS`
  document.addEventListener('BM_MEASURE', (event) => {
    let request;
    try {request = JSON.parse(event.detail);} catch (ignored) {return;}
    const sendMeasureStatus = (status) => document.dispatchEvent(new CustomEvent('BM_MEASURE_STATUS', {detail: JSON.stringify(status)}));

    const corners = (request?.['corners'] ?? []).map(Number);
    if ((corners.length != 2) && (corners.length != 4)) {
      measure = null;
      if (!current) {stop();}
      sendMeasureStatus({'ok': true});
      return;
    }
    if (!map) {sendMeasureStatus({'ok': false, 'reason': 'no-map'}); return;}

    const [ax, ay, bx = ax, by = ay] = corners;
    measure = {
      minX: Math.min(ax, bx), minY: Math.min(ay, by), maxX: Math.max(ax, bx), maxY: Math.max(ay, by),
      ax: ax, ay: ay, bx: (corners.length == 4) ? bx : NaN, by: (corners.length == 4) ? by : NaN
    };
    startDrawing();
    sendMeasureStatus({'ok': true});
  });
};

/** Injects code into the client
 * This code will execute outside of TamperMonkey's sandbox.
 * @param {string} injectCodeName - Human-readable identifier that appears in console logs
 * @param {*} callback - The code to execute
 * @param {string | undefined} [uuid] - Unique, not human-readable identifier that appears in console logs. This is managed automatically, and it is not expected that you pass something in here.
 * @since 0.11.15
 */
function inject(injectCodeName, callback, uuid) {

  const injectionUUID = uuid ?? crypto.randomUUID().slice(0, 8); // Random UUID

  consoleInfo(`%c${name}%c: Injecting code '%c${injectCodeName}%c' (%c${injectionUUID}%c) into <html>...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
  console.debug(`%c${name}%c: DOM state is %c${document.readyState}%c.`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);

  // If the <html> element does not exist yet...
  if (!document.documentElement) {
    consoleWarn(`%c${name}%c: <html> element has not loaded! Waiting for element to exist before injecting '%c${injectCodeName}%c' (%c${injectionUUID}%c)'`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET); // Warn is used here, because I can't test this functionality and therefore, it might not work.

    // Create a new Mutation Observer to try executing this function again once the <html> element exists.
    new MutationObserver((mutations, observer) => {
      if (document.documentElement) {
        observer.disconnect();
        inject(injectCodeName, callback, injectionUUID);
      }
    }).observe(document, { childList: true });

    consoleInfo(`%c${name}%c: Halting injection process of code '%c${injectCodeName}%c' (%c${injectionUUID}%c)...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
    return; // Returns early, because we can't do anything if <html> does not exist yet
  }

  const script = document.createElement('script');
  script.setAttribute('bm-name', injectCodeName); // Passes in the name value
  script.setAttribute('bm-cStyle', consoleCSS.BLUE); // Passes in the console style value
  script.setAttribute('data-uuid', injectionUUID); // Adds the UUID as an attribute to the <script> element
  script.textContent = `(${callback})();`;
  document.documentElement.appendChild(script);
  if (document.querySelector(`script[data-uuid='${injectionUUID}']`)) {
    consoleInfo(`%c${name}%c: Executed injected code '%c${injectCodeName}%c' (%c${injectionUUID}%c)`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
  }
  script.remove();
  consoleInfo(`%c${name}%c: Removed injected code '%c${injectCodeName}%c' (%c${injectionUUID}%c) from the DOM tree.`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
}

// Inject the spy code as soon as possible
// The code will be injected into <html>, which should exist at this point
inject('Spy Code', spyCodeInjection);
inject('Map Code', mapCodeInjection);

console.debug(`%c${name}%c: Calquyt after spy code injected.`, consoleCSS.BLUE, consoleCSS.RESET);

// ----- START OF BLUE MARBLE EXECUTION -----
(async () => {
  // All `await` GM calls must be inside this annon async function

  const prayThisIsNotTrue = document.querySelector('#bm-window-main');
  
  // If Calquyt has already initalized, don't initalize this copy of Calquyt
  if (prayThisIsNotTrue) {
    // Unfortunatly, there are multiple copies of the spy code running now, but that can't be bad riiiiiiight?

    // Since Calquyt is already initalized, we can modify the window before building the window :melting_face:
    new WindowMain(name, version).handleDisplayError('Calquyt tourne en plusieurs exemplaires : dans Tampermonkey, n\'en garde qu\'un seul actif, puis recharge wplace.');

    // Crash this instance of Calquyt so we don't cause race conditions, overlapping UI, etc.
    throw new Error(`Calquyt has already initalized! Do you have multiple copies of Calquyt running simultaneously?`);
  }

  // Imports the CSS file from dist folder on github
  const cssOverlay = await GM.getResourceText("CSS-BM-File");
  GM.addStyle(cssOverlay);

  // Injection point for the Roboto Mono font file (only if this is the Standalone version)
  const robotoMonoInjectionPoint = 'robotoMonoInjectionPoint';

  // If the Roboto Mono injection point contains '@font-face'...
  if (!!(robotoMonoInjectionPoint.indexOf('@font-face') + 1)) {
    // A very hacky way of doing truthy/falsy logic
    
    console.info(`%c${name}%c: Loading Roboto Mono as a file...`, consoleCSS.BLUE, consoleCSS.RESET);
    GM.addStyle(robotoMonoInjectionPoint); // Add the Roboto Mono font-faces that were injected.
  } else {
    // Else, no Roboto Mono was found. We need to use a stylesheet.
    
    // Imports the Roboto Mono font family as a stylesheet
    var stylesheetLink = document.createElement('link');
    stylesheetLink.href = 'https://fonts.googleapis.com/css2?family=Roboto+Mono:ital,wght@0,100..700;1,100..700&display=swap';
    stylesheetLink.rel = 'preload';
    stylesheetLink.as = 'style';
    stylesheetLink.onload = function () {
      this.onload = null;
      this.rel = 'stylesheet';
    };
    document.head?.appendChild(stylesheetLink);
  }

  const userSettings = JSON.parse(await GM.getValue('bmUserSettings', '{}')); // Loads the user settings

  // CONSTRUCTORS
  const observers = new Observers(); // Constructs a new Observers object
  const windowMain = new WindowMain(name, version); // Constructs a new Overlay object for the main overlay
  const templateManager = new TemplateManager(name, version); // Constructs a new TemplateManager object
  const apiManager = new ApiManager(name, version, templateManager); // Constructs a new ApiManager object
  const settingsManager = new SettingsManager(name, version, userSettings); // Constructs a new SettingsManager

  // Allows the class instances to access each other
  // Main Window
  windowMain.setSettingsManager(settingsManager);
  windowMain.setApiManager(apiManager);
  // Template Manager
  templateManager.setWindowMain(windowMain);
  templateManager.setSettingsManager(settingsManager);
  // Settings Manager
  settingsManager.setTemplateManager(templateManager);
  templateManager.shouldFilterColor = settingsManager.decodeFilteredColorBitFlags(userSettings?.filter); // Tells the template manager which colors should be filtered
  settingsManager.filteredColorsMapOld = templateManager.shouldFilterColor; // Sets the "old" value to the current value (so we don't trigger a storage save)

  settingsManager.setWindowMain(windowMain);
  settingsManager.setTemplateManager(templateManager);
  settingsManager.setApiManager(apiManager);

  const storageTemplates = JSON.parse(await GM.getValue('bmTemplates', '{}'));
  console.debug(`%c${name}%c: %cstorageTemplates%c:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, storageTemplates);
  await templateManager.importJSON(storageTemplates); // Loads the templates

  console.debug(`%c${name}%c: %cuserSettings%c:`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET, userSettings);

  // If the user does not have a UUID yet, make a new one.
  if (Object.keys(userSettings).length == 0) {
    const uuid = crypto.randomUUID(); // Generates a random UUID
    console.debug(`%c${name}%c: Created UUID for user. UUID: %c${uuid}%c`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);
    await GM.setValue('bmUserSettings', JSON.stringify({
      'uuid': uuid
    }));
  }





  // Waits until the DOM is ready, before attempting to observe or modify the DOM tree
  consoleInfo(`%c${name}%c: Halting %cCalquyt%c execution until the DOM is ready...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);
  await waitForDOMReady();
  consoleInfo(`%c${name}%c: DOM is ready! Resuming %cCalquyt%c execution...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);




  console.debug(`%c${name}%c: Building %cMain Window%c...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);
  windowMain.buildWindow(); // Builds the main Calquyt window

  apiManager.spontaneousResponseListener(windowMain); // Reads spontaneous fetch responces
  // Note: Once `windowMain` manages it's own window content, this line should be moved up as far as possible

  observeBlack(); // Observes the black palette color

  const windowStates = settingsManager.getWindowStatesObject(); // Obtains the decoded (hopefully) window states

  const WINDOW_EXISTS = 1; // Bitflag index for if a window exists (this line is to make the code easier to read)

  // If the Credits window exists, build it
  if (windowStates['crdt']?.[WINDOW_EXISTS]) {
    console.debug(`%c${name}%c: Building %cCredits Window%c...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);
    const credits = new WindowCredits(name, version);
    credits.setSettingsManager(settingsManager);
    settingsManager.setWindowCredits(credits);
    credits.buildWindow();
  }

  // If the Template Wizard window exists, build it
  if (windowStates['wzrd']?.[WINDOW_EXISTS]) {
    console.debug(`%c${name}%c: Building %cTemplate Wizard Window%c...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);
    const wizard = new WindowWizard(name, version, templateManager?.schemaVersion, templateManager);
    wizard.setSettingsManager(settingsManager);
    settingsManager.setWindowWizard(wizard);
    wizard.buildWindow();
  }

  // If the Settings window exists, build it
  if (windowStates['sett']?.[WINDOW_EXISTS]) {
    console.debug(`%c${name}%c: Building %cSettings Window%c...`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);
    settingsManager.setSettingsManager(settingsManager); // Gives Settings Window access to the settings manager
    settingsManager.buildWindow(); // Builds the settings window
  }

  console.debug(`%c${name}%c: End of Calquyt file.`, consoleCSS.BLUE, consoleCSS.RESET);

  consoleLog(`%c${name}%c (%c${version}%c) userscript has loaded!`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.CYAN, consoleCSS.RESET);

  /** Observe the black color, and add the "Move" button.
   * @since 0.66.3
   */
  function observeBlack() {
    const observer = new MutationObserver((mutations, observer) => {

      const black = document.querySelector('#color-1'); // Attempt to retrieve the black color element for anchoring

      if (!black) {return;} // Black color does not exist yet. Returns early

      let move = document.querySelector('#bm-button-move'); // Tries to find the move button

      // If the move button does not exist, we make a new one
      if (!move) {
        move = document.createElement('button');
        move.id = 'bm-button-move';
        move.textContent = 'Move ↑';
        move.dataset['screenPosition'] = 'bottom';
        move.className = 'btn btn-soft';
        move.onclick = function() {
          const paletteWindowVisible = this.closest('div:has(dialog):not(:has([id="map"]))'); // Obtains the visible palette window
          const paletteWindow = paletteWindowVisible.closest('div:is([class~="bottom-0"], [class~="top-0"])'); // Obtains the entire palette window (includes wrappers)
          // Specifically, `paletteWindow` should be the element anchoring the window to the bottom of the screen
          
          // Figures out the direction the window should move, then moves it
          const shouldMoveUp = (this.dataset?.['screenPosition'] == 'bottom');
          paletteWindow.className = paletteWindow?.className?.replace(shouldMoveUp ? 'bottom-0' : 'top-0', shouldMoveUp ? 'top-0' : 'bottom-0'); // Moves the palette window to the top of the screen
          
          // Fixes borders
          paletteWindowVisible.style.borderTopLeftRadius = shouldMoveUp ? '0px' : 'var(--radius-box)';
          paletteWindowVisible.style.borderTopRightRadius = shouldMoveUp ? '0px' : 'var(--radius-box)';
          paletteWindowVisible.style.borderBottomLeftRadius = shouldMoveUp ? 'var(--radius-box)' : '0px';
          paletteWindowVisible.style.borderBottomRightRadius = shouldMoveUp ? 'var(--radius-box)' : '0px';
          
          // Toggles movement direction
          this.textContent = shouldMoveUp ? 'Move ↓' : 'Move ↑';
          this.dataset['screenPosition'] = shouldMoveUp ? 'top' : 'bottom';

          // Shows only the arrow on smaller screens
          if (paletteWindowVisible?.getBoundingClientRect()?.width <= 650) {this.textContent = this.textContent.slice(-1);}
        }

        // Obtains the palette window's container, which holds all interactive elements in the window
        // Obtains the palette window's toolbar, which holds the non-palette of buttons
        const paletteWindowInteractiveUiContainer = black.closest('div[id]:has(h2):has(canvas)');
        const paletteToolbar = paletteWindowInteractiveUiContainer?.querySelector('div:has(h2) div:has(button):has(div[class~="tooltip"] kbd):not(:has(h2))');
        
        // If the toolbar exists, we add the move button to it
        if (paletteToolbar) {
          paletteToolbar.appendChild(move); // Adds the "Move" button
        } else {
          consoleWarn(`%c${name}%c: Observer "%cobserveBlack%c" could not find palette toolbar to inject Move button into!`, consoleCSS.BLUE, consoleCSS.RESET, consoleCSS.MAGENTA, consoleCSS.RESET);
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
