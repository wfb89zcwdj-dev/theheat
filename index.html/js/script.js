(function () {
  var body = document.body;
  var screens = [].slice.call(document.querySelectorAll('.screen'));
  var railItems = [].slice.call(document.querySelectorAll('.rail-item'));
  var countCur = document.querySelector('.chapter-count .cur');
  var navPrev = document.querySelector('.nav-prev');
  var navNext = document.querySelector('.nav-next');
  var navFill = document.querySelector('.nav-fill');
  var curIdx = -1;
  var wheelLock = 0;

  var AU = { ctx: null, master: null, noise: null, padOsc: null, padFilter: null, intensity: 0.4, muted: false, beating: false };
  var chords = [
    [220, 261.63, 329.63],
    [174.61, 220, 261.63],
    [196, 246.94, 293.66],
    [146.83, 174.61, 220],
    [130.81, 164.81, 196],
    [164.81, 196, 246.94],
    [174.61, 220, 261.63],
    [130.81, 174.61, 220]
  ];
  var moods = [0.35, 0.28, 0.36, 0.78, 0.3, 0.42, 0.24, 0.58];

  function audioInit() {
    if (AU.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    AU.ctx = new AC();
    AU.master = AU.ctx.createGain();
    AU.master.gain.value = 0;
    AU.master.connect(AU.ctx.destination);

    var buffer = AU.ctx.createBuffer(1, AU.ctx.sampleRate * 3, AU.ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) { data[i] = (Math.random() * 2 - 1) * 0.6; }
    AU.noise = buffer;

    var air = AU.ctx.createBufferSource();
    air.buffer = buffer;
    air.loop = true;
    var airFilter = AU.ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 1100;
    airFilter.Q.value = 0.8;
    var airGain = AU.ctx.createGain();
    airGain.gain.value = 0.045;
    air.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(AU.master);
    air.start();

    var droneA = AU.ctx.createOscillator();
    droneA.type = 'sine';
    droneA.frequency.value = 55;
    var droneB = AU.ctx.createOscillator();
    droneB.type = 'sine';
    droneB.frequency.value = 82.4;
    var droneFilter = AU.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 240;
    var droneGain = AU.ctx.createGain();
    droneGain.gain.value = 0.1;
    droneA.connect(droneFilter);
    droneB.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(AU.master);
    droneA.start();
    droneB.start();

    AU.padFilter = AU.ctx.createBiquadFilter();
    AU.padFilter.type = 'lowpass';
    AU.padFilter.frequency.value = 760;
    AU.padFilter.Q.value = 0.9;
    var padGain = AU.ctx.createGain();
    padGain.gain.value = 0.05;
    AU.padFilter.connect(padGain);
    padGain.connect(AU.master);
    AU.padOsc = chords[0].map(function (f, k) {
      var o = AU.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = (k - 1) * 9;
      var g = AU.ctx.createGain();
      g.gain.value = [0.6, 0.5, 0.42][k];
      o.connect(g);
      g.connect(AU.padFilter);
      o.start();
      return o;
    });
  }

  function thump(delay, gain, freq) {
    if (!AU.ctx) return;
    var t = AU.ctx.currentTime + delay;
    var o = AU.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.5);
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    o.connect(g);
    g.connect(AU.master);
    o.start(t);
    o.stop(t + 0.9);
  }

  function heartLoop() {
    if (!AU.ctx) return;
    if (AU.ctx.state === 'running' && !AU.muted) {
      thump(0, 0.08 + AU.intensity * 0.1, 54);
      if (AU.intensity > 0.32) { thump(0.34, 0.05 + AU.intensity * 0.05, 46); }
    }
    setTimeout(heartLoop, Math.round(1600 - AU.intensity * 600));
  }

  function bellLoop() {
    if (AU.ctx && AU.ctx.state === 'running' && !AU.muted) {
      var notes = [659.25, 783.99, 987.77, 523.25, 440];
      var t = AU.ctx.currentTime + 0.05;
      var o = AU.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      var g = AU.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
      o.connect(g);
      g.connect(AU.master);
      o.start(t);
      o.stop(t + 3.8);
    }
    setTimeout(bellLoop, 9000 + Math.random() * 7000);
  }

  function audioStart() {
    audioInit();
    if (!AU.ctx) return;
    if (AU.ctx.state === 'suspended') { AU.ctx.resume(); }
    AU.master.gain.cancelScheduledValues(AU.ctx.currentTime);
    AU.master.gain.setTargetAtTime(AU.muted ? 0 : 0.42, AU.ctx.currentTime, 1.4);
    if (!AU.beating) { AU.beating = true; heartLoop(); setTimeout(bellLoop, 5000); }
  }

  function whoosh() {
    if (!AU.ctx || AU.muted) return;
    var t = AU.ctx.currentTime;
    var src = AU.ctx.createBufferSource();
    src.buffer = AU.noise;
    var f = AU.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(1900, t + 0.5);
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    src.connect(f);
    f.connect(g);
    g.connect(AU.master);
    src.start(t);
    src.stop(t + 0.7);
  }

  function setMood(idx, intensity) {
    AU.intensity = intensity;
    if (!AU.ctx || !AU.padOsc) return;
    var ch = chords[idx] || chords[0];
    for (var i = 0; i < AU.padOsc.length; i++) {
      AU.padOsc[i].frequency.setTargetAtTime(ch[i], AU.ctx.currentTime, 2.6);
    }
    AU.padFilter.frequency.setTargetAtTime(600 + intensity * 700, AU.ctx.currentTime, 2.4);
  }

  var soundBtn = document.querySelector('.sound-btn');
  var soundTxt = document.querySelector('.sound-txt');
  function toggleSound() {
    if (!AU.ctx) { audioStart(); }
    AU.muted = !AU.muted;
    soundBtn.classList.toggle('off', AU.muted);
    soundTxt.textContent = AU.muted ? '声音关' : '声音开';
    if (AU.master) { AU.master.gain.setTargetAtTime(AU.muted ? 0 : 0.42, AU.ctx.currentTime, 0.4); }
  }
  soundBtn.addEventListener('click', toggleSound);

  var intro = document.querySelector('.intro');
  var introNum = document.querySelector('.intro-num');
  var introFill = document.querySelector('.intro-fill');
  var introSkip = document.querySelector('.intro-skip');
  var introTick = null;
  var introRunning = false;
  var INTRO_DURATION = 20000;

  function dustBuild() {
    var dust = document.querySelector('.intro-dust');
    for (var i = 0; i < 46; i++) {
      var s = document.createElement('span');
      s.className = 'dust';
      s.style.left = (Math.random() * 100) + '%';
      s.style.top = (55 + Math.random() * 45) + '%';
      var size = 1 + Math.random() * 2.4;
      s.style.width = size + 'px';
      s.style.height = size + 'px';
      s.style.animationDuration = (7 + Math.random() * 11) + 's';
      s.style.animationDelay = (Math.random() * 8) + 's';
      dust.appendChild(s);
    }
  }

  function runIntro() {
    if (introRunning || body.classList.contains('is-site')) return;
    introRunning = true;
    intro.classList.remove('gated');
    intro.classList.add('run');
    audioStart();
    var t0 = Date.now();
    introTick = setInterval(function () {
      var el = Date.now() - t0;
      introFill.style.width = Math.min(100, el / INTRO_DURATION * 100) + '%';
      if (el > 8800 && el < 11200) {
        var num = 26 + (el - 8800) / 2400 * 14;
        introNum.textContent = num.toFixed(1);
      } else if (el >= 11200) {
        introNum.textContent = '40.0';
      }
      if (el >= INTRO_DURATION) { enterSite(); }
    }, 60);
    setTimeout(function () { setMood(0, 1); }, 9000);
    setTimeout(function () { setMood(0, 0.4); }, 17000);
  }

  function enterSite() {
    if (body.classList.contains('is-site')) return;
    clearInterval(introTick);
    introRunning = false;
    body.classList.remove('is-intro');
    body.classList.add('is-site');
    introFill.style.width = '100%';
    goTo(0);
  }

  function replayIntro() {
    clearInterval(introTick);
    introRunning = false;
    body.classList.remove('is-site');
    body.classList.add('is-intro');
    intro.classList.remove('run');
    intro.classList.add('gated');
    introFill.style.width = '0%';
    introNum.textContent = '26.0';
    void intro.offsetWidth;
    setMood(0, 0.4);
  }

  intro.addEventListener('click', function () { runIntro(); });
  introSkip.addEventListener('click', function (e) { e.stopPropagation(); enterSite(); });

  function goTo(n) {
    n = Math.max(0, Math.min(screens.length - 1, n));
    if (n === curIdx) return;
    if (curIdx >= 0) {
      var old = screens[curIdx];
      old.classList.remove('on');
      old.classList.add('leave');
      (function (node) { setTimeout(function () { node.classList.remove('leave'); }, 720); })(old);
    }
    curIdx = n;
    screens[n].classList.add('on');
    countCur.textContent = (n + 1 < 10 ? '0' : '') + (n + 1);
    navFill.style.width = ((n + 1) / screens.length * 100) + '%';
    for (var i = 0; i < railItems.length; i++) {
      railItems[i].classList.toggle('on', i === n);
    }
    onEnter(n);
    whoosh();
    setMood(n, moods[n]);
  }

  function countUp(el, target, dur) {
    var t0 = Date.now();
    var timer = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / dur);
      var v = Math.round(target * (1 - Math.pow(1 - p, 3)));
      el.textContent = v.toLocaleString();
      if (p >= 1) { clearInterval(timer); }
    }, 30);
  }

  function onEnter(n) {
    if (n === 3) {
      var statNum = document.querySelector('.body-stat .stat-num');
      statNum.textContent = '0';
      countUp(statNum, 19338, 1300);
    }
    if (n === 4) {
      renderCal(lossMode, true);
      setTime(parseFloat(axisSlider.value));
    }
    if (n === 5) {
      setThermo(parseInt(thermoSlider.value, 10), false);
    }
  }

  var heroSlider = document.querySelector('.temp-slider input');
  var tempNum = document.querySelector('.temp-num');
  var heroBg = document.querySelector('.hero-bg');
  var heatLayer = document.querySelector('.sc-heat');
  var gaugeFill = document.querySelector('.gauge-fill');

  function heroHeat(v) {
    var t = (v - 32) / 8;
    tempNum.innerHTML = v + '<span class="temp-unit">℃</span>';
    gaugeFill.style.width = (t * 100) + '%';
    heroBg.style.filter = 'grayscale(' + (0.6 - t * 0.56) + ') brightness(' + (0.5 + t * 0.3) + ') sepia(' + (0.08 + t * 0.32) + ') hue-rotate(' + (188 - t * 152) + 'deg) saturate(' + (0.5 + t * 0.95) + ')';
    heatLayer.style.opacity = (t * 0.95);
    var r = Math.round(146 + t * 109);
    var g = Math.round(190 - t * 14);
    var b = Math.round(205 - t * 103);
    tempNum.style.color = 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  heroSlider.addEventListener('input', function () { heroHeat(parseInt(this.value, 10)); });
  heroHeat(32);

  var cityData = {
    zhoushan: { name: '舟山', cat: 'death', catName: '高温相关死亡率', val: '8', unit: '例 / 10 万人', where: '东部沿海 · 浙江', rank: '高死亡率城市第 1', note: '每 10 万人 8 例热浪相关死亡，为高死亡率城市首位。' },
    shangrao: { name: '上饶', cat: 'death', catName: '高温相关死亡率', val: '6', unit: '例 / 10 万人', where: '中部 · 江西', rank: '高死亡率城市并列第 2', note: '每 10 万人 6 例，与威海并列高死亡率城市第二。' },
    weihai: { name: '威海', cat: 'death', catName: '高温相关死亡率', val: '6', unit: '例 / 10 万人', where: '东部沿海 · 山东', rank: '高死亡率城市并列第 2', note: '每 10 万人 6 例，与上饶并列高死亡率城市第二。' },
    quanzhou: { name: '泉州', cat: 'death', catName: '高温相关死亡率', val: '5', unit: '例 / 10 万人', where: '东南沿海 · 福建', rank: '高死亡率城市并列第 4', note: '每 10 万人 5 例，与邵阳并列高死亡率城市第四。' },
    shaoyang: { name: '邵阳', cat: 'death', catName: '高温相关死亡率', val: '5', unit: '例 / 10 万人', where: '中部 · 湖南', rank: '高死亡率城市并列第 4', note: '每 10 万人 5 例，与泉州并列高死亡率城市第四。' },
    beihai: { name: '北海', cat: 'labor', catName: '个体劳动时间损失', val: '140.6', unit: '小时 / 人', where: '南部沿海 · 广西', rank: '城市个体风险第 1', note: '人均高温劳动时间损失 140.6 小时，城市个体风险最高。' },
    qinzhou: { name: '钦州', cat: 'labor', catName: '个体劳动时间损失', val: '133.2', unit: '小时 / 人', where: '南部沿海 · 广西', rank: '城市个体风险第 2', note: '人均损失 133.2 小时，城市个体风险第二。' },
    nanning: { name: '南宁', cat: 'labor', catName: '个体劳动时间损失', val: '126.8', unit: '小时 / 人', where: '南部沿海 · 广西', rank: '城市个体风险第 3', note: '人均损失 126.8 小时，城市个体风险第三。' },
    guangzhou: { name: '广州', cat: 'total', catName: '劳动时间总损失', val: '超大', unit: '劳动力城市', where: '珠江三角洲 · 广东', rank: '过去的损失集中地', note: '过去的高温劳动时间总损失集中在广州、重庆这类超大劳动力城市。' },
    chongqing: { name: '重庆', cat: 'total', catName: '劳动时间总损失', val: '超大', unit: '劳动力城市', where: '西南 · 重庆', rank: '过去的损失集中地', note: '过去的高温劳动时间总损失集中在广州、重庆这类超大劳动力城市。' }
  };
  var dots = [].slice.call(document.querySelectorAll('.map-dot'));
  var cardCity = document.querySelector('.card-city');
  var cardIdx = document.querySelector('.card-idx');
  var cardNote = document.querySelector('.card-note');
  var cardVal = document.querySelector('.card-val');
  var cardUnit = document.querySelector('.card-unit');
  var cardRows = [].slice.call(document.querySelectorAll('.city-card .card-row'));
  var chipClass = { death: 'v-death', labor: 'v-labor', total: 'v-total' };
  var lyBtns = [].slice.call(document.querySelectorAll('.ly-btn'));

  function showCity(key, idx) {
    var c = cityData[key];
    cardCity.textContent = c.name;
    cardCity.style.animation = 'none';
    void cardCity.offsetWidth;
    cardCity.style.animation = 'cardSwap .5s ease';
    cardIdx.textContent = '节点 ' + (idx < 9 ? '0' : '') + (idx + 1);
    cardVal.textContent = c.val;
    cardUnit.textContent = c.unit;
    var v1 = cardRows[0].querySelector('.row-v');
    v1.className = 'row-v ' + chipClass[c.cat];
    v1.textContent = c.catName;
    cardRows[1].querySelector('.row-v').textContent = c.where;
    cardRows[2].querySelector('.row-v').textContent = c.rank;
    cardNote.textContent = c.note;
  }

  function setLayer(cat) {
    for (var i = 0; i < lyBtns.length; i++) {
      lyBtns[i].classList.toggle('on', lyBtns[i].getAttribute('data-cat') === cat);
    }
    dots.forEach(function (d) {
      var c = cityData[d.getAttribute('data-city')];
      d.classList.toggle('dim', c.cat !== cat);
    });
    var cb = document.querySelector('.cl-box');
    if (cb) { cb.style.opacity = cat === 'labor' ? '1' : '.8'; }
  }

  dots.forEach(function (dot, idx) {
    dot.addEventListener('click', function () {
      dots.forEach(function (x) { x.classList.remove('on'); });
      this.classList.add('on');
      var key = this.getAttribute('data-city');
      showCity(key, idx);
      setLayer(cityData[key].cat);
    });
  });
  var clBox = document.querySelector('.cl-box');
  var clRows = [].slice.call(document.querySelectorAll('.cl-row'));
  clRows.forEach(function (row) {
    row.addEventListener('click', function () {
      dots.forEach(function (x) { x.classList.remove('on'); });
      clRows.forEach(function (x) { x.classList.remove('on'); });
      this.classList.add('on');
      var idx = parseInt(this.getAttribute('data-idx'), 10);
      var key = this.getAttribute('data-city');
      showCity(key, idx);
      setLayer('labor');
    });
  });
  lyBtns.forEach(function (btn) {
    btn.addEventListener('click', function () { setLayer(this.getAttribute('data-cat')); });
  });
  setLayer('death');

  var workerCards = [].slice.call(document.querySelectorAll('.worker-card'));
  workerCards.forEach(function (card) {
    card.addEventListener('click', function () {
      var open = this.classList.contains('open');
      workerCards.forEach(function (x) { x.classList.remove('open'); });
      if (!open) { this.classList.add('open'); }
    });
  });

  var partData = {
    head: { title: '头部', text: '高温可能影响认知表现、注意力和判断能力。' },
    heart: { title: '心血管系统', text: '身体需要通过循环和散热机制维持体温，高温可能增加心血管系统负担。' },
    muscle: { title: '肌肉', text: '体力劳动与高温环境叠加，可能加剧疲劳和热应激。' },
    whole: { title: '全身', text: '高温、湿度、太阳辐射和劳动强度共同决定身体承受的热负荷。' }
  };
  var parts = [].slice.call(document.querySelectorAll('.body-part'));
  var tipTitle = document.querySelector('.tip-title');
  var tipText = document.querySelector('.tip-text');

  function setTip(key) {
    var d = partData[key];
    tipTitle.textContent = d.title;
    tipText.textContent = d.text;
  }
  parts.forEach(function (part) {
    part.addEventListener('mouseenter', function () { setTip(this.getAttribute('data-part')); });
    part.addEventListener('click', function () {
      parts.forEach(function (x) { x.classList.remove('on'); });
      this.classList.add('on');
      setTip(this.getAttribute('data-part'));
    });
  });

  var calGrid = document.querySelector('.cal-grid');
  var calCells = [];
  for (var k = 0; k < 365; k++) {
    var cell = document.createElement('div');
    cell.className = 'cal-cell';
    calGrid.appendChild(cell);
    calCells.push(cell);
  }

  var lossMode = 'normal';
  var lossModes = {
    normal: { hours: '<span>小时</span>', value: '47.7', work: '约 6 个 8 小时工作日 / 年', hot: 6, warm: 4 },
    outdoor: { hours: '<span>小时</span>', value: '104.4', work: '约 13.1 个 8 小时工作日 / 年', hot: 13, warm: 7 }
  };
  var lossNumber = document.querySelector('.loss-number');
  var lossWork = document.querySelector('.loss-work');
  var swBtns = [].slice.call(document.querySelectorAll('.sw-btn'));

  function renderCal(mode, animate) {
    var m = lossModes[mode];
    lossNumber.innerHTML = m.value + m.hours;
    lossWork.textContent = m.work;
    for (var i = 0; i < calCells.length; i++) {
      var cls = 'cal-cell';
      if (i < m.hot) { cls = 'cal-cell hot'; }
      else if (i < m.hot + m.warm) { cls = 'cal-cell warm'; }
      calCells[i].className = cls;
      if (animate && i < 40) {
        calCells[i].style.transitionDelay = (i * 12) + 'ms';
      } else {
        calCells[i].style.transitionDelay = '0ms';
      }
    }
  }
  swBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      swBtns.forEach(function (x) { x.classList.remove('on'); });
      this.classList.add('on');
      lossMode = this.getAttribute('data-mode');
      renderCal(lossMode, true);
    });
  });
  renderCal('normal', false);

  var thermoSlider = document.querySelector('.thermo-slider input');
  var thermoNum = document.querySelector('.thermo-num');
  var thermoFill = document.querySelector('.thermo-fill');
  var policyTag = document.querySelector('.policy-tag');
  var policyTitle = document.querySelector('.policy-title');
  var policyText = document.querySelector('.policy-text');
  var policyCard = document.querySelector('.policy-card');
  var steps = [].slice.call(document.querySelectorAll('.step'));

  var policyData = {
    30: { tag: '30℃', title: '日常高温作业', text: '高温天气期间，应合理安排工作时间，减轻劳动强度，增加休息时间，并做好防暑降温准备。' },
    35: { tag: '35℃以上', title: '缩短连续工作时间', text: '根据高温天气劳动保护规定，应采取换班轮休等方式，缩短室外露天劳动者连续工作时间。高温天气期间，应合理安排工作时间，减轻劳动强度，增加休息时间，并不得安排室外露天作业劳动者加班。' },
    37: { tag: '37℃以上、40℃以下', title: '限制室外作业时长', text: '室外露天作业累计时间不得超过 6 小时；不得安排劳动者在当日气温最高时段 3 小时内室外露天作业。' },
    40: { tag: '40℃以上', title: '停止室外露天作业', text: '停止安排劳动者进行室外露天作业。高温劳动保护，不只是防暑建议。它也是对劳动时间、身体安全和劳动者权益的制度保障。' }
  };

  function setThermo(v, flash) {
    thermoNum.textContent = v;
    thermoFill.style.height = ((v - 30) / 10 * 100) + '%';
    var key = v >= 40 ? 40 : (v >= 37 ? 37 : (v >= 35 ? 35 : 30));
    var d = policyData[key];
    policyTag.textContent = d.tag;
    policyTitle.textContent = d.title;
    policyText.textContent = d.text;
    steps.forEach(function (s) { s.classList.toggle('on', parseInt(s.getAttribute('data-temp'), 10) === key); });
    if (flash) {
      policyCard.style.animation = 'none';
      void policyCard.offsetWidth;
      policyCard.style.animation = 'cardFlash .6s ease';
    }
  }
  thermoSlider.addEventListener('input', function () { setThermo(parseInt(this.value, 10), true); });
  setThermo(30, false);
  steps.forEach(function (s) {
    s.addEventListener('click', function () {
      var v = parseInt(this.getAttribute('data-temp'), 10);
      thermoSlider.value = v;
      setThermo(v, true);
    });
  });

  var axisData = [
    { t: 6, v: 26, s: '工人开始工作' },
    { t: 9, v: 32, s: '高温逐渐加剧' },
    { t: 12, v: 38, s: '进入高温时段' },
    { t: 15, v: 40, s: '高温达到峰值' },
    { t: 18, v: 35, s: '气温开始下降' },
    { t: 21, v: 28, s: '夜间余热未散' }
  ];
  var axisSvg = document.querySelector('.axis-svg');
  var axisCurve = document.querySelector('.axis-curve');
  var axisArea = document.querySelector('.axis-area');
  var axisSlider = document.querySelector('.axis-slider input');
  var axisMark = document.querySelector('.axis-mark');
  var markDot = document.querySelector('.axis-mark i');
  var hudTime = document.querySelector('.hud-time');
  var hudTemp = document.querySelector('.hud-temp');
  var hudTxt = document.querySelector('.hud-txt');
  var axisNodes = [].slice.call(document.querySelectorAll('.axis-node'));
  var AX0 = 48, AX1 = 1152;

  function axX(t) { return AX0 + (t - 6) / 15 * (AX1 - AX0); }
  function axY(v) { return 150 - (v - 26) * 130 / 14; }

  function axCurveD() {
    var p = axisData.map(function (d) { return [axX(d.t), axY(d.v)]; });
    var d = 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1);
    for (var i = 0; i < p.length - 1; i++) {
      var p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ' C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
    }
    return d;
  }

  function axisBuild() {
    var d = axCurveD();
    axisCurve.setAttribute('d', d);
    axisArea.setAttribute('d', d + ' L' + AX1 + ',150 L' + AX0 + ',150 Z');
  }

  function axTemp(t) {
    for (var i = 0; i < axisData.length - 1; i++) {
      if (t <= axisData[i + 1].t || i === axisData.length - 2) {
        var a = axisData[i], b = axisData[i + 1];
        var k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
        return a.v + (b.v - a.v) * k;
      }
    }
    return axisData[0].v;
  }

  function axStatus(t) {
    var best = axisData[0];
    for (var i = 0; i < axisData.length; i++) { if (axisData[i].t <= t + 0.05) best = axisData[i]; }
    return best.s;
  }

  function axLabel(t) {
    var h = Math.floor(t), m = Math.round((t - h) * 60);
    if (m === 60) { h += 1; m = 0; }
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function setTime(t) {
    var v = axTemp(t);
    hudTime.textContent = axLabel(t);
    hudTemp.innerHTML = Math.round(v) + '<span>℃</span>';
    hudTxt.textContent = axStatus(t);
    var x = axX(t), y = axY(v);
    axisMark.style.left = (x / 1200 * 100) + '%';
    var sy = axisSvg.clientHeight / 200;
    markDot.style.top = (y * sy) + 'px';
    axisNodes.forEach(function (n) {
      n.classList.toggle('on', Math.abs(parseFloat(n.getAttribute('data-time')) - t) < 1.1);
    });
  }

  axisBuild();
  setTime(parseFloat(axisSlider.value));
  axisSlider.addEventListener('input', function () { setTime(parseFloat(this.value)); });
  window.addEventListener('resize', function () { setTime(parseFloat(axisSlider.value)); setLayer('death'); });

  navNext.addEventListener('click', function () {
    if (body.classList.contains('is-intro')) return;
    goTo(curIdx >= screens.length - 1 ? 0 : curIdx + 1);
  });
  navPrev.addEventListener('click', function () {
    if (body.classList.contains('is-intro')) return;
    goTo(curIdx <= 0 ? 0 : curIdx - 1);
  });
  railItems.forEach(function (item, idx) {
    item.addEventListener('click', function () {
      if (body.classList.contains('is-intro')) return;
      goTo(parseInt(this.getAttribute('data-go'), 10));
    });
  });

  document.addEventListener('keydown', function (e) {
    if (body.classList.contains('is-intro')) {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { runIntro(); }
      if (e.key === 'Escape') { enterSite(); }
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault();
      goTo(curIdx >= screens.length - 1 ? 0 : curIdx + 1);
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      goTo(curIdx <= 0 ? 0 : curIdx - 1);
    }
    if (e.key === 'm' || e.key === 'M') { toggleSound(); }
  });

  window.addEventListener('wheel', function (e) {
    if (body.classList.contains('is-intro')) return;
    if (Math.abs(e.deltaY) < 24) return;
    var now = Date.now();
    if (now - wheelLock < 1000) return;
    wheelLock = now;
    goTo(e.deltaY > 0 ? curIdx + 1 : curIdx - 1);
  }, { passive: true });

  document.querySelector('.act-restart').addEventListener('click', function () { goTo(0); });
  document.querySelector('.act-intro').addEventListener('click', function () { replayIntro(); });

  dustBuild();
  setTip('whole');
})();
