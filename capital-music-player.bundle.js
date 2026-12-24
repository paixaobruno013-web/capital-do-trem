var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@capacitor/core/dist/index.js
var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
var init_dist = __esm({
  "node_modules/@capacitor/core/dist/index.js"() {
    (function(ExceptionCode2) {
      ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
      ExceptionCode2["Unavailable"] = "UNAVAILABLE";
    })(ExceptionCode || (ExceptionCode = {}));
    CapacitorException = class extends Error {
      constructor(message, code, data) {
        super(message);
        this.message = message;
        this.code = code;
        this.data = data;
      }
    };
    getPlatformId = (win) => {
      var _a, _b;
      if (win === null || win === void 0 ? void 0 : win.androidBridge) {
        return "android";
      } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
        return "ios";
      } else {
        return "web";
      }
    };
    createCapacitor = (win) => {
      const capCustomPlatform = win.CapacitorCustomPlatform || null;
      const cap = win.Capacitor || {};
      const Plugins = cap.Plugins = cap.Plugins || {};
      const getPlatform = () => {
        return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
      };
      const isNativePlatform = () => getPlatform() !== "web";
      const isPluginAvailable = (pluginName) => {
        const plugin = registeredPlugins.get(pluginName);
        if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
          return true;
        }
        if (getPluginHeader(pluginName)) {
          return true;
        }
        return false;
      };
      const getPluginHeader = (pluginName) => {
        var _a;
        return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
      };
      const handleError = (err) => win.console.error(err);
      const registeredPlugins = /* @__PURE__ */ new Map();
      const registerPlugin2 = (pluginName, jsImplementations = {}) => {
        const registeredPlugin = registeredPlugins.get(pluginName);
        if (registeredPlugin) {
          console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
          return registeredPlugin.proxy;
        }
        const platform = getPlatform();
        const pluginHeader = getPluginHeader(pluginName);
        let jsImplementation;
        const loadPluginImplementation = async () => {
          if (!jsImplementation && platform in jsImplementations) {
            jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
          } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
            jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
          }
          return jsImplementation;
        };
        const createPluginMethod = (impl, prop) => {
          var _a, _b;
          if (pluginHeader) {
            const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
            if (methodHeader) {
              if (methodHeader.rtype === "promise") {
                return (options) => cap.nativePromise(pluginName, prop.toString(), options);
              } else {
                return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
              }
            } else if (impl) {
              return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
            }
          } else if (impl) {
            return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
          } else {
            throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
          }
        };
        const createPluginMethodWrapper = (prop) => {
          let remove;
          const wrapper = (...args) => {
            const p = loadPluginImplementation().then((impl) => {
              const fn = createPluginMethod(impl, prop);
              if (fn) {
                const p2 = fn(...args);
                remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                return p2;
              } else {
                throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
              }
            });
            if (prop === "addListener") {
              p.remove = async () => remove();
            }
            return p;
          };
          wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
          Object.defineProperty(wrapper, "name", {
            value: prop,
            writable: false,
            configurable: false
          });
          return wrapper;
        };
        const addListener = createPluginMethodWrapper("addListener");
        const removeListener = createPluginMethodWrapper("removeListener");
        const addListenerNative = (eventName, callback) => {
          const call = addListener({ eventName }, callback);
          const remove = async () => {
            const callbackId = await call;
            removeListener({
              eventName,
              callbackId
            }, callback);
          };
          const p = new Promise((resolve) => call.then(() => resolve({ remove })));
          p.remove = async () => {
            console.warn(`Using addListener() without 'await' is deprecated.`);
            await remove();
          };
          return p;
        };
        const proxy = new Proxy({}, {
          get(_, prop) {
            switch (prop) {
              // https://github.com/facebook/react/issues/20030
              case "$$typeof":
                return void 0;
              case "toJSON":
                return () => ({});
              case "addListener":
                return pluginHeader ? addListenerNative : addListener;
              case "removeListener":
                return removeListener;
              default:
                return createPluginMethodWrapper(prop);
            }
          }
        });
        Plugins[pluginName] = proxy;
        registeredPlugins.set(pluginName, {
          name: pluginName,
          proxy,
          platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
        });
        return proxy;
      };
      if (!cap.convertFileSrc) {
        cap.convertFileSrc = (filePath) => filePath;
      }
      cap.getPlatform = getPlatform;
      cap.handleError = handleError;
      cap.isNativePlatform = isNativePlatform;
      cap.isPluginAvailable = isPluginAvailable;
      cap.registerPlugin = registerPlugin2;
      cap.Exception = CapacitorException;
      cap.DEBUG = !!cap.DEBUG;
      cap.isLoggingEnabled = !!cap.isLoggingEnabled;
      return cap;
    };
    initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
    Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
    registerPlugin = Capacitor.registerPlugin;
    WebPlugin = class {
      constructor() {
        this.listeners = {};
        this.retainedEventArguments = {};
        this.windowListeners = {};
      }
      addListener(eventName, listenerFunc) {
        let firstListener = false;
        const listeners = this.listeners[eventName];
        if (!listeners) {
          this.listeners[eventName] = [];
          firstListener = true;
        }
        this.listeners[eventName].push(listenerFunc);
        const windowListener = this.windowListeners[eventName];
        if (windowListener && !windowListener.registered) {
          this.addWindowListener(windowListener);
        }
        if (firstListener) {
          this.sendRetainedArgumentsForEvent(eventName);
        }
        const remove = async () => this.removeListener(eventName, listenerFunc);
        const p = Promise.resolve({ remove });
        return p;
      }
      async removeAllListeners() {
        this.listeners = {};
        for (const listener in this.windowListeners) {
          this.removeWindowListener(this.windowListeners[listener]);
        }
        this.windowListeners = {};
      }
      notifyListeners(eventName, data, retainUntilConsumed) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          if (retainUntilConsumed) {
            let args = this.retainedEventArguments[eventName];
            if (!args) {
              args = [];
            }
            args.push(data);
            this.retainedEventArguments[eventName] = args;
          }
          return;
        }
        listeners.forEach((listener) => listener(data));
      }
      hasListeners(eventName) {
        var _a;
        return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
      }
      registerWindowListener(windowEventName, pluginEventName) {
        this.windowListeners[pluginEventName] = {
          registered: false,
          windowEventName,
          pluginEventName,
          handler: (event) => {
            this.notifyListeners(pluginEventName, event);
          }
        };
      }
      unimplemented(msg = "not implemented") {
        return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
      }
      unavailable(msg = "not available") {
        return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
      }
      async removeListener(eventName, listenerFunc) {
        const listeners = this.listeners[eventName];
        if (!listeners) {
          return;
        }
        const index = listeners.indexOf(listenerFunc);
        if (index !== -1) {
          this.listeners[eventName].splice(index, 1);
        }
        if (!this.listeners[eventName].length) {
          this.removeWindowListener(this.windowListeners[eventName]);
        }
      }
      addWindowListener(handle) {
        window.addEventListener(handle.windowEventName, handle.handler);
        handle.registered = true;
      }
      removeWindowListener(handle) {
        if (!handle) {
          return;
        }
        window.removeEventListener(handle.windowEventName, handle.handler);
        handle.registered = false;
      }
      sendRetainedArgumentsForEvent(eventName) {
        const args = this.retainedEventArguments[eventName];
        if (!args) {
          return;
        }
        delete this.retainedEventArguments[eventName];
        args.forEach((arg) => {
          this.notifyListeners(eventName, arg);
        });
      }
    };
    encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
    decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
    CapacitorCookiesPluginWeb = class extends WebPlugin {
      async getCookies() {
        const cookies = document.cookie;
        const cookieMap = {};
        cookies.split(";").forEach((cookie) => {
          if (cookie.length <= 0)
            return;
          let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
          key = decode(key).trim();
          value = decode(value).trim();
          cookieMap[key] = value;
        });
        return cookieMap;
      }
      async setCookie(options) {
        try {
          const encodedKey = encode(options.key);
          const encodedValue = encode(options.value);
          const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
          const path = (options.path || "/").replace("path=", "");
          const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
          document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async deleteCookie(options) {
        try {
          document.cookie = `${options.key}=; Max-Age=0`;
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearCookies() {
        try {
          const cookies = document.cookie.split(";") || [];
          for (const cookie of cookies) {
            document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
          }
        } catch (error) {
          return Promise.reject(error);
        }
      }
      async clearAllCookies() {
        try {
          await this.clearCookies();
        } catch (error) {
          return Promise.reject(error);
        }
      }
    };
    CapacitorCookies = registerPlugin("CapacitorCookies", {
      web: () => new CapacitorCookiesPluginWeb()
    });
    readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = reader.result;
        resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(blob);
    });
    normalizeHttpHeaders = (headers = {}) => {
      const originalKeys = Object.keys(headers);
      const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
      const normalized = loweredKeys.reduce((acc, key, index) => {
        acc[key] = headers[originalKeys[index]];
        return acc;
      }, {});
      return normalized;
    };
    buildUrlParams = (params, shouldEncode = true) => {
      if (!params)
        return null;
      const output = Object.entries(params).reduce((accumulator, entry) => {
        const [key, value] = entry;
        let encodedValue;
        let item;
        if (Array.isArray(value)) {
          item = "";
          value.forEach((str) => {
            encodedValue = shouldEncode ? encodeURIComponent(str) : str;
            item += `${key}=${encodedValue}&`;
          });
          item.slice(0, -1);
        } else {
          encodedValue = shouldEncode ? encodeURIComponent(value) : value;
          item = `${key}=${encodedValue}`;
        }
        return `${accumulator}&${item}`;
      }, "");
      return output.substr(1);
    };
    buildRequestInit = (options, extra = {}) => {
      const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
      const headers = normalizeHttpHeaders(options.headers);
      const type = headers["content-type"] || "";
      if (typeof options.data === "string") {
        output.body = options.data;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(options.data || {})) {
          params.set(key, value);
        }
        output.body = params.toString();
      } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
        const form = new FormData();
        if (options.data instanceof FormData) {
          options.data.forEach((value, key) => {
            form.append(key, value);
          });
        } else {
          for (const key of Object.keys(options.data)) {
            form.append(key, options.data[key]);
          }
        }
        output.body = form;
        const headers2 = new Headers(output.headers);
        headers2.delete("content-type");
        output.headers = headers2;
      } else if (type.includes("application/json") || typeof options.data === "object") {
        output.body = JSON.stringify(options.data);
      }
      return output;
    };
    CapacitorHttpPluginWeb = class extends WebPlugin {
      /**
       * Perform an Http request given a set of options
       * @param options Options to build the HTTP request
       */
      async request(options) {
        const requestInit = buildRequestInit(options, options.webFetchExtra);
        const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
        const url = urlParams ? `${options.url}?${urlParams}` : options.url;
        const response = await fetch(url, requestInit);
        const contentType = response.headers.get("content-type") || "";
        let { responseType = "text" } = response.ok ? options : {};
        if (contentType.includes("application/json")) {
          responseType = "json";
        }
        let data;
        let blob;
        switch (responseType) {
          case "arraybuffer":
          case "blob":
            blob = await response.blob();
            data = await readBlobAsBase64(blob);
            break;
          case "json":
            data = await response.json();
            break;
          case "document":
          case "text":
          default:
            data = await response.text();
        }
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return {
          data,
          headers,
          status: response.status,
          url: response.url
        };
      }
      /**
       * Perform an Http GET request given a set of options
       * @param options Options to build the HTTP request
       */
      async get(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
      }
      /**
       * Perform an Http POST request given a set of options
       * @param options Options to build the HTTP request
       */
      async post(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
      }
      /**
       * Perform an Http PUT request given a set of options
       * @param options Options to build the HTTP request
       */
      async put(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
      }
      /**
       * Perform an Http PATCH request given a set of options
       * @param options Options to build the HTTP request
       */
      async patch(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
      }
      /**
       * Perform an Http DELETE request given a set of options
       * @param options Options to build the HTTP request
       */
      async delete(options) {
        return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
      }
    };
    CapacitorHttp = registerPlugin("CapacitorHttp", {
      web: () => new CapacitorHttpPluginWeb()
    });
    (function(SystemBarsStyle2) {
      SystemBarsStyle2["Dark"] = "DARK";
      SystemBarsStyle2["Light"] = "LIGHT";
      SystemBarsStyle2["Default"] = "DEFAULT";
    })(SystemBarsStyle || (SystemBarsStyle = {}));
    (function(SystemBarType2) {
      SystemBarType2["StatusBar"] = "StatusBar";
      SystemBarType2["NavigationBar"] = "NavigationBar";
    })(SystemBarType || (SystemBarType = {}));
    SystemBarsPluginWeb = class extends WebPlugin {
      async setStyle() {
        this.unavailable("not available for web");
      }
      async setAnimation() {
        this.unavailable("not available for web");
      }
      async show() {
        this.unavailable("not available for web");
      }
      async hide() {
        this.unavailable("not available for web");
      }
    };
    SystemBars = registerPlugin("SystemBars", {
      web: () => new SystemBarsPluginWeb()
    });
  }
});

