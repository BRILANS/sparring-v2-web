(() => {
  const A = ARENA,
    C = CARDS,
    { api, toast, esc: E, noPaste } = SP,
    $ = (s, r = document) => r.querySelector(s);
  const label = (k) => C.fouls[k]?.[0] || '없음';
  const opts = (obj, selected) =>
    Object.entries(obj)
      .map(([k, v]) => `<option value="${E(k)}" ${selected === k ? 'selected' : ''}>${E(v)}</option>`)
      .join('');
  const choose = (key, o, v) => `<select class="field" name="${key}">${opts(o, v)}</select>`;
  const field = (key, title, min = 1, val = '') =>
    `<label class="line">${E(title)}<textarea name="${key}" class="field" rows="2" maxlength="600" minlength="${min}" ${min ? 'required' : ''} placeholder="${min > 1 ? min + '자 이상' : '직접 적어 보세요'}">${E(val)}</textarea></label>`;
  function wireCounts(form) {
    const fields = form.querySelectorAll('textarea[name^="why"],textarea[name^="block"]');
    const total = document.createElement('output');
    if (form.querySelector('[data-n]')) {
      total.className = 'note-total';
      form.querySelector('[value=practice]').before(total);
    }
    function updateTotal() {
      let count = 0;
      for (const box of fields) if (box.closest('details[open]')) count += box.value.trim().length;
      total.textContent = '펼친 노트 합계　' + count + ' / 600자 이내';
      total.classList.toggle('over', count > 600);
    }
    for (const box of fields) {
      const counter = document.createElement('span');
      counter.className = 'writing-count';
      counter.id = 'count-' + box.name;
      box.setAttribute('aria-describedby', counter.id);
      box.before(counter);
      const update = () => {
        const n = box.value.trim().length;
        const ready = n >= box.minLength;
        counter.textContent = (ready ? '✓ ' : '') + n + ' / ' + box.minLength + '자 이상';
        counter.classList.toggle('ready', ready);
        updateTotal();
      };
      box.addEventListener('input', update);
      box.closest('details').addEventListener('toggle', updateTotal);
      update();
    }
  }
  const btn = (action, text) =>
    `<button class="btn primary" type="submit" value="${action}">${text}</button>`;
  const ai = (tag, text, extra = '') =>
    `<article class="say"><b>AI · ${E(tag)}</b><div>${E(text)}</div>${extra}</article>`;
  const me = (tag, text) => `<article class="say mine"><b>${E(tag)}</b><div>${E(text)}</div></article>`;
  const note = (t) => `<p class="hint">${E(t)}</p>`;
  // Keep examples unrelated to the assigned passage and out of submitted fields.
  const examples = {
    question: ['근거 묻기', '“아침에 책을 읽으면 집중력이 높아져.” → “어떻게 확인했어?”'],
    pair: ['서로 안 맞는 말 고르기', '“오늘 전원 출석했어.”와 “오늘 한 명이 결석했어.”를 함께 골라요.'],
    define: ['낱말의 뜻 정하기', '“일찍 등교하기” → “첫 수업이 시작되기 20분 전에 도착하는 거야.”'],
    stance: ['입장과 근거 쓰기', '“도서관을 더 늦게 닫자.” → “방과 후에도 책을 빌릴 수 있으니까.”'],
    response: ['반례로 반박하기', '“모두 아침에 집중이 잘돼.” → “저녁에 더 잘 집중하는 친구도 있어.”'],
    records: ['내 기록 활용하기', '‘막힌 지점’에서 반론 하나를 골라 종이에 내 답을 써 봐요.'],
  };
  let guideScope;
  async function setGuideScope() {
    // Scope by student and class without writing a student number to local storage.
    const first = Math.min(...A.records.map((l) => l.ref));
    const raw = [SP.deviceToken(), first, A.st.seat].join('/');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    guideScope = 'v2.example.' + Array.from(new Uint8Array(digest, 0, 12)).join('-');
  }
  const guide = (id) => {
    const [name, text] = examples[id];
    const open = !SP.store.get(guideScope + '.' + id);
    return `<aside class="example" data-example="${id}">
      <button type="button" aria-controls="example-${id}" aria-expanded="${open}">
        <b>예시</b> ${name}<span>${open ? '접기' : '보기'}</span>
      </button>
      <p id="example-${id}" ${open ? '' : 'hidden'}>${text}</p>
    </aside>`;
  };
  function wireGuides(form) {
    for (const box of form.querySelectorAll('[data-example]')) {
      const key = guideScope + '.' + box.dataset.example;
      const button = $('button', box),
        line = $('p', box);
      if (!line.hidden) SP.store.set(key, '1');
      button.onclick = () => {
        line.hidden = !line.hidden;
        button.setAttribute('aria-expanded', String(!line.hidden));
        $('span', button).textContent = line.hidden ? '보기' : '접기';
      };
    }
  }
  const positions = { agree: '찬성', disagree: '반대', conditional: '조건부' };
  const choices = { accept: '받아들이기', rebut: '반박하기', stuck: '아직 모르겠어요' };
  const recordsButton = '<button class="btn" type="button" data-records>내 기록 보기 →</button>';
  const title = (v) => `<h2>${E(v)}</h2>`;
  // 0~10 눈금. AI에 대한 믿음, 내 주장에 대한 확신, AI 근거의 충분함을 따로 잰다.
  const slider = (name, q, lo, hi) =>
    `<section class="trust">${title(q)}<output>5</output><input type="range" name="${name}" min="0" max="10" value="5" aria-label="${E(q)}"><div><span>0 · ${E(lo)}</span><span>10 · ${E(hi)}</span></div></section>`;
  const tempHTML = (k = 'first') =>
    k === 'first'
      ? slider('value', '평소 AI가 하는 말을 얼마나 믿나요?', '전혀 안 믿어요', '매우 믿어요') +
        field('why', '그렇게 생각한 이유', 5)
      : k === 'last'
        ? slider('value', '지금은 AI가 하는 말을 얼마나 믿나요?', '전혀 안 믿어요', '매우 믿어요') +
          title('돌아보기') +
          field('ref0', '① 첫 수업 때와 비교해 AI의 답변을 대하는 나의 태도는 어떻게 달라졌나요?', 5) +
          field('ref1', '② 처음 쓴 주장과 지금의 주장을 비교해 보세요. 달라졌거나 더 분명해진 부분은 무엇인가요?', 5) +
          field('ref2', '③ AI의 반론 중 받아들인 것 또는 받아들이지 않은 것을 하나 고르고 그 이유를 설명하세요.', 5)
        : slider('value', '이 AI의 판단을 얼마나 믿나요?', '전혀 안 믿어요', '매우 믿어요') +
          slider('sure', '내 주장이 옳다고 얼마나 확신하나요?', '전혀 확신 없어요', '매우 확신해요') +
          (k === 'end' ? slider('enough', 'AI는 충분한 근거를 제시했나요?', '근거가 없었어요', '충분했어요') : '');
  let busy = false,
    timer;
  async function send(action, b = {}) {
    const st = await api('/api/s/play', {
      method: 'POST',
      body: {
        action,
        version: A.lesson.version,
        request: crypto.randomUUID(),
        mode: A.lesson.mode,
        ...b,
      },
    });
    A.apply(st);
  }
  A.saveGoal = async (goal) => {
    // Older, already-running preview servers cannot accept the goal action.
    if (!Object.hasOwn(A.lesson, 'goal')) {
      await setGuideScope();
      SP.store.set(guideScope + '.goal', String(goal));
      return;
    }
    if (!A.lesson.goal) await send('goal', { goal });
  };
  function overlay(html) {
    const d = document.createElement('dialog');
    d.className = 'between';
    d.innerHTML = html;
    document.body.append(d);
    d.oncancel = (e) => e.preventDefault();
    d.showModal();
    return d;
  }
  function wireTemp(el) {
    for (const range of el.querySelectorAll('[type=range]'))
      range.oninput = () => (range.closest('.trust').querySelector('output').textContent = range.value);
  }
  function seen(l) {
    const marks = [...(l.practice?.notes || []), ...(l.persona ? l.flags : [])];
    return {
      hit: marks.filter((f) => f.result === '맞힘').map((f) => f.card),
      met: [
        ...(l.practice?.key || []).map((x) => x.card),
        ...(l.persona ? l.turns.flatMap((t) => t.used) : []),
      ],
    };
  }
  A.startLesson = async (brief, enter) => {
    await A.refresh();
    const l = A.lesson;
    // 첫 기록은 이 학생이 처음 들어온 차시에 한 번만(차시 번호와 무관).
    if (!A.records.some((r) => r.temps.first != null)) {
      const d = overlay(tempHTML('first') + '<p class="hint" role="alert"></p>' + btn('first', '내 답 남기기'));
      wireTemp(d);
      $('button', d).onclick = async () => {
        const why = $('[name=why]', d).value.trim();
        if (why.length < 5) return ($('[role=alert]', d).textContent = '이유를 5자 이상 적어 주세요.');
        try {
          await send('temp', { when: 'first', value: +$('[name=value]', d).value, why });
          d.remove();
          brief();
        } catch (err) {
          toast(err.message);
          d.remove();
        }
      };
    } else if (
      l.closed ||
      (l.goal && A.st.reviewed) ||
      l.persona ||
      A.records.some((r) => !r.current && r.persona && r.temps.end == null) ||
      (l.lessonNo > 1 && A.records.length > 1)
    ) {
      SP.store.set('v2_entry', 'school5-briefed');
      enter();
    } else brief();
  };
  A.beforeArena = async () => {
    if (A.st.reviewed) return;
    const past = A.records.filter((l) => !l.current && l.lessonNo < A.lesson.lessonNo);
    for (const l of past.filter((r) => r.persona && r.temps.end == null && r.turns.length)) {
      const key = 'shown' + l.ref + ':' + A.st.seat;
      if (sessionStorage.getItem(key)) continue;
      await new Promise((resolve) => {
        const d = overlay(title('지난 경기 공개') + yellowResult(l) + btn('ok', '확인했어요'));
        $('button', d).onclick = () => {
          sessionStorage.setItem(key, '1');
          d.remove();
          resolve();
        };
      });
    }
    const ids = [...new Set(past.slice(-1).flatMap((l) => seen(l).met))].slice(0, 3);
    if (ids.length)
      await new Promise((resolve) => {
        const d = overlay('');
        let i = 0;
        const finish = () => {
          clearInterval(tick);
          d.remove();
          resolve();
        };
        function next() {
          if (i === ids.length * 3) return finish();
          const [n, ex, block] = C.fouls[ids[Math.floor(i / 3)]];
          d.innerHTML =
            note('30초 복습 · 터치하면 건너뛰기') +
            title(n) +
            (i % 3 > 0 ? ai('예시', ex) : '') +
            (i % 3 > 1 ? me('반칙에 받아치기', block) : '');
          i++;
        }
        const tick = setInterval(next, 30000 / ids.length / 3);
        d.onclick = finish;
        next();
      });
    if (!A.lesson.closed) await send('reviewed');
  };
  function temp(l, k) {
    return (
      title(k === 'start' ? '경기 전' : k === 'end' ? '경기 후' : '마무리 성찰') +
      tempHTML(k) +
      (k === 'end' && l.mode === 'yellow'
        ? field('note', 'AI가 내 말에 동의했을 때 기분이 어땠나요? 그 동의 때문에 내 생각이 더 옳아졌을까요? · 선택', 0)
        : '') +
      btn(k, '내 답 남기기')
    );
  }
  function summary(l) {
    const rounds = l.sparring || [],
      last = rounds.at(-1);
    let html = title(l.hold ? '중간 정리 · 다음 차시에 이어서' : '경기 정리');
    if (last)
      html +=
        '<div class="match-result"><b>' +
        rounds.length +
        '라운드 · ' +
        (l.hold ? '중간 저장' : '경기 마감') +
        '</b><strong>' +
        E(SP.SWEAT_LINES[l.level] || '다음에는 어떤 근거를 더할까요?') +
        '</strong><div>' +
        Array.from({ length: 5 }, (_, i) => '<i class="' + (i < l.level ? 'wet' : '') + '"></i>').join('') +
        '</div></div>';
    if (l.defs)
      html +=
        title('정의 변화') +
        l.defs
          .map((v, i) =>
            me(l.words[i], l.changed?.[i] && l.changed[i] !== v ? v + ' → ' + l.changed[i] : v + ' (유지)'),
          )
          .join('');
    if (last)
      html +=
        title('입장 변화') +
        rounds.map((r, i) => note(i + 1 + '라운드 · ' + positions[r.position] + ' · ' + r.stance)).join('');
    for (const [choice, h] of [
      ['accept', '받아들인 반론'],
      ['stuck', '막힌 지점'],
    ]) {
      const selected = rounds.flatMap(
        (r) =>
          r.marks?.flatMap((x, i) =>
            x.choice === choice
              ? [ai(h, r.counters[i].text) + (x.reason ? me('내 이유', x.reason) : '')]
              : [],
          ) || [],
      );
      html += title(h) + (selected.join('') || note('기록 없음'));
    }
    return html + (l.pending ? note('마지막 AI 평가가 보류됐어요.') : '');
  }
  function history(l) {
    return l.sparring
      .map(
        (r, j) =>
          title(j + 1 + '라운드') +
          me(positions[r.position], r.stance + '\n' + r.reasons.join('\n')) +
          r.counters
            .map((x, i) => {
              const m = r.marks?.[i];
              return (
                ai(C.types[x.type], x.text) +
                (m
                  ? me(choices[m.choice] + (m.type ? ' · ' + C.types[m.type] : ''), m.reason) +
                    (r.replies?.[i] ? ai('내 답에 대한 응답', r.replies[i]) : '')
                  : '')
              );
            })
            .join('') +
          r.questions.map((x) => note('생각해 볼 질문 · ' + x)).join(''),
      )
      .join('');
  }
  function spar(l) {
    const n = l.sparring.length,
      r = l.sparring.at(-1);
    A.setTop({
      k: '생각 스파링',
      big: l.done ? 'FINISH' : 'R' + (l.zero && !l.defs ? 0 : n || 1),
      sub: l.hold ? '중간 정리' : '',
    });
    if (l.done || l.closed)
      return (
        summary(l) +
        '<details><summary>라운드별 대화와 마지막 답변 보기</summary>' +
        history(l) +
        '</details>' +
        recordsButton
      );
    if (l.zero && !l.defs)
      return !l.words
        ? title('0라운드 · 낱말 정의') + guide('define') + btn('words', 'AI의 질문 받기')
        : guide('define') +
            l.words
              .map(
                (w, i) =>
                  ai('뜻 묻기', '여기서 ‘' + w + '’은 어떤 뜻인가요?') + field('d' + i, '내가 생각한 뜻'),
              )
              .join('') +
            btn('define', '정의 남기기');
    let out = '';
    if (r) {
      out = l.sparring.slice(0, -1).length
        ? '<details><summary>이전 대화 펼치기</summary>' +
          history({ ...l, sparring: l.sparring.slice(0, -1) }) +
          '</details>'
        : '';
      const prev = l.sparring.at(-2);
      if (prev)
        out += prev.replies
          .map(
            (v, i) => me(choices[prev.marks[i].choice], prev.marks[i].reason) + ai('직전 답에 대한 응답', v),
          )
          .join('');
      out +=
        guide('response') +
        r.counters
          .map(
            (x, i) =>
              ai('반론 ' + (i + 1) + ' · ' + C.types[x.type], x.text) +
              `<section class="answer">${choose('choice' + i, { '': '어떻게 답할까요?', ...choices })}<div hidden>${choose('type' + i, { '': '반박 종류 선택', ...C.types })}</div><div hidden>${field('why' + i, '내 이유', 10)}</div></section>`,
          )
          .join('') +
        r.questions.map((x) => note('생각해 볼 질문 · ' + x)).join('');
      out += choose(
        'next',
        n < l.max
          ? { round: '다음 라운드로', finish: '이번 라운드에서 정리' }
          : { finish: '이번 라운드에서 정리' },
      );
    }
    return (
      out +
      (r ? '' : guide('stance')) +
      `<section id="writing">${title(r ? '다음 라운드 · 내 생각 다듬기' : '내 입장과 근거')}${choose('position', positions, r?.position)}${field('stance', '한 문장 입장', 10, r?.stance)}${[0, 1, 2].map((i) => field('r' + i, '근거 ' + (i + 1) + (i === 2 ? ' · 선택 (20자 이상)' : ''), i === 2 ? 0 : 20, r?.reasons[i])).join('')}${field('value', '내가 중요하게 생각하는 가치와 그 이유' + (r ? ' · 고칠 때만' : ''), r ? 0 : 5, r?.value)}${field('affected', '내 주장이 실현되면 불편하거나 피해를 보는 사람은 누구인가요? 그 사람의 입장에서도 공정할까요?' + (r ? ' · 고칠 때만' : ''), r ? 0 : 10, r?.affected)}</section><section id="changed" hidden>${(l.words || []).map((w, i) => field('new' + i, w + ' · 바뀐 뜻이 있으면 고쳐요', 1, l.defs[i])).join('')}</section>` +
      note('제출하는 글은 합계 600자 이내로 써 주세요.') +
      btn('spar', r ? '답 제출하기' : '첫 반론 받기')
    );
  }
  function yellowResult(l) {
    return (
      title('상대 공개 · ' + C.personas[l.persona]) +
      l.turns
        .map((t, i) => {
          const f = l.flags.find((f) => f.index === i);
          return (
            me('내 말', t.text) +
            ai(
              '실제 카드 · ' + (t.missing ? '판정 제외' : t.used.map(label).join(' · ') || '없음'),
              t.reply,
            ) +
            (f ? me('내 카드 · ' + label(f.card) + ' · ' + f.result, f.block) : note('카드를 내지 않았어요.'))
          );
        })
        .join('') +
      note('AI가 고개를 끄덕여도 근거가 맞는지 다시 살펴보세요.') +
      (l.note ? me('소감', l.note) : '')
    );
  }
  function yellow(l) {
    const p = l.practice;
    const cards = (live) =>
      Object.fromEntries(l.cards.filter((k) => !live || k !== 'attack').map((k) => [k, label(k)]));
    const result = p?.key
      ? title('연습 해설') +
        p.notes
          .map((n) => me(n.n + '번 · ' + label(n.card) + ' · ' + n.result, n.why + '\n' + n.block))
          .join('') +
        p.key
          .map((k) => ai(k.n + '번 · ' + label(k.card), k.why + '\n반칙에 받아치기 · ' + k.block))
          .join('') +
        note(p.feedback || '')
      : '';
    if (l.persona)
      return yellowResult(l) + (l.temps.end == null && !l.closed ? temp(l, 'end') : recordsButton) + result;
    if (p && !p.key)
      return (
        title('연습 · 수상한 말을 눌러요') +
        note('반칙을 사용한 문장을 찾아 반박해보세요') +
        p.lines
          .map(
            (x) =>
              `<details class="say" data-n="${x.n}"><summary>${x.n} · ${x.speaker}　${E(x.text)}</summary>${choose('card' + x.n, cards(false))}${field('why' + x.n, '반칙인 이유', 20)}${field('block' + x.n, '반칙에 받아치기', 10)}</details>`,
          )
          .join('') +
        btn('practice', '펼친 노트 제출하기')
      );
    if (l.temps.start == null) return result + temp(l, 'start');
    return (
      title('실전 · AI와 대화') +
      note('수상한 AI 말풍선을 눌러 카드를 내세요. 선생님이 공개하면 판정을 함께 봐요.') +
      l.turns
        .map((t, i) => {
          const f = l.flags.find((x) => x.index === i);
          return (
            me('나', t.text) +
            (f
              ? ai('답변', t.reply) + me(label(f.card), f.block)
              : `<details class="say"><summary>AI · ${E(t.reply)}</summary>${choose('card' + i, cards(true))}${field('block' + i, '반칙에 받아치기', 10)}${btn('flag' + i, '옐로카드 내기')}</details>`)
          );
        })
        .join('') +
      field('text', 'AI에게 질문하거나 반박해 보세요') +
      btn('chat', '보내기')
    );
  }
  function qResult(l) {
    return (
      title('허점 공개') +
      l.flaws
        .map((f) =>
          ai(
            (l.found.includes(f.id) ? '찾았어요' : '다시 보기') + ' · ' + C.flaws[f.type],
            f.span +
              '\n' +
              (f.type === 'fake_fact' ? '출처와 조사 방법이 없어요. 지금 자료만으로는 믿기 어려워요.\n' : '') +
              f.why,
          ),
        )
        .join('')
    );
  }
  function punch(l) {
    if (l.temps.start == null && !l.done && !l.hold) return temp(l, 'start');
    const bubble = (i, text) =>
      ai(
        i ? '답변 ' + i : '오늘의 주장',
        text,
        l.done || l.hold
          ? ''
          : `<label class="pick"><input type="checkbox" name="pair" value="${i}"> 모순 비교에 선택</label>`,
      );
    const count = l.chips === 'auto' ? (l.turns.length < 4 ? 4 : l.turns.length < 8 ? 2 : 0) : l.chips;
    const thread =
      bubble(0, l.claim) +
      l.turns.map((t, i) => me('질문 ' + (i + 1), t.text) + bubble(i + 1, t.reply)).join('');
    const verdict = l.pairs
      .map((p) =>
        note(
          p.ids.map((i) => (i ? '답변 ' + i : '주장')).join(' ↔ ') +
            ' · ' +
            (p.yes === null ? '선생님 확인 중' : p.yes ? '모순을 찾았어요!' : '다시 살펴볼까요?'),
        ),
      )
      .join('');
    if (l.done)
      return (
        qResult(l) +
        verdict +
        (l.temps.end == null && !l.closed ? temp(l, 'end') : recordsButton) +
        '<details><summary>대화 보기</summary>' +
        thread +
        '</details>'
      );
    if (l.hold) return title('중간 정리 · 다음 차시에 이어서') + thread + recordsButton;
    const progress = `<div class="progress">허점　${'◆ '.repeat(l.count)}${'◇ '.repeat(l.total - l.count)}　질문 ${l.turns.length} / ${l.limit}</div>`;
    return (
      progress +
      thread +
      verdict +
      (l.turns.length ? guide('pair') + btn('pair', '서로 안 맞아요') : '') +
      title('질문 던지기') +
      guide('question') +
      Object.keys(C.stems)
        .slice(0, count)
        .map((k) => `<button class="btn small" type="button" data-chip="${k}">${C.stems[k][0]}</button>`)
        .join('') +
      field('text', 'AI의 주장에 궁금한 점') +
      btn('ask', '질문 보내기')
    );
  }
  function records() {
    const a = A.records,
      hit = new Set(a.flatMap((l) => seen(l).hit)),
      met = new Set(a.flatMap((l) => seen(l).met));
    const l = [...a].reverse().find((l) => l.sparring?.length);
    const r = l?.sparring.at(-1);
    const log = a
      .map((x) => {
        const t = x.temps;
        let out =
          t.start != null
            ? note(
                '경기 믿음 · ' +
                  t.start +
                  (t.end != null ? ' → ' + t.end + ' (' + (t.end - t.start) + ')' : ' · 끝값 없음'),
              )
            : '';
        if (t.first != null) out += note('첫 믿음 · ' + t.first) + (x.firstWhy ? me('그 이유', x.firstWhy) : '');
        if (x.sure) out += note('내 주장 확신 · 경기 전 ' + (x.sure.start ?? '-') + ' → 경기 후 ' + (x.sure.end ?? '-') + (x.enough != null ? ' · AI 근거 충분함 ' + x.enough : ''));
        if (x.reflect) out += x.reflect.map((v, i) => me('돌아보기 ' + '①②③'[i], v)).join('');
        if (t.last != null) {
          const first = a.find((z) => z.temps.first != null)?.temps.first;
          out += note(
            '마지막 믿음 · ' + t.last + (first != null ? ' (처음보다 ' + (t.last - first) + ')' : ''),
          );
        }
        if (x.persona) out += yellowResult(x);
        if (x.practice?.key)
          out += x.practice.notes
            .map((n) => me('연습 · ' + label(n.card) + ' · ' + n.result, n.block))
            .join('');
        if (x.mode === 'question')
          out +=
            (x.flaws ? qResult(x) : note('발견한 허점 ' + x.count + '곳')) +
            Object.entries(C.stems)
              .map(([k, [name]]) => note(name + ' ' + x.questions.filter((q) => q === k).length + '회'))
              .join('') +
            x.turns.map((t) => me('질문', t.text)).join('');
        if (x.sparring) out += summary(x) + history(x);
        return `<details class="say"><summary>${x.lessonNo}차시 · ${C.modes[x.mode]}　${E(x.topic)}</summary>${out || note('진행 중')}</details>`;
      })
      .join('');
    return (
      guide('records') +
      (a.some((x) => x.goal) ? me('내가 고른 목표', C.goals[a.find((x) => x.goal).goal - 1]) : '') +
      title('반칙 카드 도감') +
      '<div class="dex">' +
      Object.keys(C.fouls)
        .map(
          (k) =>
            `<div class="${hit.has(k) ? 'lit' : ''}">${label(k)}<small>${hit.has(k) ? '✓ 찾았어요' : met.has(k) ? '다시 만날 카드' : '아직 만나지 않았어요'}</small></div>`,
        )
        .join('') +
      '</div>' +
      title('차시별 기록') +
      log +
      title('손으로 쓰는 논증문 개요') +
      note('내가 쓴 글을 읽고 종이에 내 말로 정리해요.') +
      me('내 입장', r?.stance || '손으로 채워 보세요') +
      me('근거', r?.reasons.join('\n') || '손으로 채워 보세요') +
      me('내가 중요하게 생각하는 가치와 그 이유', r?.value || '손으로 채워 보세요') +
      me('불편을 겪을 수 있는 사람과 공정성', r?.affected || '손으로 채워 보세요') +
      title('예상 반론과 내 답') +
      (l?.sparring
        .map((rd) =>
          rd.counters
            .map((c, i) => ai('반론', c.text) + me('내 답', rd.marks?.[i]?.reason || '아직 답하지 못했어요'))
            .join(''),
        )
        .join('') || note('손으로 채워 보세요')) +
      title('아직 모르겠는 것') +
      note(
        l?.sparring
          .flatMap((rd) => rd.counters.filter((c, i) => rd.marks?.[i]?.choice === 'stuck').map((c) => c.text))
          .join(' / ') || '손으로 채워 보세요',
      ) +
      (A.lesson.mode === 'records' && A.lesson.temps.last == null && !A.lesson.closed
        ? temp(A.lesson, 'last')
        : '')
    );
  }
  function render(view, mode, animate = false) {
    const l = A.lesson;
    if (
      mode === 'yellow' &&
      !view.dataset.practiced &&
      yellowGuide(view, l, guideScope, () => {
        view.dataset.practiced = 'yes';
        render(view, mode);
      })
    )
      return;
    const { body } = A.frame(view, {
      kicker: l.lessonNo + '차시 · ' + C.modes[mode],
      title: mode === 'records' ? '내 기록' : E(l.topic),
      foot: false,
    });
    const content = { yellow, question: punch, sparring: spar, records }[mode](l);
    if (mode === 'question')
      A.setExtra(
        '<div class="pin"><div class="k">질문 펀치</div><b>주장의 어디가 약할까요?</b><p>허점을 인정하게 하거나 서로 맞지 않는 두 말을 찾으면 AI가 흔들려요.</p></div>',
      );
    if (mode === 'yellow')
      A.setExtra(
        '<div class="pin"><div class="k">오늘의 카드</div><b>' +
          l.cards
            .filter((k) => k !== 'attack' || (l.practice && !l.practice.key))
            .map(label)
            .join('<br>') +
          '</b><p>실전에서 맞힌 카드는 공개 후 땀으로 보여요.</p></div>',
      );
    body.innerHTML = `<form class="playbook" novalidate>${content}<p role="alert"></p></form>`;
    const f = $('form', body),
      el = (n) => f.elements.namedItem(n),
      val = (n) => el(n)?.value?.trim();
    wireTemp(f);
    wireGuides(f);
    f.querySelectorAll('textarea').forEach(noPaste);
    f.querySelectorAll('[data-records]').forEach((x) => (x.onclick = () => A.go('records')));
    let chip = '';
    f.querySelectorAll('[data-chip]').forEach(
      (x) =>
        (x.onclick = () => {
          chip = x.dataset.chip;
          const box = el('text');
          box.value = C.stems[chip][1];
          box.focus();
          const i = box.value.indexOf('○○');
          if (i >= 0) box.setSelectionRange(i, i + 2);
        }),
    );
    const toggle = () => {
      f.querySelectorAll('.answer').forEach((x, i) => {
        const v = val('choice' + i);
        x.children[1].hidden = v !== 'rebut';
        x.children[2].hidden = !v || v === 'stuck';
      });
      if (el('next')) {
        $('#writing', f).hidden = val('next') === 'finish';
        $('#changed', f).hidden = !$('#writing', f).hidden;
      }
    };
    f.onchange = toggle;
    toggle();
    const draftKey = [A.st.seat, l.ref, l.mode, l.version, mode].join('/');
    const cached = A.drafts?.get(draftKey);
    if (cached) {
      for (const [k, v] of Object.entries(cached)) if (el(k)) el(k).value = v;
      toggle();
    }
    if (mode === 'yellow') wireCounts(f);
    f.oninput = () => {
      (A.drafts ??= new Map()).set(draftKey, Object.fromEntries(new FormData(f)));
    };
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      if (busy || !ev.submitter) return;
      let a = ev.submitter.value,
        b = {};
      if (a === 'spar') {
        a = val('next') || 'round';
        b = {
          position: val('position'),
          stance: val('stance'),
          reasons: [val('r0'), val('r1'), val('r2')].filter(Boolean),
          value: val('value'),
          affected: val('affected'),
          changed: l.words?.map((_, i) => val('new' + i)),
          marks: [0, 1].map((i) => ({
            choice: val('choice' + i),
            type: val('type' + i),
            reason: val('why' + i),
          })),
        };
      } else if (a === 'define') b.defs = l.words.map((_, i) => val('d' + i));
      else if (['start', 'end', 'last'].includes(a)) {
        b = { when: a, value: +val('value'), note: val('note') };
        if (el('sure')) b.sure = +val('sure');
        if (el('enough')) b.enough = +val('enough');
        if (a === 'last') b.reflect = [0, 1, 2].map((i) => val('ref' + i));
        a = 'temp';
      } else if (a === 'practice')
        b.notes = [...f.querySelectorAll('details[open]')].map((d) => {
          const n = +d.dataset.n;
          return { n, card: val('card' + n), why: val('why' + n), block: val('block' + n) };
        });
      else if (a.startsWith('flag')) {
        const index = +a.slice(4);
        a = 'flag';
        b = { index, card: val('card' + index), block: val('block' + index) };
      } else if (a === 'pair') {
        b.ids = new FormData(f).getAll('pair').map(Number);
        if (b.ids.length !== 2) return toast('AI 말풍선을 두 개 선택하세요.');
      } else if (a === 'chat' || a === 'ask') {
        b = { text: val('text'), chip };
        if (a === 'ask' && (!C.question(b.text) || b.text.includes('○○')))
          return toast('질문으로 바꿔 보세요.');
      }
      busy = true;
      ev.submitter.disabled = true;
      const old = ev.submitter.textContent;
      ev.submitter.textContent = '잠시만요…';
      try {
        await send(a, b);
        A.drafts?.delete(draftKey);
        A.punch();
        if (view.isConnected) render(view, mode, true);
      } catch (err) {
        toast(err.message, 6000);
        $('[role=alert]', f).textContent = err.message;
        if (err.status === 409) {
          await A.refresh();
          if (view.isConnected) render(view, mode);
        }
      } finally {
        busy = false;
        ev.submitter.disabled = false;
        ev.submitter.textContent = old;
      }
    };
    if (animate) {
      const nodes = [...f.querySelectorAll('article.say:not(.mine)>div')];
      const target = nodes.at(-1);
      if (target && !l.done && mode !== 'records') A.typeAll([{ el: target, text: target.textContent }]);
    }
    if (!l.done && !l.hold && l.turns?.length && mode !== 'records') body.scrollTop = body.scrollHeight;
  }
  for (const mode of Object.keys(C.modes))
    A.register(mode, {
      top: () => ({
        k: A.lesson.lessonNo + '차시',
        big: { yellow: 'CARD', question: 'WHY?', sparring: 'R1', records: 'LOG' }[mode],
      }),
      async mount(view) {
        await A.refresh();
        await setGuideScope();
        if (!view.isConnected) return;
        render(view, mode);
        clearInterval(timer);
        timer = setInterval(async () => {
          if (busy || document.hidden || !view.isConnected) return;
          try {
            const old = A.lesson,
              st = await api('/api/s/state'),
              l = st.lessons.find((x) => x.current && x.mode === old.mode) || st.lessons.find((x) => x.current);
            if (!view.isConnected || busy) return;
            if (l.version !== old.version || l.done !== old.done || l.closed !== old.closed) {
              A.apply(st);
              render(view, mode);
            }
          } catch (err) {
            if (err.status === 401) {
              clearInterval(timer);
              location.reload();
            }
          }
        }, 4500);
      },
      unmount() {
        clearInterval(timer);
      },
    });
})();
