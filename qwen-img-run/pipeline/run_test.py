import sys
sys.path.insert(0, "/content")
from qwen_runner import run_stage

run_stage("/content/jobs/test.json", stage="test", out_name="test")
