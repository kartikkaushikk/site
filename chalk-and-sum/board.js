// A playable Chalk & Sum level: make 24 from 3, 3, 6 and 5, as in the app.
// Tiles swap by dragging, by tapping one and then another, or with the arrow keys.
// Each gap cycles through + − × ÷ and back to empty when tapped.
(() => {
  const TARGET = 24;
  const OPS = ['+', '−', '×', '÷'];
  const NAMES = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' };

  const board = document.querySelector('.board');
  const line = board && board.querySelector('[data-line]');
  const status = board && board.querySelector('[data-status]');
  if (!line || !status) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const values = [...line.querySelectorAll('.tile')].map((t) => Number(t.textContent));

  // Every distinct way to make the target, using × ÷ before + − (no brackets on this level).
  const evaluate = (nums, ops) => {
    const n = [nums[0]];
    const o = [];
    ops.forEach((op, i) => {
      const b = nums[i + 1];
      if (op === '×') n.push(n.pop() * b);
      else if (op === '÷') n.push(n.pop() / b);
      else { o.push(op); n.push(b); }
    });
    return o.reduce((sum, op, i) => (op === '+' ? sum + n[i + 1] : sum - n[i + 1]), n[0]);
  };
  const permutations = (arr) =>
    arr.length < 2 ? [arr] : arr.flatMap((v, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [v, ...p]));
  const write = (nums, ops) => nums.map((v, i) => (i ? `${ops[i - 1]} ${v}` : `${v}`)).join(' ');
  const ways = new Set();
  for (const nums of permutations(values))
    for (let k = 0; k < OPS.length ** 3; k++) {
      const ops = [0, 1, 2].map((j) => OPS[Math.floor(k / OPS.length ** j) % OPS.length]);
      if (Math.abs(evaluate(nums, ops) - TARGET) < 1e-9) ways.add(write(nums, ops));
    }
  const found = new Set();

  // Build real buttons in place of the static markup.
  line.textContent = '';
  const tiles = values.map((v) => {
    const t = document.createElement('button');
    t.type = 'button';
    t.className = 'tile';
    t.textContent = v;
    t.dataset.value = v;
    return t;
  });
  const gaps = [0, 1, 2].map((i) => {
    const g = document.createElement('button');
    g.type = 'button';
    g.className = 'gap';
    g.dataset.op = '';
    g.addEventListener('click', () => {
      // empty → + → − → × → ÷ → empty
      g.dataset.op = OPS[OPS.indexOf(g.dataset.op) + 1] ?? '';
      update();
    });
    return g;
  });
  let order = tiles.slice();

  const layout = () => {
    order.forEach((t, i) => {
      line.append(t);
      if (i < gaps.length) line.append(gaps[i]);
      t.setAttribute('aria-label', `Tile ${t.dataset.value}, position ${i + 1} of ${order.length}`);
    });
  };

  // Animate tiles from where they were to where they are now.
  const swap = (a, b) => {
    if (a === b) return;
    const before = new Map(order.map((t) => [t, t.getBoundingClientRect().left]));
    [order[a], order[b]] = [order[b], order[a]];
    layout();
    if (!still)
      order.forEach((t) => {
        const dx = before.get(t) - t.getBoundingClientRect().left;
        if (dx) t.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 220, easing: 'ease-out' });
      });
    update();
  };

  const update = () => {
    gaps.forEach((g, i) => {
      g.classList.toggle('filled', !!g.dataset.op);
      g.textContent = g.dataset.op;
      g.setAttribute('aria-label', `Gap ${i + 1}: ${g.dataset.op ? NAMES[g.dataset.op] : 'empty'}. Tap to change.`);
    });
    const ops = gaps.map((g) => g.dataset.op);
    if (ops.some((op) => !op)) {
      board.classList.remove('solved');
      status.textContent = '';
      return;
    }
    const nums = order.map((t) => Number(t.dataset.value));
    const sum = evaluate(nums, ops);
    if (Math.abs(sum - TARGET) < 1e-9) {
      found.add(write(nums, ops));
      board.classList.add('solved');
      status.innerHTML = `<span class="yes">Solved!</span> <span class="sum">${found.size} of ${ways.size} ways found.</span>`;
    } else {
      board.classList.remove('solved');
      const shown = Number.isInteger(sum) ? sum : sum.toFixed(2);
      status.innerHTML = `<span class="sum">That makes ${shown.toString().replace('-', '−')}.</span>`;
    }
  };

  // Drag a tile sideways and drop it on another to swap; a tap picks it up instead.
  let picked = null;
  const lift = (t) => {
    if (picked) picked.classList.remove('lifted');
    picked = t;
    if (t) t.classList.add('lifted');
  };
  tiles.forEach((t) => {
    let startX = 0;
    let dragging = false;
    let id = null;
    t.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      id = e.pointerId;
      startX = e.clientX;
      dragging = false;
      t.setPointerCapture(id);
    });
    t.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) > 6) {
        dragging = true;
        lift(null);
        t.classList.add('dragging', 'lifted');
      }
      if (dragging) t.style.translate = `${dx}px -8px`;
    });
    const drop = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      if (!dragging) return;
      const box = t.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      t.classList.remove('dragging', 'lifted');
      t.style.translate = '';
      let to = order.indexOf(t);
      let best = Infinity;
      order.forEach((o, i) => {
        if (o === t) return;
        const r = o.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        if (d < r.width * 0.75 && d < best) { best = d; to = i; }
      });
      swap(order.indexOf(t), to);
      t.dataset.dragged = '1';
    };
    t.addEventListener('pointerup', drop);
    t.addEventListener('pointercancel', drop);
    t.addEventListener('click', () => {
      if (t.dataset.dragged) { delete t.dataset.dragged; return; }
      if (!picked) lift(t);
      else if (picked === t) lift(null);
      else { const a = order.indexOf(picked); lift(null); swap(a, order.indexOf(t)); }
    });
    t.addEventListener('keydown', (e) => {
      const i = order.indexOf(t);
      const j = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : -1;
      if (j < 0 || j >= order.length) return;
      e.preventDefault();
      lift(null);
      swap(i, j);
      t.focus();
    });
  });
  document.addEventListener('pointerdown', (e) => { if (picked && !line.contains(e.target)) lift(null); });

  layout();
  update();
})();
