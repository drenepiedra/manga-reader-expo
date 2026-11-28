// Minimal event emitter to keep the pure-JS unrar port working in React Native
// and the browser without Node's `events`/`util` modules.

function RarEventMgr() {
  this.TYPES = {
    START: 'start',
    PROGRESS: 'progress',
    EXTRACT: 'extract',
    FINISH: 'finish',
    INFO: 'info',
    ERROR: 'error',
  };

  this._listeners = {};
}

RarEventMgr.prototype.on = function (type, fn) {
  if (!this._listeners[type]) this._listeners[type] = [];
  this._listeners[type].push(fn);
  return this;
};

RarEventMgr.prototype.emit = function (type, ...args) {
  const list = this._listeners[type];
  if (!list) return false;
  for (const fn of list) {
    try {
      fn(...args);
    } catch (e) {
      // Un fallo en un listener no debe romper la extracción.
    }
  }
  return true;
};

RarEventMgr.prototype.emitStart = function () {
  this.emit(this.TYPES.START);
};

RarEventMgr.prototype.emitProgress = function (data) {
  this.emit(this.TYPES.PROGRESS, data);
};

RarEventMgr.prototype.emitExtract = function (file) {
  this.emit(this.TYPES.EXTRACT, file);
};

RarEventMgr.prototype.emitFinish = function (fileList) {
  this.emit(this.TYPES.FINISH, fileList);
};

RarEventMgr.prototype.emitInfo = function (...args) {
  this.emit(this.TYPES.INFO, ...args);
};

RarEventMgr.prototype.emitError = function (err) {
  this.emit(this.TYPES.ERROR, err);
};

// El código original llamaba a `RarEventMgr.error(...)` en algunos sitios.
RarEventMgr.prototype.error = function (err) {
  this.emit(this.TYPES.ERROR, err);
};

module.exports = new RarEventMgr();
