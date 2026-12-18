const readline = require('readline');
const qrcode = require('qrcode-terminal');

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.once('close', () => resolve(''));
    rl.question(q, (answer) => { resolve(answer.trim()); rl.close(); });
  });
}

// Un único socket activo y un único temporizador de reconexión.
function createConnection({ baileys, authDir, logger, handle, onOpen = () => {}, onTerminal = () => {},
  retryDelay = (attempt) => Math.min(60000, 1000 * 2 ** Math.min(attempt, 6)) + Math.floor(Math.random() * 500),
  log = console.log, getNumber = ask }) {
  let socket = null;
  let current = null;
  let connecting = null;
  let retry = null;
  let stopped = false;
  let attempt = 0;
  let saves = Promise.resolve();
  let detach = () => {};
  let savedNumber = '';
  let useQr = false;
  let version;

  function schedule() {
    if (stopped || retry) return;
    const delay = retryDelay(attempt++);
    log(`🔄 Reconectando en ${Math.ceil(delay / 1000)} s…`);
    retry = setTimeout(() => { retry = null; start(); }, delay);
  }

  async function connect() {
    await saves;
    const { state, saveCreds } = await baileys.useMultiFileAuthState(authDir);
    const loggedIn = Boolean(state.creds.registered || state.creds.me?.id);
    let pairNumber = '';
    if (!loggedIn && !useQr) {
      if (!process.stdin.isTTY && !process.env.BOT_NUMBER && !savedNumber) {
        log('⚠️ El bot no está vinculado. Abre vincular.bat o usa el QR.');
        useQr = true;
      } else {
        pairNumber = savedNumber || (process.env.BOT_NUMBER || await getNumber(
          '\n📱 Número del WhatsApp del bot con código de país (deja vacío para usar QR): '
        )).replace(/\D/g, '');
        savedNumber = pairNumber;
        useQr = !pairNumber;
      }
    }
    if (version === undefined) {
      // Si GitHub no responde, Baileys puede usar la versión incluida en la librería.
      let timer;
      try {
        const result = await Promise.race([
          baileys.fetchLatestBaileysVersion(),
          new Promise((resolve) => { timer = setTimeout(resolve, 10000); }),
        ]);
        version = result?.version || null;
      } catch { version = null; } finally { clearTimeout(timer); }
    }
    if (stopped) return;
    const sock = baileys.makeWASocket({
      ...(version ? { version } : {}),
      auth: state, logger, browser: baileys.Browsers.ubuntu('Chrome'),
      syncFullHistory: false,
    });
    socket = sock;
    let openedAt = null;
    let pairingRequested = false;

    function credentials() {
      saves = saves.then(() => saveCreds()).catch((e) => {
        log(`⚠️ No pude guardar las credenciales: ${e.code || 'error'}`);
      });
    }

    async function requestCode(qr) {
      pairingRequested = true;
      try {
        const code = await sock.requestPairingCode(pairNumber);
        if (socket !== sock) return;
        log(`\n🔑 Tu código: ${code.match(/.{1,4}/g).join('-')}`);
        log('En WhatsApp: Dispositivos vinculados > Vincular dispositivo > Vincular con número de teléfono.');
      } catch {
        if (socket !== sock) return;
        useQr = true;
        pairingRequested = false;
        log('⚠️ No pude pedir el código. Escanea este QR para vincular:');
        qrcode.generate(qr, { small: true });
      }
    }

    function update({ connection, lastDisconnect, qr }) {
      if (socket !== sock || stopped) return;
      if (connection === 'open') {
        if (current === sock) return;
        openedAt = Date.now();
        current = sock;
        onOpen();
        log('✅ Bot conectado. En un chat privado escribe ".akx on" para activarlo.');
      } else if (connection === 'close') {
        current = socket = null;
        detach();
        if (openedAt !== null && Date.now() - openedAt >= 60000) attempt = 0;
        const code = lastDisconnect?.error?.output?.statusCode ?? lastDisconnect?.error?.statusCode;
        const reasons = baileys.DisconnectReason;
        if (code !== undefined && [reasons.loggedOut, reasons.connectionReplaced,
          reasons.forbidden, reasons.badSession, reasons.multideviceMismatch].includes(code)) {
          stopped = true;
          log('❌ Sesión cerrada o reemplazada. Revisa la vinculación antes de volver a iniciar.');
          onTerminal();
        } else {
          schedule();
        }
      } else if (qr && pairNumber && !pairingRequested && !useQr) {
        requestCode(qr);
      } else if (qr && !pairingRequested) {
        log('Escanea este QR en WhatsApp > Dispositivos vinculados > Vincular dispositivo:');
        qrcode.generate(qr, { small: true });
      }
    }

    async function messages({ messages, type }) {
      if (type !== 'notify' || socket !== sock || stopped) return;
      for (const msg of messages) {
        if (socket !== sock || stopped) break;
        try { await handle(sock, msg); } catch (e) { log(`Error: ${e.message}`); }
      }
    }
    const listeners = [['creds.update', credentials], ['connection.update', update], ['messages.upsert', messages]];
    detach = () => { for (const [event, fn] of listeners) sock.ev.off(event, fn); };
    for (const [event, fn] of listeners) sock.ev.on(event, fn);
  }

  function start() {
    if (stopped || socket || retry) return connecting || Promise.resolve();
    if (connecting) return connecting;
    connecting = connect().catch((e) => {
      log(`⚠️ No pude conectar: ${e.message}`);
      schedule();
    }).finally(() => { connecting = null; });
    return connecting;
  }

  async function stop() {
    stopped = true;
    clearTimeout(retry);
    retry = null;
    const sock = socket;
    current = socket = null;
    detach();
    await sock?.end?.(undefined);
    await connecting;
    await saves;
  }

  return { start, stop, getSocket: () => current };
}

module.exports = { createConnection };
