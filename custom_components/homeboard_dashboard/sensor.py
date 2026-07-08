from __future__ import annotations

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DEFAULT_NAME, DOMAIN
from .coordinator import HomeBoardCoordinator


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities) -> None:
    coordinator: HomeBoardCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([HomeBoardDashboardSensor(coordinator, entry)])


class HomeBoardDashboardSensor(CoordinatorEntity[HomeBoardCoordinator], SensorEntity):
    _attr_icon = "mdi:view-dashboard"

    def __init__(self, coordinator: HomeBoardCoordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        name = entry.data.get(CONF_NAME, DEFAULT_NAME)
        self._attr_name = name
        self._attr_unique_id = f"{entry.entry_id}_dashboard"

    @property
    def native_value(self) -> str:
        f1 = self.coordinator.data.get("f1", {}) if self.coordinator.data else {}
        return f1.get("countdown") or "unknown"

    @property
    def extra_state_attributes(self) -> dict:
        data = self.coordinator.data or {}
        return {
            "dashboard": data,
            "time": data.get("time"),
            "weather": data.get("weather"),
            "f1": data.get("f1"),
            "wow": data.get("wow"),
            "news": data.get("news"),
        }
