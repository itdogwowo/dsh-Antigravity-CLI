import os

for d in ["/content/jobs", "/content/inputs", "/content/logs", "/content/results"]:
    os.makedirs(d, exist_ok=True)
print("dirs ready:", os.listdir("/content"))
