Compress-Archive -Path "index.html", "css", "js", "server.py", "users.json", "update.ps1" -DestinationPath "MyWebsite.zip" -Force
Write-Host "Website package updated successfully!" -ForegroundColor Green
