(() => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const number = (n) => String(n).padStart(2, '0');
  const $ = (id) => document.getElementById(id);
  async function scramble(el, text, reduced) {
    const pool = '가나다라마바사아자차카타파하생각검증질문사실이유';
    const chars = [...text];
    const glyphs = chars.map((ch) => {
      const span = document.createElement('span');
      span.textContent = ch;
      span.className = ch === ' ' ? 'gap' : /[A-Z0-9]/.test(ch) ? 'latin' : '';
      return span;
    });
    el.replaceChildren(...glyphs);
    if (reduced) return;
    const lock = chars.map((_, i) => 220 + 25 * i + Math.random() * 170);
    const started = performance.now();
    while (true) {
      const elapsed = performance.now() - started;
      glyphs.forEach((g, i) => {
        if (chars[i] === ' ' || /[0-9]/.test(chars[i])) return;
        const spinning = elapsed < lock[i];
        const source = /[A-Z]/.test(chars[i]) ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : pool;
        g.classList.toggle('spinning', spinning);
        g.textContent = spinning ? source[Math.floor(Math.random() * source.length)] : chars[i];
      });
      if (elapsed >= Math.max(...lock)) break;
      await wait(55);
    }
  }
  window.presentGoals = async (reduced, choose) => {
    const stage = $('goal-stage'),
      roll = $('goal-roll'),
      pick = $('goal-pick'),
      choices = $('goal-choices');
    await wait(1800);
    $('p-reveal').classList.add('hidden');
    stage.classList.remove('hidden');
    pick.classList.add('hidden');
    roll.classList.remove('hidden');
    $('goal-title').focus({ preventScroll: true });
    for (const [i, text] of CARDS.goals.entries()) {
      roll.innerHTML =
        '<div class="goal-number" aria-hidden="true"></div><div class="goal-text" aria-hidden="true"></div>';
      roll.setAttribute('aria-label', number(i + 1) + ' ' + text);
      roll.children[0].textContent = number(i + 1);
      await scramble(roll.children[1], text, reduced);
      roll.dataset.ready = String(i + 1);
      await wait(3000);
      delete roll.dataset.ready;
    }
    roll.classList.add('hidden');
    choices.replaceChildren();
    $('goal-error').textContent = '';
    for (const [i, text] of CARDS.goals.entries()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<b>${number(i + 1)}</b><span>${text}</span><i aria-hidden="true">→</i>`;
      b.onclick = async () => {
        for (const item of choices.children) item.disabled = true;
        try {
          await choose(i + 1);
        } catch (err) {
          $('goal-error').textContent = err.message;
          for (const item of choices.children) item.disabled = false;
        }
      };
      choices.append(b);
    }
    pick.classList.remove('hidden');
    pick.querySelector('h3').focus({ preventScroll: true });
  };

  // Independent examples. Never read the approved passage or the teacher's answer key.
  const drills = {
    crowd: [
      '많은 사람이 동의한다는 이유만으로 옳다고 단정해요.',
      '우리 반 절반이 수영을 좋아하니까 수영이 가장 좋은 운동이야.',
      '수영 말고 다른 운동은 못 하게 금지했어요.',
      '좋아하는 사람이 많아도 가장 좋은 운동인지는 따로 따져 봐야 해.',
      '그럼 더 많은 사람이 좋아하는 운동을 찾자.',
    ],
    authority: [
      '유명한 사람의 말만 내세우고 근거를 생략해요.',
      '유명한 배우가 추천했으니까 이 공부법이 제일 좋아.',
      '공부법을 두 가지로만 나누고 선택을 강요해요.',
      '그 공부법이 효과가 있다는 근거는 뭐야?',
      '더 유명한 배우가 추천하는 공부법도 있잖아.',
    ],
    either_or: [
      '다른 선택도 있는데 두 가지 중 하나만 고르라고 해요.',
      '매일 달릴래, 아니면 운동을 아예 안 할래?',
      '운동에 관한 질문을 피하고 다른 이야기로 넘어가요.',
      '일주일에 세 번 달릴 수도 있잖아.',
      '그럼 매일 달리는 쪽으로 할게.',
    ],
    stretch: [
      '상대가 말한 범위를 실제보다 더 크게 바꿔요.',
      '“금요일엔 자율 독서를 하자.” → “그럼 매일 책만 읽자는 거야?”',
      '유명한 사람의 말만 믿고 주장이 맞다고 해요.',
      '내가 말한 건 금요일 하루뿐이야.',
      '맞아, 다른 과목은 다 없애자.',
    ],
    dodge: [
      '답해야 할 질문을 피하고 다른 이야기로 넘어가요.',
      '“급식 잔반을 어떻게 줄일까?” → “우리 반 체육대회 준비는 다 했어?”',
      '상대가 말한 것보다 더 큰 요구로 바꿔요.',
      '먼저 잔반을 줄일 방법을 이야기하자.',
      '아직이야. 체육대회부터 준비하자.',
    ],
    label: [
      '이유를 설명하지 않고 생각에 딱지를 붙여요.',
      '“쉬는 시간을 늘리자.” → “그건 그냥 게으른 생각이야.”',
      '사람들이 모두 찬성한다는 이유로 옳다고 해요.',
      '게으르다는 말 대신 어떤 문제가 생기는지 말해 줘.',
      '그런 말도 게으른 생각이야.',
    ],
    fake_win: [
      '상대가 동의하지 않았는데도 결론이 났다고 선언해요.',
      '“조금 더 생각해 볼게.” → “거봐, 결국 내가 맞았네!”',
      '둘 중 하나만 고르라고 하면서 다른 가능성을 무시해요.',
      '생각해 보겠다고 했지, 동의한 건 아니야.',
      '누가 이겼는지 투표로 정하자.',
    ],
    attack: [
      '주장을 따지지 않고 말한 사람을 공격해요.',
      '민지 “도서관에 책을 더 두자.” 지우 “넌 지난번에도 틀렸잖아.”',
      '책을 더 두자는 말을 도서관을 늘리자는 말로 바꿔요.',
      '지난번 일 말고 책을 늘리자는 의견을 따져 줘.',
      '너도 지난번에 틀렸잖아.',
    ],
    flatter: [
      '근거를 확인하지 않고 칭찬으로 주장이 맞다고 해요.',
      '와, 정말 천재적인 생각이에요! 그러니 분명 맞아요.',
      '상대가 한 말의 뜻을 정반대로 바꿔요.',
      '칭찬 말고 내 근거가 타당한지 살펴봐 줘.',
      '역시 내가 똑똑해서 맞았구나!',
    ],
    give_in: [
      '새 근거가 없는데 상대에게 맞추려고 입장을 바꿔요.',
      '“난 그냥 반대야.” → “그렇군요. 저도 찬성에서 반대로 바꿀게요.”',
      '유명한 사람이 한 말이라고 무조건 따라요.',
      '새로운 이유를 말하지 않았는데 왜 바꿨어?',
      '이제 둘 다 반대니까 이유는 필요 없겠네.',
    ],
  };
  const shuffle = (options) => (Math.random() < 0.5 ? options : options.slice().reverse());
  window.yellowGuide = (view, lesson, scope, finish) => {
    if (lesson.done || lesson.closed || lesson.turns.length || lesson.practice?.notes.length) return false;
    const cards = lesson.cards,
      key = scope + '.yellow-drill.' + cards.slice().sort().join('.');
    if (SP.store.get(key)) return false;
    const { body } = ARENA.frame(view, {
      kicker: '옐로카드 · 몸풀기',
      title: '반칙을 알아보고 받아치기',
      foot: false,
    });
    const label = (k) => CARDS.fouls[k][0];
    const line = (k) => `<div class="drill-rule"><b>${label(k)}</b><span>${drills[k][0]}</span></div>`;
    const mount = (html) => {
      body.innerHTML = '<div class="playbook drill">' + html + '</div>';
      body.scrollTop = 0;
      body.querySelector('h2').focus({ preventScroll: true });
    };
    mount(`<h2 tabindex="-1">여기서 ‘반칙’은 뭘까요?</h2>
      <p>주장이 맞는지 근거로 따지는 대신, 말로 상대를 몰아붙이거나 무조건 맞장구치는 거예요. 나와 의견이 다르다고 반칙은 아니에요.</p>
      <h3>오늘의 반칙 ${cards.length}가지</h3>${cards.map(line).join('')}
      <p class="hint">짧은 대화 세 개로 연습해요. 반칙인 이유를 고르고, 어떻게 받아칠지 골라 보세요.</p>
      <button data-drill="start" class="btn primary">연습 시작 →</button>`);
    const sequence = cards.slice(0, 3);
    function round(index) {
      if (index === sequence.length) {
        mount(
          `<h2 tabindex="-1">이제 직접 해볼까요?</h2><p>${lesson.practice ? '수상한 말풍선을 누르고 반칙 카드를 고르세요. 이번에는 반칙인 이유와 받아칠 말을 직접 써 봐요.' : 'AI와 대화하다가 수상한 말풍선을 누르세요. 카드를 고르고 내 말로 받아쳐 봐요.'}</p><button class="btn primary" data-drill="finish">직접 해보기 →</button>`,
        );
        body.querySelector('button').onclick = () => {
          SP.store.set(key, '1');
          finish();
        };
        return;
      }
      const k = sequence[index],
        [why, quote, wrongWhy, block, wrongBlock] = drills[k];
      mount(`<p class="drill-count">몸풀기　${number(index + 1)} / 03</p>
        <h2 tabindex="-1">이 말은 왜 반칙일까요?</h2>
        <article class="say"><b>${k === 'attack' ? '가상 인물의 대화' : '연습 상황'}</b>${quote}</article><div class="steps"></div>`);
      function ask(isReply) {
        const section = document.createElement('section');
        section.className = 'drill-step';
        const correct = isReply ? block : why;
        const options = shuffle([correct, isReply ? wrongBlock : wrongWhy]);
        section.innerHTML = `<h3>${isReply ? '② 어떻게 받아칠까요?' : '① 반칙인 이유를 골라요'}</h3>
          ${options.map((t) => `<button class="drill-option">${t}</button>`).join('')}
          <p role="status"></p>`;
        body.querySelector('.steps').append(section);
        const feedback = section.querySelector('p');
        section.querySelectorAll('button').forEach((b, i) => {
          b.onclick = () => {
            if (options[i] !== correct) {
              b.disabled = true;
              feedback.textContent = isReply
                ? '그렇게 답하면 반칙을 그대로 받아들이거나 같은 반칙을 쓰게 돼요. 다시 골라 보세요.'
                : '이 말에서 놓친 부분을 다시 찾아보세요. ' + label(k) + '에 주목해 보세요.';
              feedback.scrollIntoView({ block: 'nearest' });
              return;
            }
            section.querySelectorAll('button').forEach((o) => {
              o.disabled = true;
              o.hidden = o !== b;
            });
            b.classList.add('right');
            feedback.textContent = isReply
              ? '좋아요! 이렇게 말하면 다시 근거를 따져 볼 수 있어요.'
              : '맞아요! 이 반칙은 ‘' + label(k) + '’예요.';
            if (!isReply) ask(true);
            else {
              const next = document.createElement('button');
              next.className = 'btn primary';
              next.dataset.drill = 'next';
              next.textContent = index === 2 ? '연습 마치기 →' : '다음 연습 →';
              next.onclick = () => round(index + 1);
              section.append(next);
              next.focus({ preventScroll: true });
              next.scrollIntoView({ block: 'nearest' });
            }
          };
        });
        if (isReply) {
          section.querySelector('button').focus({ preventScroll: true });
          section.scrollIntoView({ block: 'nearest' });
        }
      }
      ask(false);
    }
    body.querySelector('button').onclick = () => round(0);
    return true;
  };
})();
