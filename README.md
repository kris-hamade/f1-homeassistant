# F1 Widget for Home Assistant

This repository contains a focused Formula 1 widget for Home Assistant. It uses the same backend endpoint as the Roku HomeBoard dashboard from `kris-hamade/roku-dashboard`, but it exposes and renders only the `f1` section.

It has two pieces:

- `custom_components/f1_widget`: a custom integration that polls the existing HomeBoard backend `/api/dashboard` endpoint and stores only the F1 data in useful sensor attributes.
- `www/community/f1-widget`: a Lovelace card that displays the next F1 session, countdown, circuit details, qualifying top three, and the next race after that.

## Install

Copy this repository's folders into your Home Assistant config directory:

```text
custom_components/f1_widget
www/community/f1-widget
```

Restart Home Assistant.

## Add the Integration

In Home Assistant:

1. Go to Settings > Devices & services.
2. Choose Add integration.
3. Search for `F1 Widget`.
4. Enter the dashboard API URL, for example:

```text
https://rokudash.hamy.app/api/dashboard
```

The integration creates one sensor entity. Its state is the current F1 countdown, and its attributes contain the F1 payload.

## Add the Lovelace Card

Add this JavaScript module as a dashboard resource:

```text
/local/community/f1-widget/f1-widget-card.js
```

Use this card YAML:

```yaml
type: custom:f1-widget-card
entity: sensor.f1_widget
title: Formula 1
```

You can also skip the integration and let the card fetch the backend directly:

```yaml
type: custom:f1-widget-card
url: https://rokudash.hamy.app/api/dashboard
title: Formula 1
refresh_seconds: 300
```

The entity-based setup is usually better because Home Assistant keeps the data available to automations, templates, and other cards.

## Backend Expectations

The card expects the same JSON shape returned by the Roku dashboard backend:

```text
GET /api/dashboard
```

It reads these top-level keys:

- `f1`
