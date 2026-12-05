(function (global) {
  'use strict';
  var CSLab = global.CSLab;
  if (!CSLab) return;
  var delays = { slow: 3000, normal: 1500, fast: 600 };

  CSLab.createTimelinePlayer = function (hooks) {
    hooks = hooks || {};
    var tape = null;
    var cursor = -1;
    var running = false;
    var destroyed = false;
    var timer = null;
    var mode = CSLab.state.playMode;
    var speed = CSLab.state.speed;
    function total() { return tape ? tape.frames.length : 0; }
    function emit() { CSLab.controllerStateChanged(player); }
    function show() {
      if (cursor >= 0 && hooks.onFrame) hooks.onFrame(tape.frames[cursor], cursor, tape);
    }
    function stop() {
      clearTimeout(timer);
      timer = null;
      running = false;
    }
    function schedule() {
      clearTimeout(timer);
      if (!running || cursor >= total() - 1) {
        stop();
        return;
      }
      timer = setTimeout(function () {
        cursor += 1;
        show();
        schedule();
        emit();
      }, delays[speed]);
    }
    var player = {
      loadTape: function (value) {
        if (destroyed) return;
        stop();
        tape = value && Array.isArray(value.frames) ? value : null;
        cursor = total() ? 0 : -1;
        show();
        emit();
      },
      play: function () {
        if (destroyed || !total() || mode !== 'auto' || running) return;
        if (cursor === total() - 1 && total() > 1) {
          cursor = 0;
          show();
        }
        running = true;
        schedule();
        emit();
      },
      pause: function () { stop(); emit(); },
      setMode: function (value) {
        if (destroyed || !['auto', 'step'].includes(value) || mode === value) return;
        mode = value;
        if (mode === 'step') stop();
        else if (cursor < total() - 1) {
          running = true;
          schedule();
        }
        emit();
      },
      setSpeed: function (value) {
        if (destroyed || !Object.hasOwn(delays, value)) return;
        speed = value;
        if (running) schedule();
        emit();
      },
      stepPrev: function () { return cursor > 0 && player.seekTo(cursor - 1); },
      stepNext: function () { return cursor < total() - 1 && player.seekTo(cursor + 1); },
      seekTo: function (index) {
        if (destroyed || !total() || typeof index !== 'number' || Number.isNaN(index)) return false;
        stop();
        cursor = Math.max(0, Math.min(total() - 1, Math.trunc(index)));
        show();
        emit();
        return true;
      },
      reset: function () {
        if (!player.seekTo(0)) return;
        if (hooks.onReset) hooks.onReset();
      },
      getState: function () {
        return {
          playMode: mode, speed: speed, running: running, canSeek: true,
          canPrev: cursor > 0, canNext: cursor < total() - 1, cursor: cursor, total: total(),
          waitingNext: mode === 'step' && cursor < total() - 1, truncated: Boolean(tape && tape.truncated)
        };
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        stop();
        tape = null;
        cursor = -1;
        CSLab.releaseActiveController(player);
      }
    };
    CSLab.setActiveController(player);
    return player;
  };
})(window);
