from __future__ import annotations

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DEFAULT_NAME, DOMAIN
from .coordinator import F1WidgetCoordinator


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities) -> None:
    coordinator: F1WidgetCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([F1WidgetSensor(coordinator, entry)])


class F1WidgetSensor(CoordinatorEntity[F1WidgetCoordinator], SensorEntity):
    _attr_icon = "mdi:flag-checkered"

    def __init__(self, coordinator: F1WidgetCoordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        name = entry.data.get(CONF_NAME, DEFAULT_NAME)
        self._attr_name = name
        self._attr_unique_id = f"{entry.entry_id}_f1"

    @property
    def native_value(self) -> str:
        f1 = self.coordinator.data.get("f1", {}) if self.coordinator.data else {}
        return f1.get("countdown") or "unknown"

    @property
    def extra_state_attributes(self) -> dict:
        data = self.coordinator.data or {}
        f1 = data.get("f1") or {}
        return {
            "f1": f1,
            "time": data.get("time"),
            "next_race": f1.get("nextRace"),
            "session": f1.get("session"),
            "date": f1.get("date"),
            "countdown": f1.get("countdown"),
            "country": f1.get("country"),
            "circuit": f1.get("circuit"),
            "circuit_image": f1.get("circuitImage"),
            "weekend_after": f1.get("weekendAfter"),
            "qualifying_top_3": f1.get("qualifyingTop3"),
        }
