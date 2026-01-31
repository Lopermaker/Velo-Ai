import subprocess
import time
import os

log_file = 'server_log.txt'
with open(log_file, 'w') as f:
    f.write(f"Starting server at {time.ctime()}\n")

# Use 8001 to avoid conflicts
cmd = ['python', '-u', 'server.py']
try:
    process = subprocess.Popen(cmd, stdout=open(log_file, 'a'), stderr=subprocess.STDOUT)
    time.sleep(5)
    if process.poll() is None:
        print(f"Server started successfully with PID {process.pid}")
    else:
        print("Server failed to start. Check server_log.txt")
except Exception as e:
    with open(log_file, 'a') as f:
        f.write(f"Error starting process: {e}\n")
    print(f"Error: {e}")
