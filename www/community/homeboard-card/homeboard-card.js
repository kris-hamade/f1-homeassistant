class HomeBoardCard extends HTMLElement {
  static getStubConfig() {
    return {
      type: "custom:homeboard-card",
      entity: "sensor.homeboard_dashboard",
      title: "HomeBoard",
    };
  }

  setConfig(config) {
    if (!config.entity && !config.url) {
      throw new Error("HomeBoard card needs an entity or url");
    }

    this.config = {
      title: "HomeBoard",
      refresh_seconds: 300,
      ...config,
    };
    this.remoteData = null;
    this.remoteError = "";
    this.featureMode = "f1";
    this.backgroundIndex = 1;
    this.wowIndex = 0;
    this.attachShadow({ mode: "open" });
    this.render();
    this.startTimers();
    this.fetchRemote();
  }

  set hass(hass) {
    this._hass = hass;
    this.render();
  }

  disconnectedCallback() {
    clearInterval(this.refreshTimer);
    clearInterval(this.featureTimer);
    clearInterval(this.wowTimer);
    clearInterval(this.backgroundTimer);
  }

  getCardSize() {
    return 5;
  }

  startTimers() {
    clearInterval(this.refreshTimer);
    clearInterval(this.featureTimer);
    clearInterval(this.wowTimer);
    clearInterval(this.backgroundTimer);

    this.refreshTimer = setInterval(() => this.fetchRemote(), this.config.refresh_seconds * 1000);
    this.featureTimer = setInterval(() => {
      this.featureMode = this.featureMode === "f1" ? "news" : "f1";
      this.render();
    }, 30000);
    this.wowTimer = setInterval(() => {
      this.wowIndex += 1;
      this.render();
    }, 8000);
    this.backgroundTimer = setInterval(() => {
      this.backgroundIndex = (this.backgroundIndex % 10) + 1;
      this.render();
    }, 12000);
  }

  async fetchRemote() {
    if (!this.config.url) return;

    try {
      const response = await fetch(this.config.url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.remoteData = await response.json();
      this.remoteError = "";
    } catch (error) {
      this.remoteError = error.message;
    }
    this.render();
  }

  getDashboard() {
    if (this.remoteData) return this.remoteData;
    const state = this._hass?.states?.[this.config.entity];
    return state?.attributes?.dashboard || null;
  }

  render() {
    if (!this.shadowRoot) return;

    const dashboard = this.getDashboard();
    const weather = dashboard?.weather || {};
    const f1 = dashboard?.f1 || {};
    const wow = dashboard?.wow || {};
    const news = dashboard?.news || [];
    const realms = wow.realms || [];
    const realm = realms.length ? realms[this.wowIndex % realms.length] : null;
    const hasNews = news.length > 0;
    const showNews = hasNews && this.featureMode === "news";
    const bg = String(this.backgroundIndex).padStart(2, "0");
    const status = this.remoteError || (dashboard ? "Updated" : "Data unavailable");

    this.shadowRoot.innerHTML = `
      <style>${this.styles()}</style>
      <ha-card>
        <section class="board" style="--background-image: url('/local/community/homeboard-card/assets/backgrounds/cityscape-${bg}.png')">
          <div class="shade"></div>
          <header>
            <div>
              <h2>${this.escape(this.config.title)}</h2>
              <p>${this.escape(dashboard?.time?.timezone || "")}</p>
            </div>
            <span>${this.escape(status)}</span>
          </header>

          <div class="clock">${this.formatClock(dashboard?.time?.iso)}</div>

          <main>
            ${this.renderWeather(weather)}
            ${showNews ? this.renderNews(news) : this.renderF1(f1)}
          </main>

          ${this.renderWow(realm, realms.length)}
        </section>
      </ha-card>
    `;
  }

  renderWeather(weather) {
    const temp = this.value(weather.tempF);
    const icon = weather.icon || "unknown";
    const main = temp !== "--" ? `${temp}&deg;F ${this.escape(this.value(weather.condition))}` : this.escape(this.value(weather.condition));
    const moon = weather.isDay === false && weather.moonPhase
      ? `<div>${this.escape(weather.moonPhase.name)} ${this.value(weather.moonPhase.illumination)}%</div>`
      : "";

    return `
      <article class="panel weather">
        <div class="accent cyan"></div>
        <h3>Weather</h3>
        <img class="weather-icon" src="/local/community/homeboard-card/assets/weather/${this.escape(icon)}.png" onerror="this.src='/local/community/homeboard-card/assets/weather/moon-new.png'" alt="">
        <strong>${main}</strong>
        <p>${this.escape(this.value(weather.location))}</p>
        <small>H ${this.value(weather.highF)}&deg; L ${this.value(weather.lowF)}&deg;</small>
        <small>${moon}</small>
      </article>
    `;
  }

  renderF1(f1) {
    const top3 = f1.qualifyingTop3 || [];
    return `
      <article class="panel feature">
        <div class="accent red"></div>
        <section class="feature-copy">
          <h3>Formula 1</h3>
          <strong class="countdown">${this.escape(this.value(f1.countdown))}</strong>
          <h4>${this.escape(this.value(f1.nextRace))}</h4>
          <p>${this.escape(this.value(f1.session))}</p>
          <p>${this.escape(this.value(f1.circuit))}</p>
          <p>${this.escape(this.value(f1.country))}</p>
          ${f1.weekendAfter ? `<p class="after">After that: ${this.escape(this.value(f1.weekendAfter.nextRace))} in ${this.escape(this.value(f1.weekendAfter.countdown))}</p>` : ""}
        </section>
        <section class="track">
          ${f1.circuitImage ? `<img src="${this.escape(f1.circuitImage)}" alt="">` : ""}
          <b>${this.escape(this.value(f1.circuit))}</b>
          <span>${this.escape(this.value(f1.circuitLocation || f1.country))}</span>
          <span>${this.trackStats(f1)}</span>
        </section>
        <section class="quali">
          <h3>Qualifying Top 3</h3>
          ${top3.length ? top3.slice(0, 3).map((driver) => `
            <p>${driver.position}. ${this.escape(driver.driver)} <span>${this.escape(driver.team)} ${this.escape(driver.time)}</span></p>
          `).join("") : "<p>Qualifying not posted yet</p>"}
        </section>
      </article>
    `;
  }

  renderNews(news) {
    const first = news[0] || {};
    return `
      <article class="panel feature news">
        <div class="accent violet"></div>
        <section class="feature-copy">
          <h3>Top Headlines</h3>
          <strong class="countdown">World / U.S. / Tech</strong>
          <h4>${this.escape(this.value(first.title))}</h4>
          <p>${this.escape(this.value(first.source || first.category))}</p>
        </section>
        <section class="quali headlines">
          <h3>More Headlines</h3>
          ${news.slice(1, 6).map((item) => `
            <p><span>${this.escape(item.source || item.category || "News")}:</span> ${this.escape(item.title)}</p>
          `).join("")}
        </section>
      </article>
    `;
  }

  renderWow(realm, total) {
    const status = (realm?.status || "unavailable").toLowerCase();
    const statusClass = status === "online" ? "online" : status === "unavailable" ? "unknown" : "offline";
    return `
      <footer class="wow ${statusClass}">
        <i></i>
        <div>
          <b>${this.escape(this.value(realm?.realm || "World of Warcraft"))}</b>
          <span>${this.escape(status)}</span>
        </div>
        <p>${this.escape((realm?.region || "").toUpperCase())} Population: ${this.escape(this.value(realm?.population))}</p>
        <small>${total ? `${(this.wowIndex % total) + 1}/${total}` : ""}</small>
      </footer>
    `;
  }

  trackStats(f1) {
    const parts = [];
    if (f1.circuitLengthKm) parts.push(`${f1.circuitLengthKm} km`);
    if (f1.laps) parts.push(`${f1.laps} laps`);
    return parts.join(" - ");
  }

  formatClock(iso) {
    const date = iso ? new Date(iso) : new Date();
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  }

  value(value) {
    return value === undefined || value === null || value === "" ? "--" : String(value);
  }

  escape(value) {
    return this.value(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  styles() {
    return `
      ha-card {
        overflow: hidden;
        border-radius: 8px;
        background: #050914;
      }
      .board {
        position: relative;
        min-height: 560px;
        padding: 24px;
        color: #f7fbff;
        background-image: var(--background-image);
        background-size: cover;
        background-position: center;
        font-family: var(--primary-font-family, Arial, sans-serif);
      }
      .shade {
        position: absolute;
        inset: 0;
        background: rgba(2, 8, 16, 0.76);
      }
      header, main, .clock, .wow {
        position: relative;
        z-index: 1;
      }
      header {
        display: flex;
        justify-content: space-between;
        gap: 18px;
        align-items: flex-start;
      }
      h2, h3, h4, p {
        margin: 0;
      }
      h2 {
        font-size: 28px;
        line-height: 1.1;
      }
      header p, header span {
        color: #9ed7ff;
        font-size: 14px;
      }
      .clock {
        margin: 18px 0 22px;
        font-size: 58px;
        font-weight: 800;
        line-height: 1;
      }
      main {
        display: grid;
        grid-template-columns: minmax(220px, 0.32fr) minmax(0, 0.68fr);
        gap: 24px;
      }
      .panel {
        position: relative;
        min-height: 315px;
        padding: 24px;
        border-radius: 8px;
        background: rgba(14, 24, 38, 0.88);
        box-sizing: border-box;
      }
      .accent {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 6px;
        border-radius: 8px 8px 0 0;
      }
      .cyan { background: #22d3ee; }
      .red { background: #ff365e; }
      .violet { background: #a855f7; }
      .weather {
        display: flex;
        flex-direction: column;
      }
      .weather h3, .feature h3 {
        color: #a7d9ff;
        font-size: 14px;
        text-transform: uppercase;
        letter-spacing: 0;
      }
      .weather-icon {
        width: 132px;
        height: 132px;
        object-fit: contain;
        align-self: center;
        margin: 24px 0;
      }
      .weather strong {
        font-size: 24px;
        line-height: 1.15;
      }
      .weather p {
        margin-top: 14px;
        color: #d7e7f5;
      }
      .weather small {
        margin-top: 10px;
        color: #8ab7d6;
        font-size: 14px;
      }
      .feature {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 260px;
        gap: 22px;
      }
      .feature-copy {
        min-width: 0;
      }
      .countdown {
        display: block;
        margin: 14px 0 12px;
        font-size: 34px;
        line-height: 1.05;
      }
      h4 {
        color: #ffd6de;
        font-size: 20px;
        line-height: 1.2;
      }
      .feature-copy p {
        margin-top: 9px;
        color: #aebccb;
      }
      .after {
        color: #78e1c7 !important;
      }
      .track {
        min-height: 190px;
        padding: 12px;
        border-radius: 8px;
        background: rgba(7, 11, 18, 0.72);
        text-align: center;
        box-sizing: border-box;
      }
      .track img {
        width: 100%;
        height: 126px;
        object-fit: contain;
        display: block;
      }
      .track b, .track span {
        display: block;
        margin-top: 6px;
      }
      .track span {
        color: #aebccb;
        font-size: 13px;
      }
      .quali {
        grid-column: 1 / -1;
        align-self: end;
      }
      .quali h3 {
        color: #ffb2bf;
        margin-bottom: 8px;
      }
      .quali p {
        color: #f7fbff;
        line-height: 1.45;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .quali span {
        color: #cbd5e1;
      }
      .news {
        grid-template-columns: 1fr;
      }
      .headlines p {
        white-space: normal;
      }
      .wow {
        display: grid;
        grid-template-columns: 34px minmax(0, 1fr) auto 42px;
        align-items: center;
        gap: 14px;
        margin-top: 18px;
        padding: 12px 18px;
        border-radius: 8px;
        background: rgba(16, 24, 38, 0.9);
        border-left: 7px solid #a855f7;
      }
      .wow i {
        width: 26px;
        height: 26px;
        display: block;
        border-radius: 50%;
        background: #f59e0b;
        box-shadow: 0 0 0 8px rgba(245, 158, 11, 0.2);
      }
      .wow.online i {
        background: #34d399;
        box-shadow: 0 0 0 8px rgba(52, 211, 153, 0.2);
      }
      .wow.offline i {
        background: #f87171;
        box-shadow: 0 0 0 8px rgba(248, 113, 113, 0.2);
      }
      .wow b, .wow span {
        display: block;
      }
      .wow span, .wow p, .wow small {
        color: #c7d7ea;
      }
      @media (max-width: 760px) {
        .board {
          padding: 18px;
        }
        .clock {
          font-size: 42px;
        }
        main, .feature {
          grid-template-columns: 1fr;
        }
        .track {
          min-height: 0;
        }
        .wow {
          grid-template-columns: 34px minmax(0, 1fr);
        }
        .wow p, .wow small {
          display: none;
        }
      }
    `;
  }
}

customElements.define("homeboard-card", HomeBoardCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "homeboard-card",
  name: "HomeBoard Card",
  description: "Roku-inspired dashboard card for HomeBoard data",
});