// node_modules/@capgo/capacitor-media-session/dist/esm/web.js
var web_exports = {};
__export(web_exports, {
  MediaSessionWeb: () => MediaSessionWeb
});
var MediaSessionWeb;
var init_web = __esm({
  "node_modules/@capgo/capacitor-media-session/dist/esm/web.js"() {
    init_dist();
    MediaSessionWeb = class extends WebPlugin {
      async setMetadata(options) {
        const mediaSession = navigator.mediaSession;
        if (!mediaSession) {
          throw this.unavailable("Media Session API not available in this browser.");
        }
        const MediaMetadataCtor = window.MediaMetadata;
        if (MediaMetadataCtor) {
          mediaSession.metadata = new MediaMetadataCtor(options);
        } else {
          mediaSession.metadata = options;
        }
      }
      async setPlaybackState(options) {
        const mediaSession = navigator.mediaSession;
        if (!mediaSession) {
          throw this.unavailable("Media Session API not available in this browser.");
        }
        mediaSession.playbackState = options.playbackState;
      }
      async setActionHandler(options, handler) {
        const mediaSession = navigator.mediaSession;
        if (!mediaSession) {
          throw this.unavailable("Media Session API not available in this browser.");
        }
        mediaSession.setActionHandler(options.action, handler);
      }
      async setPositionState(options) {
        const mediaSession = navigator.mediaSession;
        if (!mediaSession) {
          throw this.unavailable("Media Session API not available in this browser.");
        }
        mediaSession.setPositionState(options);
      }
      async getPluginVersion() {
        return { version: "web" };
      }
    };
  }
});

