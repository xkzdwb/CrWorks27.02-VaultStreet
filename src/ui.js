// DOM wiring for the scoreboard, right rail and view controls.
export class UI {
  constructor({ story, weather, stage }) {
    this.story = story;
    this.weather = weather;
    this.stage = stage;
    this.paused = false;
    this._acc = 0;
    this._sig = '';
    const $ = (id) => document.getElementById(id);
    this.$ = $;

    document.querySelectorAll('[data-phase]').forEach((b) => {
      b.addEventListener('click', () => {
        this.weather.setPhase(b.dataset.phase);
        document.querySelectorAll('[data-phase]').forEach((x) => x.classList.toggle('on', x === b));
      });
    });
    const rain = $('rain');
    rain.addEventListener('change', () => this.weather.setRain(rain.checked));

    document.querySelectorAll('[data-lid]').forEach((b) => {
      b.addEventListener('click', () => {
        story.setLidMode(b.dataset.lid);
        this.syncLid();
      });
    });

    $('start').addEventListener('click', () => story.startHeist());
    $('pause').addEventListener('click', () => this.setPaused(!this.paused));
    $('auto').addEventListener('change', (e) => {
      story.autoEnabled = e.target.checked;
      story.autoT = 0;
    });

    $('turnL').addEventListener('click', () => stage.turn(-1));
    $('turnR').addEventListener('click', () => stage.turn(1));
    $('reset').addEventListener('click', () => stage.resetView());
    const px = $('pixel');
    px.addEventListener('input', () => {
      stage.setPixelSize(Number(px.value));
      $('pixelVal').textContent = px.value;
    });
    $('raw').addEventListener('change', (e) => { stage.raw = e.target.checked; });
    $('dither').addEventListener('change', (e) => { stage.dither = e.target.checked; });
    $('outlines').addEventListener('change', (e) => { stage.outlines = e.target.checked; });

    $('theme').addEventListener('click', () => {
      const dark = document.body.dataset.theme !== 'dark';
      document.body.dataset.theme = dark ? 'dark' : 'light';
      $('theme').textContent = dark ? '☾' : '☀';
    });
    $('howBtn').addEventListener('click', () => $('drawer').classList.toggle('open'));
    $('drawerClose').addEventListener('click', () => $('drawer').classList.remove('open'));

    this.syncLid();
    this.tick(1);
  }

  setPaused(p) {
    this.paused = p;
    this.$('pause').textContent = p ? 'Resume' : 'Pause';
    this.$('pause').classList.toggle('on', p);
  }

  syncLid() {
    document.querySelectorAll('[data-lid]').forEach((b) => b.classList.toggle('on', b.dataset.lid === this.story.lidMode));
  }

  tick(dt) {
    this._acc += dt;
    if (this._acc < 0.18) return;
    this._acc = 0;
    const s = this.story.uiState();
    const sig = [s.heists, s.arrests, s.loot, s.clock, s.status, s.phase, s.logs[0] ? s.logs[0].t + s.logs[0].text : '', s.lidMode].join('|');
    if (sig !== this._sig) {
      this._sig = sig;
      this.$('heists').textContent = s.heists;
      this.$('arrests').textContent = s.arrests;
      this.$('loot').textContent = 'LOOT RECOVERED $' + s.loot.toLocaleString('en-US');
      this.$('clock').textContent = s.clock;
      this.$('status').textContent = s.status;
      this.$('status').className = 'status ' + s.phase;
      this.$('units').innerHTML = s.units.map((u) =>
        `<li><i style="--c:${u.color}"></i><span class="uname">${u.name}</span><span class="ustate">${u.state}</span></li>`).join('');
      this.$('radio').innerHTML = s.logs.map((l) =>
        `<div class="entry"><time>${l.t}</time><p>${l.text}</p></div>`).join('');
      this.syncLid();
    }
    if (this.story.uiState().phase !== 'idle') this.$('start').classList.add('busy');
    else this.$('start').classList.remove('busy');
  }
}