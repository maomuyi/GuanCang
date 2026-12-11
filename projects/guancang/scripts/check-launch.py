"""Keep cached system launch screens independent of the app's changing artwork."""
import plistlib
import xml.etree.ElementTree as ET
from pathlib import Path

ios = Path(__file__).resolve().parents[1] / "iOS"
info = plistlib.loads((ios / "Launch.plist").read_bytes())
screen = ET.parse(ios / (info["UILaunchStoryboardName"] + ".storyboard"))
if screen.find(".//imageView") is not None or screen.find(".//image") is not None:
    raise SystemExit("系统启动页只能铺底。请在 BrandOpening 中展示当前标志。")
if screen.find(".//color[@key='backgroundColor'][@name='CanvasBase']") is None:
    raise SystemExit("启动底色应使用支持深浅色的 CanvasBase。")