// capital-music-player.js
init_dist();

// node_modules/@capgo/capacitor-media-session/dist/esm/index.js
init_dist();
var MediaSession = registerPlugin("MediaSession", {
  web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.MediaSessionWeb()),
  ios: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.MediaSessionWeb())
});

// capital-music-player.js
var NATIVE_ARTWORK_URL = "https://raw.githubusercontent.com/paixaobruno013-web/capital-do-trem/main/assets/pwa-icon-512.png";
var byId = (id) => document.getElementById(id);
var formatTime = (value) => {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const m = Math.floor(value / 60), s = Math.floor(value % 60);
  return m + ":" + String(s).padStart(2, "0");
};
function safeAudioUrl(value) {
  try {
    const url = new URL(value, location.href);
    return ["https:", "http:", "blob:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}
function createCapitalMusicPlayer(rootId, { showPlaylists = false, onPlay = null, onRefreshAudio = null } = {}) {
  const root = typeof rootId === "string" ? byId(rootId) : rootId;
  if (!root) return null;
  root.replaceChildren();
  root.classList.add("ct-player-host");
  const shell = document.createElement("section");
  shell.className = "ct-player-shell";
  shell.setAttribute("aria-label", "Player musical Capital do Trem");
  const top = document.createElement("div");
  top.className = "ct-player-topline";
  const brand = document.createElement("span");
  brand.textContent = "CAPITAL DO TREM \u2022 MUSIC EXPERIENCE";
  const live = document.createElement("span");
  live.className = "ct-player-live";
  live.textContent = "\u25CF PLAYER";
  top.append(brand, live);
  const stage = document.createElement("div");
  stage.className = "ct-player-stage";
  const artWrap = document.createElement("div");
  artWrap.className = "ct-player-art-wrap";
  const art = document.createElement("div");
  art.className = "ct-player-artwork";
  art.innerHTML = '<span class="ct-art-orbit ct-art-orbit-one"></span><span class="ct-art-orbit ct-art-orbit-two"></span><img class="ct-art-mini-logo" src="./marca.svg" alt="Logo Capital do Trem"><span class="ct-art-triangle">\u{1F53A}</span><span class="ct-art-equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><strong class="ct-art-brand">CAPITAL<br>DO TREM</strong><small class="ct-art-caption">A M\xDASICA N\xC3O PARA</small>';
  artWrap.append(art);
  const disc = document.createElement("div");
  disc.className = "ct-player-disc";
  disc.setAttribute("aria-hidden", "true");
  artWrap.append(disc);
  const info = document.createElement("div");
  info.className = "ct-player-info";
  const eyebrow = document.createElement("span");
  eyebrow.className = "ct-player-eyebrow";
  eyebrow.textContent = "TOCANDO AGORA";
  const title = document.createElement("h3");
  title.className = "ct-player-title";
  title.textContent = "Escolha uma m\xFAsica";
  const artist = document.createElement("p");
  artist.className = "ct-player-artist";
  artist.textContent = "Artista da comunidade";
  const artTitle = document.createElement("strong");
  artTitle.className = "ct-art-track-title";
  artTitle.textContent = "SUA PR\xD3XIMA FAIXA";
  const artArtist = document.createElement("small");
  artArtist.className = "ct-art-track-artist";
  artArtist.textContent = "ARTISTA DA COMUNIDADE";
  art.append(artTitle, artArtist);
  const producer = document.createElement("p");
  producer.className = "ct-player-producer";
  producer.hidden = true;
  info.append(eyebrow, title, artist, producer);
  stage.append(artWrap, info);
  const catalogPicker = document.createElement("label");
  catalogPicker.className = "ct-player-playlist-label ct-player-catalog-label";
  catalogPicker.textContent = "M\xDASICAS DISPON\xCDVEIS";
  const catalogSelect = document.createElement("select");
  catalogSelect.className = "ct-player-playlist ct-player-catalog-select";
  catalogSelect.setAttribute("aria-label", "Escolher m\xFAsica publicada");
  const catalogPlaceholder = document.createElement("option");
  catalogPlaceholder.value = "";
  catalogPlaceholder.textContent = "Carregando m\xFAsicas publicadas\u2026";
  catalogSelect.append(catalogPlaceholder);
  catalogPicker.append(catalogSelect);
  shell.append(top, stage, catalogPicker);
  let playlistSelect = null;
  if (showPlaylists) {
    const picker = document.createElement("label");
    picker.className = "ct-player-playlist-label";
    picker.textContent = "SUA PLAYLIST";
    playlistSelect = document.createElement("select");
    playlistSelect.className = "ct-player-playlist";
    playlistSelect.setAttribute("aria-label", "Escolher playlist");
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Carregando playlists\u2026";
    playlistSelect.append(option);
    picker.append(playlistSelect);
    shell.append(picker);
  }
  const progressWrap = document.createElement("div");
  progressWrap.className = "ct-player-progress-wrap";
  const range = document.createElement("input");
  range.type = "range";
  range.min = "0";
  range.max = "1000";
  range.value = "0";
  range.className = "ct-player-range";
  range.setAttribute("aria-label", "Posi\xE7\xE3o da m\xFAsica");
  const times = document.createElement("div");
  times.className = "ct-player-times";
  const elapsed = document.createElement("span");
  elapsed.textContent = "0:00";
  const duration = document.createElement("span");
  duration.textContent = "0:00";
  times.append(elapsed, duration);
  progressWrap.append(range, times);
  const controls = document.createElement("div");
  controls.className = "ct-player-controls";
  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "ct-player-control";
  previous.textContent = "\u23EE";
  previous.setAttribute("aria-label", "M\xFAsica anterior");
  const play = document.createElement("button");
  play.type = "button";
  play.className = "ct-player-play";
  play.textContent = "\u25B6";
  play.setAttribute("aria-label", "Reproduzir");
  const next = document.createElement("button");
  next.type = "button";
  next.className = "ct-player-control";
  next.textContent = "\u23ED";
  next.setAttribute("aria-label", "Pr\xF3xima m\xFAsica");
  const mute = document.createElement("button");
  mute.type = "button";
  mute.className = "ct-player-volume";
  mute.textContent = "\u{1F50A}";
  mute.setAttribute("aria-label", "Silenciar ou ativar som");
  const fullscreen = document.createElement("button");
  fullscreen.type = "button";
  fullscreen.className = "ct-player-fullscreen";
  fullscreen.textContent = "\u26F6";
  fullscreen.title = "Expandir o reprodutor";
  fullscreen.setAttribute("aria-label", "Abrir player em tela cheia");
  fullscreen.setAttribute("aria-pressed", "false");
  controls.append(previous, play, next, mute, fullscreen);
  const status = document.createElement("p");
  status.className = "ct-player-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.textContent = "Escolha uma faixa para come\xE7ar a ouvir.";
  let audio = document.createElement("audio");
  audio.preload = "none";
  audio.hidden = true;
  let standby = document.createElement("audio");
  standby.preload = "metadata";
  standby.hidden = true;
  standby.volume = 0;
  shell.append(progressWrap, controls, status, audio, standby);
  root.append(shell);
  let catalog = [], queue = [], index = 0, playlists = [], lastRecordedSongId = null, pendingAudioUrl = "", transition = null, isMuted = false, transitionFailed = false, queueIsCatalog = true, pauseRequested = false, programmaticPausePending = false, programmaticPauseTimer = 0, pendingRestorePosition = 0, pendingRestoreDuration = 0, restoredPlayerState = false, restoringPlayerState = false, lastPlayerStateWriteAt = 0;
  const CROSSFADE_SECONDS = 9;
  const MIN_INCOMING_PLAYHEAD_SECONDS = 0.15;
  function cancelTransition() {
    transition = null;
    transitionFailed = false;
    audio.volume = 1;
    standby.pause();
    standby.volume = 0;
    standby.removeAttribute("src");
    delete standby.dataset.loadedUrl;
    standby.load();
  }
  function prepareStandby() {
    if (queue.length < 2 || !current()) return false;
    const nextSong = queue[(index + 1) % queue.length];
    const url = safeAudioUrl(nextSong?.audio_url);
    if (!url) return false;
    if (standby.dataset.loadedUrl !== url) {
      standby.pause();
      standby.src = url;
      standby.dataset.loadedUrl = url;
      standby.dataset.songId = String(nextSong.id ?? "");
      standby.load();
    }
    return true;
  }
  function incomingHasAdvanced() {
    return !standby.paused && Number.isFinite(standby.currentTime) && standby.currentTime >= MIN_INCOMING_PLAYHEAD_SECONDS && standby.readyState >= 2;
  }
  function tryPromoteAfterOutgoingEnded() {
    if (!transition || !transition.outgoingEnded || !transition.armed) return false;
    if (!incomingHasAdvanced()) {
      status.textContent = "Aguardando a pr\xF3xima faixa avan\xE7ar\u2026";
      return false;
    }
    promoteStandby();
    return true;
  }
  function beginTransition() {
    if (transition || !audio.duration || !Number.isFinite(audio.duration)) return;
    if (queue.length < 2 && queueIsCatalog && catalog.length > 1) {
      const activeId = current()?.id ?? audio.dataset.currentSongId;
      queue = catalog.filter((song) => safeAudioUrl(song.audio_url));
      const activeIndex = queue.findIndex((song) => String(song.id) === String(activeId));
      if (activeIndex >= 0) index = activeIndex;
    }
    if (queue.length < 2) return;
    transitionFailed = false;
    if (!prepareStandby() || standby.error) return;
    const remaining = audio.duration - audio.currentTime;
    const length = Math.min(CROSSFADE_SECONDS, Math.max(0.5, remaining));
    if (remaining > length + 0.15) return;
    standby.currentTime = 0;
    standby.volume = 0;
    standby.muted = isMuted;
    transition = { start: audio.currentTime, length, armed: false, outgoingEnded: false };
    standby.play().then(() => {
      if (!transition) return;
      transition.start = audio.currentTime;
      transition.armed = true;
      status.textContent = "Mixagem \u2022 pr\xF3xima faixa entrando\u2026";
      if (transition.outgoingEnded || audio.ended) tryPromoteAfterOutgoingEnded();
    }).catch(() => {
      const outgoingEnded = Boolean(transition?.outgoingEnded || audio.ended);
      transition = null;
      transitionFailed = true;
      standby.pause();
      standby.volume = 0;
      if (outgoingEnded) step(1);
    });
  }
  function promoteStandby() {
    if (!transition || !incomingHasAdvanced()) return;
    const incoming = standby;
    const outgoing = audio;
    const promotedPosition = Math.max(0, Number(incoming.currentTime) || 0);
    transition = null;
    transitionFailed = false;
    audio = incoming;
    standby = outgoing;
    index = (index + 1) % queue.length;
    standby.volume = 0;
    standby.pause();
    audio.volume = 1;
    audio.muted = isMuted;
    const song = current();
    if (song) {
      audio.dataset.currentSongId = String(song.id ?? "");
      audio.dataset.currentSongUrl = safeAudioUrl(song.audio_url);
      pendingAudioUrl = audio.dataset.currentSongUrl;
      lastRecordedSongId = song.id;
      title.textContent = song.title || "Faixa sem t\xEDtulo";
      artist.textContent = song.artist_name || "Artista da comunidade";
      producer.textContent = song.producer_name ? "Produ\xE7\xE3o: " + song.producer_name : "";
      producer.hidden = !song.producer_name;
      artTitle.textContent = song.title || "FAIXA MUSICAL";
      artArtist.textContent = (song.artist_name || "ARTISTA DA COMUNIDADE").toUpperCase();
      art.dataset.songId = song.id || "";
      if (catalogSelect && song.id) catalogSelect.value = song.id;
      range.value = audio.duration > 0 ? String(Math.round(audio.currentTime / audio.duration * 1e3)) : "0";
      elapsed.textContent = formatTime(promotedPosition);
      duration.textContent = formatTime(audio.duration);
      status.textContent = "Mixagem conclu\xEDda \u2022 faixa " + (index + 1) + " de " + queue.length;
      if (typeof onPlay === "function") onPlay(song);
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: song.title || "Capital do Trem", artist: song.artist_name || "Artista da comunidade", album: "Capital do Trem", artwork: [{ src: "./assets/pwa-icon-512.png", sizes: "512x512", type: "image/png" }] });
        } catch {
        }
      }
      setNativeMetadata(song);
    }
    shell.classList.add("is-playing");
    play.textContent = "\u2161";
    play.setAttribute("aria-label", "Pausar");
    setNativeState("playing");
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = "playing";
      } catch {
      }
    }
    prepareStandby();
  }
  const nativeMediaSession = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  let nativeHandlersPromise = null, lastNativePositionAt = 0;
  const nativeCall = (promise) => {
    if (promise?.catch) promise.catch((error) => console.warn("Controles de m\xEDdia nativos indispon\xEDveis:", error));
  };
  function setNativeState(state) {
    if (nativeMediaSession) nativeCall(MediaSession.setPlaybackState({ playbackState: state }));
  }
  function setNativeMetadata(song) {
    if (!nativeMediaSession || !song) return;
    nativeCall(MediaSession.setMetadata({ title: song.title || "Capital do Trem", artist: song.artist_name || "Artista da comunidade", album: "Capital do Trem", artwork: [{ src: NATIVE_ARTWORK_URL, sizes: "512x512", type: "image/png" }] }));
  }
  function configureNativeMediaSession() {
    if (!nativeMediaSession) return Promise.resolve();
    if (nativeHandlersPromise) return nativeHandlersPromise;
    const actions = [["play", () => playCurrent()], ["pause", () => pauseCurrent()], ["stop", () => {
      audio.pause();
      audio.currentTime = 0;
      setNativeState("none");
    }], ["previoustrack", () => step(-1)], ["nexttrack", () => step(1)], ["seekbackward", (details) => {
      audio.currentTime = Math.max(0, audio.currentTime - (details?.seekOffset || 10));
    }], ["seekforward", (details) => {
      audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + (details?.seekOffset || 10));
    }], ["seekto", (details) => {
      if (Number.isFinite(details?.seekTime)) audio.currentTime = Math.max(0, Math.min(audio.duration || Infinity, details.seekTime));
    }]];
    nativeHandlersPromise = Promise.resolve(true);
    for (const [action, handler] of actions) {
      try {
        const registration = MediaSession.setActionHandler({ action }, (details) => {
          try {
            const result = handler(details || {});
            if (result?.catch) result.catch((error) => console.warn("A\xE7\xE3o de m\xEDdia n\xE3o conclu\xEDda:", error));
          } catch (error) {
            console.warn("A\xE7\xE3o de m\xEDdia n\xE3o conclu\xEDda:", error);
          }
        });
        if (registration?.catch) registration.catch((error) => {
          nativeHandlersPromise = null;
          console.warn("N\xE3o foi poss\xEDvel registrar o controle nativo " + action + ":", error);
        });
      } catch (error) {
        nativeHandlersPromise = null;
        console.warn("N\xE3o foi poss\xEDvel registrar o controle nativo " + action + ":", error);
      }
    }
    return nativeHandlersPromise;
  }
  const current = () => queue[index] || null;
  const PLAYER_STATE_KEY = "capitaldotrem_music_player_state_v1";
  function readSavedPlayerState() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYER_STATE_KEY) || "null");
      if (!saved || saved.version !== 1 || !saved.songId || Date.now() - Number(saved.updatedAt || 0) > 90 * 24 * 60 * 60 * 1e3) return null;
      return saved;
    } catch {
      return null;
    }
  }
  function clearSavedPlayerState() {
    try {
      localStorage.removeItem(PLAYER_STATE_KEY);
    } catch {
    }
  }
  function persistPlayerState(force = false) {
    const song = current();
    if (!song?.id) return;
    const now = Date.now();
    if (!force && now - lastPlayerStateWriteAt < 4e3) return;
    const position = pendingRestorePosition > 0 ? pendingRestorePosition : Math.max(0, Number(audio.currentTime) || 0);
    const savedDuration = Number(audio.duration) > 0 ? Number(audio.duration) : pendingRestoreDuration;
    const state = { version: 1, songId: String(song.id), position, duration: savedDuration, queueIds: queue.map((item) => String(item.id)).filter(Boolean).slice(0, 300), queueIsCatalog, index, updatedAt: now };
    try {
      localStorage.setItem(PLAYER_STATE_KEY, JSON.stringify(state));
      lastPlayerStateWriteAt = now;
    } catch {
    }
  }
  function restoreSavedPlayerState() {
    if (restoredPlayerState || !catalog.length) return;
    const saved = readSavedPlayerState();
    if (!saved) {
      restoredPlayerState = true;
      return;
    }
    const song = catalog.find((item) => String(item.id) === String(saved.songId));
    if (!song) return;
    restoredPlayerState = true;
    const restoredQueue = Array.isArray(saved.queueIds) ? saved.queueIds.map((id) => catalog.find((item) => String(item.id) === String(id))).filter(Boolean) : [];
    if (restoredQueue.some((item) => String(item.id) === String(song.id))) {
      queue = restoredQueue;
      index = restoredQueue.findIndex((item) => String(item.id) === String(song.id));
      queueIsCatalog = saved.queueIsCatalog !== false;
    } else if (saved.queueIsCatalog !== false) {
      queue = catalog.slice();
      index = queue.findIndex((item) => String(item.id) === String(song.id));
      queueIsCatalog = true;
    } else {
      queue = [song];
      index = 0;
      queueIsCatalog = false;
    }
    restoringPlayerState = true;
    try {
      setCurrent(song, { autoplay: false });
    } finally {
      restoringPlayerState = false;
    }
    pendingRestorePosition = Math.max(0, Number(saved.position) || 0);
    pendingRestoreDuration = Math.max(0, Number(saved.duration) || 0);
    if (pendingRestoreDuration > 0) {
      duration.textContent = formatTime(pendingRestoreDuration);
      elapsed.textContent = formatTime(pendingRestorePosition);
      range.value = String(Math.round(Math.min(1, pendingRestorePosition / pendingRestoreDuration) * 1e3));
    }
    root.classList.add("ct-player-ready");
    document.body.classList.add("ct-has-floating-player");
    status.textContent = "\xDAltima m\xFAsica recuperada \u2022 preparando o ponto salvo.";
    if (pendingRestorePosition > 0) {
      audio.preload = "metadata";
      ensureAudioSource();
    }
  }
  function applyPendingRestorePosition() {
    if (pendingRestorePosition <= 0) return true;
    if (audio.readyState < 1 || !Number.isFinite(audio.duration) || audio.duration <= 0) return false;
    audio.currentTime = Math.min(pendingRestorePosition, Math.max(0, audio.duration - 0.25));
    pendingRestorePosition = 0;
    pendingRestoreDuration = audio.duration;
    range.value = String(Math.round(audio.currentTime / audio.duration * 1e3));
    elapsed.textContent = formatTime(audio.currentTime);
    duration.textContent = formatTime(audio.duration);
    persistPlayerState(true);
    return true;
  }
  function ensureAudioSource() {
    const url = safeAudioUrl(pendingAudioUrl || current()?.audio_url);
    if (!url) return false;
    if (audio.dataset.loadedUrl !== url) {
      audio.src = url;
      audio.dataset.loadedUrl = url;
      audio.load();
    }
    return true;
  }
  async function playCurrent() {
    if (!current()) {
      status.textContent = "Escolha uma m\xFAsica no cat\xE1logo ou uma playlist.";
      return;
    }
    pauseRequested = false;
    if (!ensureAudioSource()) {
      status.textContent = "O \xE1udio desta faixa est\xE1 indispon\xEDvel.";
      return;
    }
    if (!applyPendingRestorePosition()) {
      status.textContent = "Preparando a retomada da m\xFAsica\u2026 aguarde carregar e toque em reproduzir novamente.";
      return;
    }
    if (nativeMediaSession) configureNativeMediaSession();
    await audio.play();
    setNativeState("playing");
    if (transition && standby.paused) await standby.play().catch(() => {
      transition = null;
      transitionFailed = true;
    });
  }
  function pauseForTrackChange() {
    if (!audio.paused) {
      programmaticPausePending = true;
      clearTimeout(programmaticPauseTimer);
      programmaticPauseTimer = window.setTimeout(() => {
        programmaticPausePending = false;
        programmaticPauseTimer = 0;
      }, 1e3);
    }
    audio.pause();
  }
  function pauseCurrent() {
    pauseRequested = true;
    audio.pause();
    standby.pause();
    shell.classList.remove("is-playing");
    play.textContent = "\u25B6";
    play.setAttribute("aria-label", "Reproduzir");
    setNativeState("paused");
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = "paused";
      } catch {
      }
    }
  }
  function setCurrent(song, { autoplay = false } = {}) {
    if (!song) {
      if (!restoringPlayerState) clearSavedPlayerState();
      pendingRestorePosition = 0;
      pendingRestoreDuration = 0;
      cancelTransition();
      standby.removeAttribute("src");
      lastRecordedSongId = null;
      delete audio.dataset.currentSongId;
      delete audio.dataset.currentSongUrl;
      pauseForTrackChange();
      pendingAudioUrl = "";
      audio.removeAttribute("src");
      delete audio.dataset.loadedUrl;
      audio.load();
      title.textContent = "Escolha uma m\xFAsica";
      artist.textContent = "Artista da comunidade";
      producer.hidden = true;
      range.value = "0";
      elapsed.textContent = "0:00";
      duration.textContent = "0:00";
      play.textContent = "\u25B6";
      status.textContent = "Nenhuma faixa dispon\xEDvel nesta sele\xE7\xE3o.";
      return;
    }
    const url = safeAudioUrl(song.audio_url);
    if (!url) {
      status.textContent = "O \xE1udio desta faixa est\xE1 indispon\xEDvel.";
      return;
    }
    cancelTransition();
    audio.volume = 1;
    audio.muted = isMuted;
    standby.volume = 0;
    const songId = String(song.id ?? "");
    if (songId && audio.dataset.currentSongId === songId && audio.dataset.currentSongUrl === url) {
      if (autoplay && audio.paused) return playCurrent();
      prepareStandby();
      return;
    }
    if (!restoringPlayerState) restoredPlayerState = true;
    pendingRestorePosition = 0;
    pendingRestoreDuration = 0;
    lastRecordedSongId = null;
    audio.dataset.currentSongId = songId;
    audio.dataset.currentSongUrl = url;
    audio.preload = "none";
    pauseForTrackChange();
    try {
      audio.currentTime = 0;
    } catch {
    }
    pendingAudioUrl = url;
    audio.removeAttribute("src");
    delete audio.dataset.loadedUrl;
    audio.load();
    title.textContent = song.title || "Faixa sem t\xEDtulo";
    artist.textContent = song.artist_name || "Artista da comunidade";
    producer.textContent = song.producer_name ? "Produ\xE7\xE3o: " + song.producer_name : "";
    producer.hidden = !song.producer_name;
    artTitle.textContent = song.title || "FAIXA MUSICAL";
    artArtist.textContent = (song.artist_name || "ARTISTA DA COMUNIDADE").toUpperCase();
    if (catalogSelect && song.id) catalogSelect.value = song.id;
    art.dataset.songId = song.id || "";
    const trackHue = String(String(song.id || song.title || "trem").split("").reduce((n, ch) => n + ch.charCodeAt(0), 0) * 7 % 360);
    art.style.setProperty("--art-hue", trackHue);
    artWrap.style.setProperty("--art-hue", trackHue);
    range.value = "0";
    elapsed.textContent = "0:00";
    duration.textContent = "0:00";
    play.textContent = "\u25B6";
    status.textContent = "Faixa " + (index + 1) + " de " + queue.length + " \u2022 pronta para tocar.";
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: song.title || "Capital do Trem", artist: song.artist_name || "Artista da comunidade", album: "Capital do Trem", artwork: [{ src: "./assets/pwa-icon-512.png", sizes: "512x512", type: "image/png" }] });
      } catch {
      }
    }
    setNativeMetadata(song);
    nativeCall(configureNativeMediaSession());
    if (!restoringPlayerState) persistPlayerState(true);
    if (autoplay) playCurrent().catch(() => {
      status.textContent = "Toque em reproduzir para ouvir esta faixa.";
    });
  }
  function setQueue(items, start = 0, { autoplay = false, source = "catalog" } = {}) {
    queue = (items || []).filter((song) => safeAudioUrl(song.audio_url));
    queueIsCatalog = source === "catalog";
    index = Math.max(0, Math.min(start, queue.length - 1));
    setCurrent(current(), { autoplay });
  }
  function playSong(song) {
    const found = catalog.findIndex((item) => String(item.id) === String(song?.id));
    if (found >= 0) {
      const freshUrl = safeAudioUrl(song?.audio_url);
      if (freshUrl) catalog[found].audio_url = freshUrl;
      setQueue(catalog, found, { autoplay: true, source: "catalog" });
      return;
    }
    setQueue([song], 0, { autoplay: true, source: "single" });
  }
  function step(amount) {
    if (queue.length < 2 && queueIsCatalog && catalog.length > 1) {
      const activeId = current()?.id ?? audio.dataset.currentSongId;
      queue = catalog.filter((song) => safeAudioUrl(song.audio_url));
      const activeIndex = queue.findIndex((song) => String(song.id) === String(activeId));
      index = activeIndex >= 0 ? activeIndex : Math.max(0, Math.min(index, queue.length - 1));
    }
    if (queue.length < 2) return;
    cancelTransition();
    index = (index + amount + queue.length) % queue.length;
    setCurrent(current(), { autoplay: true });
  }
  play.addEventListener("click", () => {
    if (audio.paused) {
      playCurrent().then(() => {
        if (transition && standby.paused) standby.play().catch(() => {
        });
      }).catch((error) => {
        status.textContent = error?.message || "N\xE3o foi poss\xEDvel iniciar a reprodu\xE7\xE3o. Tente novamente.";
      });
    } else {
      pauseCurrent();
    }
  });
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  mute.addEventListener("click", () => {
    isMuted = !isMuted;
    audio.muted = isMuted;
    standby.muted = isMuted;
    mute.textContent = isMuted ? "\u{1F507}" : "\u{1F50A}";
    mute.setAttribute("aria-label", isMuted ? "Ativar som" : "Silenciar");
  });
  function setFullscreen(enabled) {
    root.classList.toggle("ct-player-fullscreen", enabled);
    document.body.classList.toggle("ct-player-fullscreen-open", enabled);
    fullscreen.setAttribute("aria-pressed", String(enabled));
    fullscreen.setAttribute("aria-label", enabled ? "Recolher reprodutor" : "Expandir reprodutor");
    fullscreen.title = enabled ? "Recolher reprodutor e continuar navegando" : "Expandir reprodutor";
    fullscreen.textContent = enabled ? "\u2304" : "\u26F6";
  }
  fullscreen.addEventListener("click", () => setFullscreen(!root.classList.contains("ct-player-fullscreen")));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && root.classList.contains("ct-player-fullscreen")) setFullscreen(false);
  });
  function updateMediaPosition() {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const position = Math.min(audio.currentTime, audio.duration);
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate, position });
      } catch {
      }
    }
    if (nativeMediaSession && Date.now() - lastNativePositionAt >= 1e3) {
      lastNativePositionAt = Date.now();
      nativeCall(MediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate, position }));
    }
  }
  function configureMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const actions = [["play", () => playCurrent()], ["pause", () => pauseCurrent()], ["previoustrack", () => step(-1)], ["nexttrack", () => step(1)], ["seekbackward", (details) => {
      audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10));
    }], ["seekforward", (details) => {
      audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + (details.seekOffset || 10));
    }], ["seekto", (details) => {
      if (Number.isFinite(details.seekTime)) audio.currentTime = Math.max(0, Math.min(audio.duration || Infinity, details.seekTime));
    }]];
    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
      }
    }
  }
  for (const deck of [audio, standby]) deck.addEventListener("play", (event) => {
    if (event.currentTarget !== audio) return;
    if (current() && typeof onPlay === "function" && lastRecordedSongId !== current().id) {
      lastRecordedSongId = current().id;
      onPlay(current());
    }
    setNativeMetadata(current());
    nativeCall(configureNativeMediaSession());
    setNativeState("playing");
    persistPlayerState(true);
    shell.classList.add("is-playing");
    play.textContent = "\u2161";
    play.setAttribute("aria-label", "Pausar");
    status.textContent = "Tocando agora";
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = "playing";
        configureMediaSession();
        updateMediaPosition();
      } catch {
      }
    }
  });
  for (const deck of [audio, standby]) deck.addEventListener("pause", (event) => {
    if (event.currentTarget !== audio) return;
    if (programmaticPausePending) {
      programmaticPausePending = false;
      clearTimeout(programmaticPauseTimer);
      programmaticPauseTimer = 0;
      return;
    }
    if (pauseRequested) {
      pauseRequested = false;
      if (transition) standby.pause();
      setNativeState("paused");
      shell.classList.remove("is-playing");
      play.textContent = "\u25B6";
      play.setAttribute("aria-label", "Reproduzir");
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.playbackState = "paused";
        } catch {
        }
      }
      persistPlayerState(true);
      return;
    }
    if (transition) {
      transition.pauseHandoff = true;
      status.textContent = "Concluindo a Mixagem sem interromper a pr\xF3xima faixa\u2026";
      if (incomingHasAdvanced()) promoteStandby();
      else standby.play().catch(() => {
        status.textContent = "Aguardando a pr\xF3xima faixa retomar\u2026";
      });
      return;
    }
    setNativeState("paused");
    shell.classList.remove("is-playing");
    play.textContent = "\u25B6";
    play.setAttribute("aria-label", "Reproduzir");
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = "paused";
      } catch {
      }
    }
    persistPlayerState(true);
  });
  for (const deck of [audio, standby]) deck.addEventListener("ended", (event) => {
    if (event.currentTarget !== audio) return;
    if (transition && !transitionFailed) {
      transition.outgoingEnded = true;
      if (transition.armed) {
        if (tryPromoteAfterOutgoingEnded()) return;
        status.textContent = "Aguardando a pr\xF3xima faixa avan\xE7ar\u2026";
        return;
      }
      status.textContent = "Concluindo a entrada da pr\xF3xima faixa\u2026";
      return;
    }
    if (transition) {
      cancelTransition();
      audio.volume = 1;
    }
    setNativeState("none");
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = "none";
      } catch {
      }
    }
    if (queue.length > 1 || queueIsCatalog && catalog.length > 1) {
      step(1);
      return;
    }
    play.textContent = "\u21BB";
    status.textContent = "Faixa finalizada.";
  });
  for (const deck of [audio, standby]) deck.addEventListener("timeupdate", (event) => {
    if (event.currentTarget !== standby || !transition) return;
    if (transition.pauseHandoff && incomingHasAdvanced()) {
      promoteStandby();
      return;
    }
    if (transition.outgoingEnded) tryPromoteAfterOutgoingEnded();
  });
  const refreshedSongIds = /* @__PURE__ */ new Set();
  for (const deck of [audio, standby]) deck.addEventListener("error", async (event) => {
    if (event.currentTarget !== audio) {
      transitionFailed = true;
      return;
    }
    shell.classList.remove("is-playing");
    play.textContent = "\u25B6";
    play.setAttribute("aria-label", "Reproduzir");
    const song = current(), code = audio.error?.code || 0;
    if (song?.id && typeof onRefreshAudio === "function" && !refreshedSongIds.has(song.id)) {
      refreshedSongIds.add(song.id);
      status.textContent = "Conferindo o link seguro desta m\xFAsica\u2026";
      try {
        const freshUrl = safeAudioUrl(await onRefreshAudio(song));
        if (freshUrl) {
          song.audio_url = freshUrl;
          const catalogSong = catalog.find((item) => item.id === song.id);
          if (catalogSong) catalogSong.audio_url = freshUrl;
          pendingAudioUrl = freshUrl;
          audio.pause();
          audio.removeAttribute("src");
          delete audio.dataset.loadedUrl;
          audio.load();
          status.textContent = "Link atualizado. Toque em reproduzir para tentar novamente.";
          return;
        }
      } catch (refreshError) {
        console.warn("N\xE3o foi poss\xEDvel renovar o link da m\xFAsica.", refreshError);
      }
    }
    status.textContent = code === 3 || code === 4 ? "O arquivo chegou, mas o Android n\xE3o reconheceu a codifica\xE7\xE3o deste \xE1udio. \xC9 necess\xE1rio conferir o MP3 original." : code === 2 ? "A conex\xE3o foi interrompida ao carregar a m\xFAsica. Verifique a internet e toque em reproduzir novamente." : "N\xE3o foi poss\xEDvel carregar esta m\xFAsica. Tente novamente; se persistir, confira o arquivo original.";
  });
  for (const deck of [audio, standby]) deck.addEventListener("timeupdate", (event) => {
    if (event.currentTarget !== audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      if ((queue.length > 1 || queueIsCatalog && catalog.length > 1) && !transition && audio.duration - audio.currentTime <= CROSSFADE_SECONDS) beginTransition();
      if (transition && transitionFailed) {
        cancelTransition();
        audio.volume = 1;
      }
      if (transition?.armed) {
        const progress = Math.min(1, Math.max(0, (audio.currentTime - transition.start) / transition.length));
        audio.volume = isMuted ? 0 : 1 - progress;
        standby.volume = isMuted ? 0 : progress;
        if (progress >= 1 && incomingHasAdvanced()) {
          promoteStandby();
          return;
        }
      }
      range.value = String(Math.round(audio.currentTime / audio.duration * 1e3));
      elapsed.textContent = formatTime(audio.currentTime);
      duration.textContent = formatTime(audio.duration);
      persistPlayerState();
      updateMediaPosition();
    }
  });
  for (const deck of [audio, standby]) deck.addEventListener("loadedmetadata", (event) => {
    if (event.currentTarget === audio) {
      duration.textContent = formatTime(audio.duration);
      if (pendingRestorePosition > 0 && applyPendingRestorePosition()) status.textContent = "Faixa pronta \u2022 toque em reproduzir para continuar.";
      prepareStandby();
    }
  });
  range.addEventListener("input", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      cancelTransition();
      audio.volume = 1;
      audio.currentTime = Number(range.value) / 1e3 * audio.duration;
      pendingRestorePosition = 0;
      pendingRestoreDuration = audio.duration;
      persistPlayerState(true);
      prepareStandby();
    }
  });
  window.addEventListener("capital:play-song", (event) => {
    if (event.detail?.song) playSong(event.detail.song);
  });
  function setCatalog(items) {
    const previousNext = queue.length > 1 ? queue[(index + 1) % queue.length] : null;
    const previousNextId = String(previousNext?.id ?? "");
    const previousNextUrl = safeAudioUrl(previousNext?.audio_url);
    catalog = (items || []).filter((song) => safeAudioUrl(song.audio_url));
    catalogSelect.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = catalog.length ? "Escolha uma m\xFAsica publicada\u2026" : "Nenhuma m\xFAsica publicada no momento";
    catalogSelect.append(placeholder);
    for (const song of catalog) {
      const option = document.createElement("option");
      option.value = song.id;
      option.textContent = (song.title || "Faixa sem t\xEDtulo") + " \u2014 " + (song.artist_name || "Capital do Trem");
      catalogSelect.append(option);
    }
    if (queueIsCatalog && catalog.length) {
      const activeSong = current();
      const activeId = String(activeSong?.id ?? audio.dataset.currentSongId ?? "");
      const activeIndex = catalog.findIndex((song) => String(song.id) === activeId);
      if (activeIndex >= 0) {
        queue = catalog.slice();
        index = activeIndex;
      } else if (activeSong) {
        queue = [activeSong, ...catalog.filter((song) => String(song.id) !== String(activeSong.id))];
        index = 0;
      } else {
        queue = catalog.slice();
        index = 0;
      }
      const nextSong = queue.length > 1 ? queue[(index + 1) % queue.length] : null;
      const nextId = String(nextSong?.id ?? "");
      const nextUrl = safeAudioUrl(nextSong?.audio_url);
      const standbyMatches = Boolean(nextSong) && String(standby.dataset.songId ?? "") === nextId && safeAudioUrl(standby.dataset.loadedUrl) === nextUrl;
      const catalogNextChanged = previousNextId !== nextId || previousNextUrl !== nextUrl;
      if (transition && (catalogNextChanged || !standbyMatches)) {
        cancelTransition();
        prepareStandby();
      } else if (!transition && !standbyMatches) {
        cancelTransition();
        prepareStandby();
      }
    } else if (!queue.length && catalog.length) setQueue(catalog, 0, { source: "catalog" });
    restoreSavedPlayerState();
  }
  window.addEventListener("pagehide", () => persistPlayerState(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") persistPlayerState(true);
  });
  function setPlaylists(items) {
    playlists = items || [];
    if (!playlistSelect) return;
    playlistSelect.replaceChildren();
    if (!playlists.length) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = "Crie uma playlist na \xE1rea M\xFAsicas";
      playlistSelect.append(o);
      status.textContent = "Crie sua playlist na \xE1rea M\xFAsicas para ouvir aqui.";
      return;
    }
    const first = document.createElement("option");
    first.value = "";
    first.textContent = "Escolha sua playlist\u2026";
    playlistSelect.append(first);
    for (const item of playlists) {
      const o = document.createElement("option");
      o.value = item.id;
      o.textContent = item.name + " (" + (item.songs?.length || 0) + " faixas)";
      playlistSelect.append(o);
    }
  }
  catalogSelect.addEventListener("change", () => {
    const chosen = catalog.find((song) => song.id === catalogSelect.value);
    if (chosen) {
      const playable = catalog;
      const start = playable.findIndex((song) => song.id === chosen.id);
      setQueue(playable, start, { autoplay: true });
    }
  });
  if (playlistSelect) playlistSelect.addEventListener("change", () => {
    const selected = playlists.find((item) => item.id === playlistSelect.value);
    const songs = (selected?.songs || []).map((entry) => catalog.find((song) => song.id === entry.song_id)).filter(Boolean);
    setQueue(songs, 0, { source: "playlist" });
    status.textContent = songs.length ? "Playlist pronta \u2022 " + songs.length + " faixas." : "Esta playlist ainda n\xE3o tem faixas publicadas.";
  });
  return { setCatalog, setPlaylists, setQueue, playSong, getAudio: () => audio };
}
export {
  createCapitalMusicPlayer
};
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
