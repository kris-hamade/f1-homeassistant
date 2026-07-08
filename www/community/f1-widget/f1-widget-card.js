class F1WidgetCard extends HTMLElement {
  static getStubConfig() {
    return {
      type: "custom:f1-widget-card",
      entity: "sensor.f1_widget",
      title: "Formula 1",
    };
  }

  setConfig(config) {
    if (!config.entity && !config.url) {
      throw new Error("F1 widget card needs an entity or url");
    }

    this.config = {
      title: "Formula 1",
      refresh_seconds: 300,
      show_header: true,
      show_country: true,
      show_countdown: true,
      show_race_name: true,
      show_session: true,
      show_session_time: true,
      show_track_card: true,
      show_track_image: true,
      show_track_name: true,
      show_track_location: true,
      show_details: true,
      show_circuit: true,
      show_location: true,
      show_track_stats: true,
      show_after_that: true,
      show_qualifying: true,
      show_qualifying_team: true,
      show_qualifying_time: true,
      ...config,
    };
    this.remoteData = null;
    this.remoteError = "";
    this.attachShadow({ mode: "open" });
    this.render();
    this.startTimer();
    this.fetchRemote();
  }

  set hass(hass) {
    this._hass = hass;
    this.render();
  }

  disconnectedCallback() {
    clearInterval(this.refreshTimer);
  }

  getCardSize() {
    return 4;
  }

  startTimer() {
    clearInterval(this.refreshTimer);
    this.refreshTimer = setInterval(() => this.fetchRemote(), this.config.refresh_seconds * 1000);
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

  getF1() {
    if (this.remoteData?.f1) return this.remoteData.f1;
    const state = this._hass?.states?.[this.config.entity];
    return state?.attributes?.f1 || null;
  }

  render() {
    if (!this.shadowRoot) return;

    const f1 = this.getF1() || {};
    const title = this.config.title || "Formula 1";
    const status = this.remoteError || this.formatUpdated(f1.date);
    const top3 = Array.isArray(f1.qualifyingTop3) ? f1.qualifyingTop3 : [];
    const location = f1.circuitLocation || f1.country;
    const details = this.renderDetails(f1, location);

    this.shadowRoot.innerHTML = `
      <style>${this.styles()}</style>
      <ha-card>
        <article class="f1-card">
          ${this.config.show_header ? `<header>
            <div>
              <span>Next Session</span>
              <h2>${this.escape(title)}</h2>
            </div>
            <small>${this.escape(status)}</small>
          </header>` : ""}

          <section class="hero">
            <div class="race">
              ${this.config.show_country ? `<span class="pill">${this.escape(this.value(f1.country))}</span>` : ""}
              ${this.config.show_countdown ? `<strong>${this.escape(this.value(f1.countdown))}</strong>` : ""}
              ${this.config.show_race_name ? `<h3>${this.escape(this.value(f1.nextRace))}</h3>` : ""}
              ${this.renderSessionLine(f1)}
            </div>
            ${this.config.show_track_card ? this.renderTrackCard(f1, location) : ""}
          </section>

          ${this.config.show_details && details ? `<section class="details">${details}</section>` : ""}

          ${this.config.show_after_that && f1.weekendAfter ? `
            <section class="next">
              <span>After that</span>
              <b>${this.escape(this.value(f1.weekendAfter.nextRace))}</b>
              <small>${this.escape(this.value(f1.weekendAfter.countdown))}</small>
            </section>
          ` : ""}

          ${this.config.show_qualifying ? `<section class="quali">
            <h3>Qualifying Top 3</h3>
            ${top3.length ? top3.slice(0, 3).map((driver) => `
              <p>
                <b>${this.escape(driver.position)}</b>
                <span>${this.escape(driver.driver)}</span>
                <small>${this.escape(this.qualifyingMeta(driver))}</small>
              </p>
            `).join("") : `<p class="empty">Qualifying not posted yet</p>`}
          </section>` : ""}
        </article>
      </ha-card>
    `;
  }

  renderSessionLine(f1) {
    if (!this.config.show_session && !this.config.show_session_time) return "";
    const parts = [];
    if (this.config.show_session) parts.push(this.value(f1.session));
    if (this.config.show_session_time) parts.push(this.formatSessionDate(f1.date));
    return `<p>${this.escape(parts.join(" - "))}</p>`;
  }

  renderTrackCard(f1, location) {
    const visual = this.config.show_track_image
      ? (f1.circuitImage ? `<img src="${this.escape(f1.circuitImage)}" alt="${this.escape(this.value(f1.circuit))}">` : this.renderTrackSketch(f1))
      : "";
    const name = this.config.show_track_name ? `<b>${this.escape(this.value(f1.circuit))}</b>` : "";
    const place = this.config.show_track_location ? `<span>${this.escape(this.value(location))}</span>` : "";
    return `<div class="track-card">${visual}${name}${place}</div>`;
  }

  renderDetails(f1, location) {
    const items = [];
    if (this.config.show_circuit) {
      items.push(`<div><span>Circuit</span><b>${this.escape(this.value(f1.circuit))}</b></div>`);
    }
    if (this.config.show_location) {
      items.push(`<div><span>Location</span><b>${this.escape(this.value(location))}</b></div>`);
    }
    if (this.config.show_track_stats) {
      items.push(`<div><span>Track</span><b>${this.escape(this.trackDescription(f1))}</b></div>`);
    }
    return items.join("");
  }

  qualifyingMeta(driver) {
    const parts = [];
    if (this.config.show_qualifying_team) parts.push(driver.team);
    if (this.config.show_qualifying_time) parts.push(driver.time);
    return parts.filter(Boolean).join(" ");
  }

  formatUpdated(dateValue) {
    if (!dateValue) return "Data unavailable";
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  formatSessionDate(dateValue) {
    if (!dateValue) return "--";
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "--";
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  trackDescription(f1) {
    const stats = this.trackStats(f1);
    const type = f1.trackType ? this.titleCase(f1.trackType) : "";
    if (stats && type) return `${stats} - ${type}`;
    return stats || type || "--";
  }

  trackStats(f1) {
    const parts = [];
    if (f1.circuitLengthKm) parts.push(`${f1.circuitLengthKm} km`);
    if (f1.laps) parts.push(`${f1.laps} laps`);
    return parts.join(" - ");
  }

  renderTrackSketch(f1) {
    const points = Array.isArray(f1.trackPoints) ? f1.trackPoints : [];
    if (points.length < 2) return `<div class="placeholder">F1</div>`;
    const path = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point[0] * 2.6} ${point[1] * 1.55}`).join(" ");
    return `
      <svg class="track-sketch" viewBox="0 0 260 120" role="img" aria-label="${this.escape(this.value(f1.circuit))}">
        <path d="${this.escape(path)} Z"></path>
      </svg>
    `;
  }

  titleCase(value) {
    return this.value(value)
      .replaceAll("-", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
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
        border-radius: 8px;
        overflow: hidden;
        background: var(--ha-card-background, var(--card-background-color, #fff));
      }
      .f1-card {
        padding: 20px;
        color: var(--primary-text-color);
        background: transparent;
        font-family: var(--primary-font-family, Arial, sans-serif);
      }
      header {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        align-items: flex-start;
        border-bottom: 1px solid var(--divider-color);
        padding-bottom: 16px;
      }
      h2, h3, p {
        margin: 0;
      }
      header span, .details span, .next span {
        display: block;
        color: var(--accent-color, #ef4444);
        font-size: 12px;
        font-weight: 800;
        line-height: 1.2;
        text-transform: uppercase;
        letter-spacing: 0;
      }
      h2 {
        margin-top: 4px;
        font-size: 25px;
        line-height: 1.05;
      }
      header small {
        color: var(--secondary-text-color);
        text-align: right;
      }
      .hero {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(210px, 0.42fr);
        gap: 20px;
        align-items: center;
        padding: 20px 0;
      }
      .race {
        min-width: 0;
      }
      .pill {
        display: inline-flex;
        max-width: 100%;
        padding: 5px 9px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--accent-color, #ef4444) 14%, transparent);
        color: var(--accent-color, #ef4444);
        font-size: 12px;
        font-weight: 800;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .hero strong {
        display: block;
        margin-top: 12px;
        font-size: 42px;
        line-height: 1;
      }
      .hero h3 {
        margin-top: 10px;
        font-size: 22px;
        line-height: 1.16;
      }
      .hero p {
        margin-top: 8px;
        color: var(--secondary-text-color);
        font-size: 16px;
      }
      .track-card {
        padding: 12px;
        border: 1px solid var(--divider-color);
        border-radius: 8px;
        background: var(--secondary-background-color);
        text-align: center;
        min-width: 0;
      }
      .track-card img, .placeholder, .track-sketch {
        width: 100%;
        height: 142px;
        object-fit: contain;
        border-radius: 8px;
        background: var(--primary-background-color);
      }
      .track-card b, .track-card span {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .track-card b {
        margin-top: 10px;
      }
      .track-card span {
        margin-top: 4px;
        color: var(--secondary-text-color);
        font-size: 13px;
      }
      .placeholder {
        display: grid;
        place-items: center;
        color: var(--accent-color, #ef4444);
        font-size: 30px;
        font-weight: 900;
      }
      .track-sketch path {
        fill: none;
        stroke: var(--primary-text-color);
        stroke-width: 8;
        stroke-linecap: round;
        stroke-linejoin: round;
        filter: drop-shadow(0 0 8px color-mix(in srgb, var(--accent-color, #ef4444) 40%, transparent));
      }
      .details {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .details div, .next, .quali {
        border: 1px solid var(--divider-color);
        border-radius: 8px;
        background: var(--secondary-background-color);
      }
      .details div {
        padding: 12px;
        min-width: 0;
      }
      .details b {
        display: block;
        margin-top: 6px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: normal;
        line-height: 1.25;
      }
      .next {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        gap: 10px;
        align-items: center;
        margin-top: 10px;
        padding: 12px;
      }
      .next b {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .next small {
        color: var(--secondary-text-color);
      }
      .quali {
        margin-top: 10px;
        padding: 14px;
      }
      .quali h3 {
        color: var(--primary-text-color);
        font-size: 16px;
        line-height: 1.2;
        margin-bottom: 10px;
      }
      .quali p {
        display: grid;
        grid-template-columns: 28px minmax(0, 1fr) auto;
        gap: 10px;
        align-items: center;
        min-height: 30px;
      }
      .quali p + p {
        border-top: 1px solid var(--divider-color);
        padding-top: 8px;
        margin-top: 8px;
      }
      .quali p > b {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: var(--accent-color, #ef4444);
        color: var(--text-primary-color, #fff);
        font-size: 12px;
      }
      .quali span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .quali small {
        color: var(--secondary-text-color);
        text-align: right;
      }
      .empty {
        display: block !important;
        color: var(--secondary-text-color);
      }
      @media (max-width: 560px) {
        .hero, .details {
          grid-template-columns: 1fr;
        }
        .hero strong {
          font-size: 36px;
        }
        .next {
          grid-template-columns: 1fr;
        }
        .quali p {
          grid-template-columns: 28px minmax(0, 1fr);
        }
        .quali small {
          grid-column: 2;
          text-align: left;
        }
      }
    `;
  }
}

customElements.define("f1-widget-card", F1WidgetCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "f1-widget-card",
  name: "F1 Widget",
  description: "Formula 1 card for HomeBoard F1 data",
});
