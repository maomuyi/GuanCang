"""Run the local feedback demo after a restart, independently of the regular service."""
import os
from pathlib import Path
import sys
from demo_feedback import seed

project = Path(__file__).resolve().parents[1]
root = Path.home() / "Library/Application Support/WukongFeedbackDemo"
root.mkdir(mode=0o700, parents=True, exist_ok=True)
(root / ".feedback-demo").touch()
os.environ.update(WUKONG_DATA=str(root / "data"), PORT="18420")
sys.path.insert(0, str(project))
import serve

with serve.Server(("127.0.0.1", serve.PORT), serve.Handler) as server:
    seed(root, project / "Review/演示头像")
    print("反馈演示 http://127.0.0.1:18420/", flush=True)
    server.serve_forever()
