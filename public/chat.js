let owner;
let turns = [];
export function resetChat() {
  owner = undefined;
  turns = [];
}

const starters = [
  ['activity', 'Latihan pemula', 'Bagaimana memulai latihan gym untuk pemula?'],
  ['calendar', 'Jadwal latihan', 'Buatkan jadwal latihan 3 hari seminggu.'],
  ['qr', 'Cara check-in', 'Bagaimana cara check-in pakai QR?'],
  ['card', 'Masa aktif paket', 'Kapan membership saya berakhir?']
];

export function mountChat(widget, { api, ico, user, showMembership }) {
  if (owner !== user.id) resetChat();
  owner = user.id;
  const life = new AbortController();
  const { signal } = life;
  let checking = false;
  let active = false;
  let busy = false;
  let pending;
  let timer;
  widget.innerHTML = `
    <button type="button" class="chat-launch" popovertarget="ayo-chat" aria-label="Buka Ayo AI" aria-haspopup="dialog" title="Tanya Ayo AI">
      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
        <path fill="currentColor" fill-rule="evenodd" d="M16 3C8 3 2 8.3 2 15.5c0 3.2 1.25 6 3.5 8.2L4 29.5l7-2.2c1.55.5 3.2.7 5 .7 8 0 14-5.3 14-12.5S24 3 16 3Zm0 4.3c-1.2 5.3-2.9 7-8.2 8.2 5.3 1.2 7 2.9 8.2 8.2 1.2-5.3 2.9-7 8.2-8.2-5.3-1.2-7-2.9-8.2-8.2Z"/>
      </svg>
    </button>
    <section id="ayo-chat" class="chat-panel" popover="auto" role="dialog" aria-labelledby="chat-title">
      <header class="chat-header">
        <span aria-hidden="true">${ico('spark')}</span>
        <strong id="chat-title">Ayo AI</strong>
        <button type="button" popovertarget="ayo-chat" popovertargetaction="hide" aria-label="Tutup Ayo AI" autofocus>${ico('x')}</button>
      </header>
      <div class="chat-page"></div>
    </section>`;
  const panel = widget.querySelector('.chat-panel');
  const root = widget.querySelector('.chat-page');
  root.innerHTML = '<p class="chat-notice" role="status">Memeriksa membership…</p>';

  function notice(failed) {
    active = false;
    pending?.abort();
    if (!failed) turns = [];
    root.innerHTML = `
      <section class="chat-notice">
        <div class="chat-orb">${ico(failed ? 'alert' : 'lock')}</div>
        <h3>${failed ? 'Status belum bisa diperiksa' : 'Ayo AI untuk member aktif'}</h3>
        <p>${failed ? 'Periksa koneksi internetmu, lalu coba lagi.' : 'Chat terbuka saat periode membership dimulai dan pembayaran sudah dikonfirmasi admin. Sudah membayar? Cek kembali statusmu.'}</p>
        ${failed ? '' : '<button class="btn btn-primary" type="button">Lihat membership</button>'}
        <button type="button" class="btn btn-outline">Cek ulang</button>
      </section>`;
    root.querySelector('.btn-primary')?.addEventListener('click', showMembership);
    root.querySelector('.btn-outline').onclick = checkAccess;
  }

  async function checkAccess() {
    if (checking || signal.aborted || !panel.matches(':popover-open')) return;
    checking = true;
    try {
      const { data } = await api('/chat/access', { signal, cache: 'no-store' });
      if (signal.aborted) return;
      if (!data.active) {
        if (active || !root.querySelector('.btn-primary')) notice(false);
      } else if (!active) {
        active = true;
        conversation();
      }
    } catch {
      if (!signal.aborted && !active) notice(true);
    } finally { checking = false; }
  }

  function conversation() {
    root.innerHTML = `
      <section class="chat-body" aria-label="Percakapan Ayo AI">
        <div class="chat-tools">
          <span>Ayo AI</span>
          <button type="button" class="chat-clear">Chat baru</button>
        </div>
        <div class="chat-scroll">
          <div class="chat-intro">
            <h3>Mau bahas apa hari ini?</h3>
            <p>Tanya seputar latihan atau cara pakai AyoFitness.</p>
            <div class="chat-starters">
              ${starters.map(([icon, label]) => `<button type="button">${ico(icon)}${label}</button>`).join('')}
            </div>
          </div>
          <div class="chat-log" role="log" aria-label="Pesan" aria-live="polite"></div>
        </div>
        <div class="chat-bottom">
          <form class="chat-compose">
            <textarea rows="1" maxlength="800" placeholder="Tanya Ayo AI…" aria-label="Pesan untuk Ayo AI" required></textarea>
            <button type="submit" disabled aria-label="Kirim pesan">${ico('arrowLeft')}</button>
          </form>
          <p class="chat-hint"></p>
        </div>
      </section>`;
    const scroll = root.querySelector('.chat-scroll');
    const intro = root.querySelector('.chat-intro');
    const log = root.querySelector('.chat-log');
    const form = root.querySelector('form');
    const input = form.querySelector('textarea');
    const send = form.querySelector('button');
    const clear = root.querySelector('.chat-clear');
    const chips = root.querySelectorAll('.chat-starters button');
    root.querySelector('.chat-hint').textContent = 'Pesan dan hingga 3 balasan sebelumnya bisa dikirim ke Ayo AI. Hindari data pribadi.';

    function bubble(kind, text, source) {
      const item = document.createElement('div');
      item.className = 'chat-message chat-' + kind;
      if (source) {
        const label = document.createElement('small');
        label.textContent = source === 'gemini' ? 'Ayo AI' : 'Ayo AI · Panduan lokal';
        item.append(label);
      }
      item.append(document.createTextNode(text));
      log.append(item);
      scroll.scrollTop = scroll.scrollHeight;
      return item;
    }

    function resize() {
      input.style.height = 'auto';
      input.style.height = input.scrollHeight + 'px';
      send.disabled = busy || !input.value.trim();
    }
    function showIntro(visible) {
      intro.hidden = !visible;
      clear.hidden = visible;
    }
    showIntro(!turns.length);
    for (const turn of turns) {
      bubble('question', turn.question);
      bubble('reply', turn.answer, turn.mode);
    }
    clear.onclick = () => {
      turns = [];
      log.replaceChildren();
      input.value = '';
      resize();
      showIntro(true);
      if (matchMedia('(pointer: fine)').matches) input.focus();
    };
    input.oninput = resize;
    input.onkeydown = event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    chips.forEach((btn, index) => {
      btn.onclick = () => {
        input.value = starters[index][2];
        form.requestSubmit();
      };
    });
    form.onsubmit = async event => {
      event.preventDefault();
      const message = input.value.trim();
      if (!message || busy || !active) return;
      busy = true;
      clear.disabled = true;
      showIntro(false);
      input.value = '';
      resize();
      const question = bubble('question', message);
      const wait = bubble('waiting', 'Menyiapkan jawaban…');
      pending = new AbortController();
      // Keep local account answers out of the provider's conversation context.
      const history = turns.slice(-3).filter(turn => turn.mode === 'gemini')
        .map(({ question, answer }) => ({ question, answer }));
      try {
        const { data } = await api('/chat', {
          method: 'POST', signal: pending.signal, body: { message, history }
        });
        if (signal.aborted || !form.isConnected) return;
        wait.remove();
        turns.push({ question: message, answer: data.answer, mode: data.mode });
        if (turns.length > 40) {
          turns.shift();
          log.firstChild.remove();
          log.firstChild.remove();
        }
        bubble('reply', data.answer, data.mode);
      } catch (error) {
        if (signal.aborted || !form.isConnected) return;
        if (error.status === 403) return notice(false);
        wait.remove();
        question.remove();
        if (!input.value) input.value = message;
        bubble('error', error.status === 429 ? 'Terlalu banyak pesan. Coba lagi sebentar.' : 'Pesan gagal dikirim. Periksa koneksi lalu kirim ulang.');
      } finally {
        busy = false;
        pending = null;
        clear.disabled = false;
        resize();
      }
    };
  }

  function refresh() {
    if (!document.hidden) checkAccess();
  }
  function resizeViewport() {
    if (!panel.matches(':popover-open')) return;
    const height = window.visualViewport?.height || innerHeight;
    const scroll = root.querySelector('.chat-scroll');
    const atEnd = scroll && scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 36;
    panel.classList.toggle('chat-keyboard', innerHeight - height > 120);
    panel.style.setProperty('--chat-height', height + 'px');
    panel.style.setProperty('--chat-offset', (window.visualViewport?.offsetTop || 0) + 'px');
    if (atEnd) scroll.scrollTop = scroll.scrollHeight;
  }
  panel.addEventListener('toggle', () => {
    clearInterval(timer);
    if (!panel.matches(':popover-open')) return;
    resizeViewport();
    const scroll = root.querySelector('.chat-scroll');
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
    checkAccess();
    timer = setInterval(refresh, 30000);
  }, { signal });
  window.visualViewport?.addEventListener('resize', resizeViewport, { signal });
  window.visualViewport?.addEventListener('scroll', resizeViewport, { signal });
  document.addEventListener('visibilitychange', refresh, { signal });
  return () => {
    clearInterval(timer);
    life.abort();
    pending?.abort();
  };
}
