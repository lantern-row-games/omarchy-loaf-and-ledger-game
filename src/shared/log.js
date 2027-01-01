const VERSION = '@version'; // the build puts the one from package.json here

// ---- What happened -------------------------------------------------------------------------------
// Kept in memory, with the last part saved for the next start, so a bug report has something to go on. Nothing
// is sent anywhere: the player can read it, and save it as a file, from the options.
const _book = logbook(() => performance.now(), 300);
const log = (level, event, data) => _book.add(level, event, data);
function _keepLog() {
  if (!FIXED_SEED) saved.set('log', _book.lines().slice(-100));
}

addEventListener('error', event => {
  log('error', event.message, { stack: event.error?.stack?.split('\n').slice(0, 4) });
  _keepLog();
});

addEventListener('unhandledrejection', event => {
  log('error', 'promise', {
    reason: String(event.reason?.stack ?? event.reason)
      .split('\n')
      .slice(0, 4),
  });
  _keepLog();
});

addEventListener('pagehide', () => _keepLog());
