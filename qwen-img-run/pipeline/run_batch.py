import sys
sys.path.insert(0, "/content")
from qwen_runner import run_stage

run_stage("/content/jobs/batch.json", stage="batch", out_name="batch")
