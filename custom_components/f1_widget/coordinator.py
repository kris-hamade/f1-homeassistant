from __future__ import annotations

from datetime import timedelta
import logging

from aiohttp import ClientError

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CONF_SCAN_INTERVAL, CONF_URL, DEFAULT_NAME, DEFAULT_SCAN_INTERVAL, DOMAIN

LOGGER = logging.getLogger(__name__)


class F1WidgetCoordinator(DataUpdateCoordinator[dict]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.entry = entry
        self.url = entry.data[CONF_URL]
        self.name = entry.data.get(CONF_NAME, DEFAULT_NAME)
        self.session = async_get_clientsession(hass)

        super().__init__(
            hass,
            LOGGER,
            name=DOMAIN,
            update_interval=timedelta(seconds=entry.data.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL)),
        )

    async def _async_update_data(self) -> dict:
        try:
            response = await self.session.get(self.url, timeout=20)
            response.raise_for_status()
            data = await response.json()
        except (ClientError, TimeoutError, ValueError) as err:
            raise UpdateFailed(f"Unable to fetch F1 widget data: {err}") from err

        if not isinstance(data, dict):
            raise UpdateFailed("F1 widget response was not a JSON object")
        if not isinstance(data.get("f1"), dict):
            raise UpdateFailed("F1 widget response did not include f1 data")
        return data
