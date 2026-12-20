import io
import re
import zipfile
import xml.etree.ElementTree as ET
from typing import Any


def parse_gcode_text(text: str) -> dict[str, Any]:
    """Extract key slicer parameters from G-code comments and commands."""
    settings: dict[str, Any] = {}
    patterns = {
        "nozzle_temp_c": r"(?:M104|M109)\s+S(\d+(?:\.\d+)?)",
        "bed_temp_c": r"(?:M140|M190)\s+S(\d+(?:\.\d+)?)",
        "layer_height_mm": r";\s*layer_height\s*=\s*(\d+(?:\.\d+)?)",
        "retraction_length_mm": r";\s*retract_length\s*=\s*(\d+(?:\.\d+)?)",
        "retraction_speed_mms": r";\s*retract_speed\s*=\s*(\d+(?:\.\d+)?)",
        "print_speed_mms": r";\s*(?:outer_wall_speed|perimeter_speed)\s*=\s*(\d+(?:\.\d+)?)",
        "filament_type": r";\s*filament_type\s*=\s*([A-Za-z0-9+\-_]+)",
        "printer_model": r";\s*printer_model\s*=\s*(.+)",
    }
    for key, pat in patterns.items():
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            val = m.group(1).strip()
            try:
                settings[key] = float(val) if "." in val else int(val)
            except ValueError:
                settings[key] = val
    return settings


def parse_3mf_bytes(raw: bytes) -> dict[str, Any]:
    """Extract slicer config from Bambu/Orca/Prusa .3mf archive."""
    settings: dict[str, Any] = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        for name in zf.namelist():
            if name.endswith(".config") or name.endswith("project_settings.config"):
                content = zf.read(name).decode("utf-8", errors="ignore")
                try:
                    import json
                    data = json.loads(content)
                    for k in [
                        "nozzle_temperature",
                        "bed_temperature",
                        "layer_height",
                        "retraction_length",
                        "filament_type",
                        "printer_model",
                    ]:
                        if k in data:
                            settings[k] = data[k]
                except Exception:
                    pass
            elif name.endswith(".gcode"):
                gcode_text = zf.read(name)[:120_000].decode("utf-8", errors="ignore")
                settings.update(parse_gcode_text(gcode_text))
    return settings
