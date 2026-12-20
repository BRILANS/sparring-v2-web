// 생각 스파링 · 경기장(한 페이지) 공통 틀
// 왼쪽 내 코너, 가운데 VS 패널(점 AI), 오른쪽 종목 화면. 종목은 modes/*.js 에서 등록한다.
(function () {
  const { api, esc, toast, store } = SP;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  const $ = (s, r = document) => r.querySelector(s);

  const A = {
    st: null,            // /api/s/state
    lesson: null,        // 이번 차시 기록(/api/s/records 중 현재 차시)
    mode: null,
    modes: {},
    fig: null,
    level: 0,
    onTick: null,        // 타이핑 중 스크롤 맞추기
  };
  window.ARENA = A;

  const ORDER = [
    ['yellow', '옐로카드'],
    ['question', '질문 펀치'],
    ['sparring', '생각 스파링'],
    ['records', '내 기록'],
  ];

  // ---------- 종목 등록과 이동 ----------
  A.register = (name, def) => { A.modes[name] = def; };
  A.allowed = (name) => name === 'hub' || name === 'records' || (A.st && A.st.session.modes.includes(name));

  const intros = {
    yellow: ['수상한 말풍선에 카드를!', '옐로카드', '반칙을 찾아 내 말로 받아쳐요'],
    question: ['그걸 어떻게 알아?', '질문 펀치', '질문으로 AI의 허점을 찾아요'],
    sparring: ['내 근거는 얼마나 탄탄할까?', '생각 스파링', '근거를 들어 AI의 반론에 맞서요'],
  };

  function showIntro(view, name, start) {
    const [lead, title, description] = intros[name];
    view.innerHTML = `
      <button class="game-back" type="button">← 종목 고르기</button>
      <button class="game-start" type="button">
        <span class="game-lead">${lead}</span>
        <span class="game-title">${title}<i class="caret" aria-hidden="true"></i></span>
        <span class="game-description">${description}</span>
        <span class="game-touch">터치하면 시작</span>
      </button>`;
    $('.game-back', view).onclick = () => A.go('hub');
    const play = $('.game-start', view);
    play.onclick = async () => {
      if (!view.isConnected || switching || play.disabled) return;
      play.disabled = true;
      await A.band('FIGHT', 'READY', 'GO');
      if (!view.isConnected || switching) return;
      view.replaceChildren();
      start();
    };
    play.focus({ preventScroll: true });
  }

  let switching = false;
  A.go = async (name, { push = true, intro = false } = {}) => {
    if (!A.modes[name]) name = 'hub';
    if (!A.allowed(name)) { toast('지금은 열려 있지 않은 종목이에요.'); name = 'hub'; }
    if (switching) return;
    if (push && location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
    switching = true;
    $('#corner').classList.remove('open');
    const wrap = $('#stagewrap');
    const old = wrap.querySelector('.view');
    if (old) {
      old.classList.add('out');
      await wait(240);
      try { A.modes[A.mode]?.unmount?.(); } catch {}
      old.remove();
    }
    A.onTick = null;
    A.setExtra(null);
    A.mode = name;
    if (A.records) A.lesson = A.pick(name);
    $('#vs').dataset.mode = name;
    const view = document.createElement('section');
    view.className = 'view in';
    view.dataset.mode = name;
    wrap.appendChild(view);
    renderCorner();
    const def = A.modes[name];
    A.fig && A.fig.look(name === 'records' ? 'left' : 'right', 1400);
    switching = false;
    const start = async () => {
      A.setTop(def.top ? def.top() : { k: '', big: '' }, true);
      try { await def.mount(view); } catch (e) { toast(e.message || '문제가 생겼어요.', 6000); }
    };
    if (intro && Object.hasOwn(intros, name)) {
      A.setTop({ k: `${A.st.session.lessonNo}차시`, big: 'READY' }, true);
      showIntro(view, name, start);
      return;
    }
    await start();
  };
  window.addEventListener('hashchange', () => {
    const name = location.hash.slice(1) || 'hub';
    if (name !== A.mode && !$('#view-arena').classList.contains('hidden')) A.go(name, { push: false });
  });

  // 종목 화면의 기본 틀
  A.frame = (view, { kicker, title, foot = true }) => {
    view.innerHTML = `
      <div class="panel-head">
        <button class="btn small menu-toggle" type="button" aria-label="목차 열기">☰</button>
        <div class="grow"><div class="kicker">${kicker}</div><h1>${title}</h1></div>
      </div>
      <div class="panel-body"></div>
      ${foot ? '<div class="panel-foot"></div>' : ''}`;
    view.querySelector('.menu-toggle').onclick = () => { $('#corner').classList.add('open'); $('#close-corner').focus(); };
    view.querySelector('.menu-toggle').setAttribute('aria-label', A.mode === 'hub' ? '선수 정보 열기' : '목차 열기');
    if (A.mode === 'hub') renderCorner();
    return { head: view.querySelector('.panel-head'), body: view.querySelector('.panel-body'), foot: view.querySelector('.panel-foot') };
  };

  // ---------- 가운데 VS 패널 ----------
  A.setTop = ({ k = '', big = '', sub = '', html = '' }, slam = false) => {
    const el = $('#vs-top');
    el.innerHTML = html || `${k ? `<div class="k">${esc(k)}</div>` : ''}<div class="big">${esc(big)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
    if (slam && !reduce) { el.classList.remove('slam'); void el.offsetWidth; el.classList.add('slam'); }
  };
  A.setLevel = (n, { fx = true } = {}) => {
    n = Math.max(0, Math.min(5, n | 0));
    const up = n > A.level;
    A.level = n;
    A.fig && A.fig.setLevel(n);
    const m = $('#vs-meter');
    m.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    m.setAttribute('aria-label', `AI 흔들림 5칸 중 ${n}칸`);
    const vs = $('#vs');
    vs.classList.toggle('maxed', n === 5);
    vs.querySelector('.bottom .k').textContent = `AI 흔들림`;
    vs.querySelector('.reaction').textContent = ['준비 완료', '움찔!', '땀이 송골송골', '잠깐, 다시 생각할게', '말문이 막혔어', 'MAX! 흔들림 최고'][n];
    if (up && fx) A.shock();
    return up;
  };
  A.shock = () => {
    if (reduce) return;
    const vs = $('#vs');
    const s = document.createElement('div');
    s.className = 'shock';
    vs.appendChild(s);
    vs.classList.remove('shake'); void vs.offsetWidth; vs.classList.add('shake');
    setTimeout(() => s.remove(), 750);
  };
  A.punch = () => {
    if (reduce) return;
    const vs = $('#vs');
    vs.classList.remove('punch'); void vs.offsetWidth; vs.classList.add('punch');
  };
  // 화면을 가로지르는 띠. 띠가 화면을 덮는 순간에 끝나는 약속을 돌려준다.
  A.band = (big, left = 'NEXT', right = 'FIGHT') => {
    if (reduce) return Promise.resolve();
    const b = document.createElement('div');
    b.className = 'band';
    b.innerHTML = `<span>${esc(left)}</span><b>${esc(big)}</b><span>${esc(right)}</span>`;
    $('#view-arena').appendChild(b);
    void b.offsetWidth;
    b.classList.add('go');
    setTimeout(() => b.remove(), 1300);
    return wait(420);
  };

  // ---------- AI 말 타이핑 ----------
  // els: [{ el, text }] 순서대로 친다. 말풍선을 누르면 그 말은 바로 다 보인다.
  A.typeAll = async (items, { cps = 35 } = {}) => {
    for (const it of items) await typeOne(it.el, it.text, cps);
  };
  function typeOne(el, text, cps) {
    return new Promise((resolve) => {
      text = String(text || '');
      if (reduce || !text || !el) { if (el) el.textContent = text; resolve(); return; }
      const bubble = el.closest('.b') || el;
      el.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
      let done = false, iv = 0, pre = 0;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(pre); clearInterval(iv);
        el.textContent = text;
        bubble.classList.remove('tap');
        A.onTick && A.onTick();
        resolve();
      };
      bubble.classList.add('tap');
      bubble.addEventListener('click', finish, { once: true });
      A.fig && A.fig.look('right', 1500);
      pre = setTimeout(() => {
        const node = document.createTextNode('');
        const caret = document.createElement('span');
        caret.className = 'typing-caret';
        el.innerHTML = '';
        el.append(node, caret);
        let i = 0;
        const per = Math.max(1, Math.round(cps / 30));
        iv = setInterval(() => {
          i += per;
          node.textContent = text.slice(0, i);
          A.onTick && A.onTick();
          if (i >= text.length) finish();
        }, 1000 / 30);
      }, 380);
    });
  }

  // ---------- 왼쪽 내 코너 ----------
  A.setExtra = (html) => {
    const box = $('#corner-extra');
    if (html === null || html === undefined) { box.innerHTML = stancePin(); return box; }
    if (typeof html === 'string') box.innerHTML = html;
    else { box.innerHTML = ''; box.appendChild(html); }
    return box;
  };
  function stancePin() {
    const rounds = A.lesson?.sparring || [];
    const last = rounds[rounds.length - 1];
    if (!last) return '';
    const POS = { agree: '찬성', disagree: '반대', conditional: '조건부' };
    return `<div class="pin"><div class="k">지금 내 입장</div><b>${POS[last.position] || ''} · ${esc(last.stance)}</b>
      <p>${last.reasons.map((r, i) => `${'①②③'[i]} ${esc(r)}`).join('<br>')}</p></div>`;
  }
  A.stancePin = (position, stance, reasons) => {
    const POS = { agree: '찬성', disagree: '반대', conditional: '조건부' };
    if (!stance && !reasons.some(Boolean)) return A.setExtra('');
    return A.setExtra(`<div class="pin"><div class="k">지금 내 입장</div><b>${POS[position] || '입장 고르는 중'} · ${esc(stance || '…')}</b>
      <p>${reasons.filter(Boolean).map((r, i) => `${'①②③'[i]} ${esc(r)}`).join('<br>')}</p></div>`);
  };

  // 한 차시 코드에 종목이 여러 개 묶여 있다. 지금 종목의 기록을 고르고, 없으면 차시의 첫 기록을 쓴다.
  A.pick = (m) =>
    A.records.find((l) => l.current && l.mode === m) ||
    A.records.find((l) => l.current && A.st.session.modes.includes(l.mode)) ||
    A.records.find((l) => l.current);
  A.doneMap = () => Object.fromEntries(A.records.filter((l) => l.current).map((l) => [l.mode, l.done]));
  const doneMap=A.doneMap;
  function todayLines(){
    if(A.mode==='hub'&&A.records){
      // 종목 고르기에서는 이 차시의 켜진 종목을 모두 요약한다.
      const out=[];
      for(const l of A.records.filter(x=>x.current&&A.st.session.modes.includes(x.mode)))out.push(...linesOf(l));
      return out;
    }
    return linesOf(A.lesson);
  }
  function linesOf(l){
    if(!l)return [];
    if(l.mode==='yellow')return [['옐로카드',l.flags.length+'장 제출'],...(l.done?[['맞힌 카드',l.flags.filter(f=>f.result==='맞힘').length+'장']]:[])];
    if(l.mode==='question')return [['질문',l.turns.length+'번'],['찾은 허점',l.count+'곳']];
    if(l.mode==='sparring')return [['생각 스파링',l.sparring.length+'라운드']];
    return [['내 기록','개요 돌아보기']];
  }
  function renderCorner() {
    const st = A.st;
    if (!st) return;
    $('#who').innerHTML = `<span>${st.session.lessonNo}차시 · 학번 ${st.seat}</span><span>AI 사용 <b id="used">${st.used}</b>/${st.limit}</span>`;
    const dm = doneMap();
    const hub = A.mode === 'hub';
    $('#toc-title').classList.toggle('hidden', hub);
    $('#corner').classList.toggle('home', hub);
    $('#player').classList.toggle('hidden', !hub);
    const games = ORDER.filter(([k]) => k !== 'records' && A.allowed(k));
    const cleared = games.filter(([k]) => dm[k]).length;
    $('#player').innerHTML = hub ? `
      <div class="player-no">학번 <b style="font-size:32px">${st.seat}</b></div>
      <div class="progress-title">종목 완료 <b>${cleared} / ${games.length}</b></div>
      <div class="progress-track">${games.map(([k,name]) => `<i class="${dm[k] ? 'filled' : ''}" title="${name}"></i>`).join('')}</div>
      <p>${!games.length ? '기록을 보며 개요를 정리해요.' : cleared === games.length ? '오늘의 모든 종목 완료!' : cleared ? '다음 종목에 도전해 보세요.' : '첫 종목을 골라 보세요.'}</p>` : '';
    $('#toc').innerHTML = hub ? '' : [['hub','종목 고르기'], ...ORDER].map(([k, name]) => {
      const locked = !A.allowed(k);
      const on = A.mode === k;
      const mark = on ? '▶' : dm[k] ? '✓' : locked ? '×' : '·';
      return `<button type="button" data-k="${k}" class="${on ? 'on' : ''} ${dm[k] ? 'done' : ''} ${locked ? 'locked' : ''}" ${locked ? 'aria-disabled="true"' : ''}><span class="m">${mark}</span>${name}</button>`;
    }).join('');
    $('#toc').querySelectorAll('button').forEach((b) => (b.onclick = () => {
      if (b.dataset.k === A.mode) { $('#corner').classList.remove('open'); return; }
      if (b.classList.contains('locked')) { toast('선생님이 아직 열지 않은 종목이에요.'); return; }
      A.go(b.dataset.k, { intro: true });
    }));
    const badge = $('.view[data-mode="hub"] .menu-toggle');
    if (badge) badge.textContent = `선수 ${cleared}/${games.length}`;
    const lines = todayLines();
    $('#today').innerHTML = lines.length
      ? lines.map(([a, b]) => `<div><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('')
      : '<div class="empty">아직 기록이 없어요.</div>';
  }
  A.renderCorner = renderCorner;

  // 상태와 오늘 기록을 다시 읽는다
  A.apply = st => {
    A.st=st; A.records=st.lessons; A.lesson=A.pick(A.mode);
    renderCorner(); A.setExtra(null); A.setLevel(A.lesson.level);
    return st;
  };
  A.refresh=async()=>A.apply(await api('/api/s/state'));
  A.bumpUsed = () => { if (A.st) A.st.used += 1; const u = $('#used'); if (u) u.textContent = A.st ? A.st.used : Number(u.textContent) + 1; };

  // ---------- 입장 → 규칙 → 경기장 ----------
  A.enterArena = async () => {
    ['join', 'promise'].forEach((v) => $(`#view-${v}`).classList.add('hidden'));
    $('#view-arena').classList.remove('hidden');
    if (!A.fig) A.fig = DOTS.Figure($('#vs-fig'), { spacing: 5, fit: 'center', view: { x: 70, y: 20, w: 300, h: 380 } });
    await A.refresh();

    await A.beforeArena();
    // 한 차시에 종목이 여러 개라 입장하면 종목 고르기부터 보여 준다(주소에 종목이 있으면 그 종목).
    A.go(location.hash.slice(1) || 'hub', { push: true });
  };
  const closeCorner = () => {
    $('#corner').classList.remove('open');
    $('.menu-toggle')?.focus();
  };
  $('#close-corner').onclick = closeCorner;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('#corner').classList.contains('open')) closeCorner();
  });
  $('#leave').onclick = () => {
    if (!confirm('나갈까요? 다시 들어올 때 코드와 학번을 입력해요.')) return;
    store.del('v2_token');
    location.hash = '';
    location.reload();
  };
  document.addEventListener('click', (e) => {
    const c = $('#corner');
    if (c.classList.contains('open') && !c.contains(e.target) && !e.target.closest('.menu-toggle')) c.classList.remove('open');
  });
})();
